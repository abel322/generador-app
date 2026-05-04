// Subscription Manager Service
// Responsible for managing user subscriptions and payments

import { SubscriptionPlan, SubscriptionStatus } from '@prisma/client'
import { prisma } from '@/lib/prisma'
import { subscriptionLogger } from '@/lib/logger'
import { alertService } from '@/lib/alert-service'

export interface SubscriptionPlanConfig {
  id: SubscriptionPlan
  name: string
  price: number
  appLimit: number
  features: string[]
}

export const SUBSCRIPTION_PLANS: Record<SubscriptionPlan, SubscriptionPlanConfig> = {
  free: {
    id: 'free' as SubscriptionPlan,
    name: 'Free',
    price: 0,
    appLimit: 3,
    features: ['3 apps', 'Basic templates', 'AdMob integration']
  },
  pro: {
    id: 'pro' as SubscriptionPlan,
    name: 'Pro',
    price: 10,
    appLimit: 20,
    features: ['20 apps', 'AI content generation', 'Priority builds', 'Batch generation']
  },
  premium: {
    id: 'premium' as SubscriptionPlan,
    name: 'Premium',
    price: 29,
    appLimit: -1, // unlimited
    features: ['Unlimited apps', 'AI content generation', 'Priority builds', 'Batch generation', 'Auto-publication']
  }
}

export class SubscriptionManager {
  /**
   * Get subscription plan configuration
   */
  getPlanConfig(planId: SubscriptionPlan): SubscriptionPlanConfig {
    return SUBSCRIPTION_PLANS[planId]
  }

  /**
   * Get all available plans
   */
  getAllPlans(): SubscriptionPlanConfig[] {
    return Object.values(SUBSCRIPTION_PLANS)
  }

  /**
   * Create a new subscription for a user
   */
  async createSubscription(
    userId: string, 
    planId: SubscriptionPlan,
    stripeSubscriptionId?: string
  ): Promise<{ success: boolean; subscription?: any }> {
    try {
      const subscription = await prisma.subscription.create({
        data: {
          userId,
          planId,
          stripeSubscriptionId,
          status: 'active' as SubscriptionStatus,
          currentPeriodStart: new Date(),
          currentPeriodEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000) // 30 days
        }
      })

      // Update user's subscription plan and limits
      await this.updateSubscriptionLimits(userId)

      return { success: true, subscription }
    } catch (error) {
      subscriptionLogger.error('Error creating subscription', error as Error, {
        userId,
        planId,
        operation: 'createSubscription'
      })
      
      await alertService.alertPaymentFailure(userId, error as Error, {
        operation: 'createSubscription',
        planId
      })
      
      return { success: false }
    }
  }

  /**
   * Update user's subscription limits based on their current plan
   */
  async updateSubscriptionLimits(userId: string): Promise<void> {
    try {
      const user = await prisma.user.findUnique({
        where: { id: userId },
        include: { subscriptions: { orderBy: { createdAt: 'desc' }, take: 1 } }
      })

      if (!user) {
        throw new Error('User not found')
      }

      // Get the current active subscription or default to free
      const currentSubscription = user.subscriptions[0]
      const planId = currentSubscription?.planId as SubscriptionPlan || user.subscriptionPlan
      const planConfig = this.getPlanConfig(planId)

      // Update user's app limit and subscription plan
      await prisma.user.update({
        where: { id: userId },
        data: {
          subscriptionPlan: planId,
          appLimit: planConfig.appLimit
        }
      })
    } catch (error) {
      subscriptionLogger.error('Error updating subscription limits', error as Error, {
        userId,
        operation: 'updateSubscriptionLimits'
      })
      throw error
    }
  }

  /**
   * Check if user can create more apps based on their subscription
   */
  async canCreateApp(userId: string): Promise<{ allowed: boolean; reason?: string }> {
    try {
      const user = await prisma.user.findUnique({
        where: { id: userId },
        include: { apps: true }
      })

      if (!user) {
        return { allowed: false, reason: 'User not found' }
      }

      // Premium users have unlimited apps
      if (user.appLimit === -1) {
        return { allowed: true }
      }

      // Check if user has reached their limit
      const currentAppCount = user.apps.length
      if (currentAppCount >= user.appLimit) {
        return { 
          allowed: false, 
          reason: `App limit reached (${currentAppCount}/${user.appLimit}). Upgrade your plan to create more apps.` 
        }
      }

      return { allowed: true }
    } catch (error) {
      subscriptionLogger.error('Error checking app creation limit', error as Error, {
        userId,
        operation: 'canCreateApp'
      })
      return { allowed: false, reason: 'Error checking limits' }
    }
  }

  /**
   * Get user's current subscription status
   */
  async getUserSubscription(userId: string) {
    try {
      const user = await prisma.user.findUnique({
        where: { id: userId },
        include: { 
          subscriptions: { 
            orderBy: { createdAt: 'desc' }, 
            take: 1 
          },
          apps: true
        }
      })

      if (!user) {
        return null
      }

      const planConfig = this.getPlanConfig(user.subscriptionPlan)
      const currentAppCount = user.apps.length

      return {
        plan: user.subscriptionPlan,
        planConfig,
        status: user.subscriptionStatus,
        appLimit: user.appLimit,
        currentAppCount,
        remainingApps: user.appLimit === -1 ? 'unlimited' : user.appLimit - currentAppCount,
        subscription: user.subscriptions[0] || null
      }
    } catch (error) {
      subscriptionLogger.error('Error getting user subscription', error as Error, {
        userId,
        operation: 'getUserSubscription'
      })
      return null
    }
  }

  /**
   * Upgrade user's subscription plan
   */
  async upgradePlan(userId: string, newPlan: SubscriptionPlan): Promise<{ success: boolean; message?: string }> {
    try {
      const user = await prisma.user.findUnique({
        where: { id: userId }
      })

      if (!user) {
        return { success: false, message: 'User not found' }
      }

      // Validate upgrade path (can't downgrade to free)
      const currentPlanConfig = this.getPlanConfig(user.subscriptionPlan)
      const newPlanConfig = this.getPlanConfig(newPlan)

      if (newPlanConfig.price < currentPlanConfig.price) {
        return { success: false, message: 'Cannot downgrade plan. Please cancel your subscription instead.' }
      }

      // Update user's plan
      await prisma.user.update({
        where: { id: userId },
        data: {
          subscriptionPlan: newPlan,
          appLimit: newPlanConfig.appLimit
        }
      })

      return { success: true, message: `Successfully upgraded to ${newPlanConfig.name} plan` }
    } catch (error) {
      subscriptionLogger.error('Error upgrading plan', error as Error, {
        userId,
        newPlan,
        operation: 'upgradePlan'
      })
      
      await alertService.alertPaymentFailure(userId, error as Error, {
        operation: 'upgradePlan',
        newPlan
      })
      
      return { success: false, message: 'Error upgrading plan' }
    }
  }

  /**
   * Downgrade user to free plan (when subscription expires or is cancelled)
   */
  async downgradeToFree(userId: string): Promise<void> {
    try {
      const freePlan = this.getPlanConfig('free' as SubscriptionPlan)
      
      await prisma.user.update({
        where: { id: userId },
        data: {
          subscriptionPlan: 'free' as SubscriptionPlan,
          subscriptionStatus: 'canceled' as SubscriptionStatus,
          appLimit: freePlan.appLimit
        }
      })

      // Update subscription status
      await prisma.subscription.updateMany({
        where: { 
          userId,
          status: 'active' as SubscriptionStatus
        },
        data: {
          status: 'canceled' as SubscriptionStatus
        }
      })
    } catch (error) {
      subscriptionLogger.error('Error downgrading to free plan', error as Error, {
        userId,
        operation: 'downgradeToFree'
      })
      throw error
    }
  }

  /**
   * Handle Stripe webhook events
   * This is now handled by the API route at /api/webhooks/stripe
   * Validates: Requirements 11.3, 11.4, 11.5
   */
  async handleWebhook(webhookData: any): Promise<void> {
    // Webhook handling is implemented in app/api/webhooks/stripe/route.ts
    // This method is kept for backward compatibility
    subscriptionLogger.info('Webhook handling should be done via /api/webhooks/stripe endpoint', {
      operation: 'handleWebhook'
    })
  }
}
