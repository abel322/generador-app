import { NextRequest, NextResponse } from 'next/server'
import { constructWebhookEvent } from '@/payments/stripe'
import { SubscriptionManager } from '@/services/subscription-manager'
import { prisma } from '@/lib/prisma'
import { SubscriptionPlan, SubscriptionStatus } from '@prisma/client'

/**
 * POST /api/webhooks/stripe
 * Handle Stripe webhook events
 * Validates: Requirements 11.3, 11.4, 11.5
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.text()
    const signature = request.headers.get('stripe-signature')

    if (!signature) {
      return NextResponse.json(
        { error: 'Missing stripe-signature header' },
        { status: 400 }
      )
    }

    // Verify webhook signature
    const event = constructWebhookEvent(body, signature)

    // Handle different event types
    switch (event.type) {
      case 'checkout.session.completed':
        await handleCheckoutCompleted(event.data.object)
        break

      case 'customer.subscription.updated':
        await handleSubscriptionUpdated(event.data.object)
        break

      case 'customer.subscription.deleted':
        await handleSubscriptionDeleted(event.data.object)
        break

      case 'invoice.payment_succeeded':
        await handlePaymentSucceeded(event.data.object)
        break

      case 'invoice.payment_failed':
        await handlePaymentFailed(event.data.object)
        break

      default:
        console.log(`Unhandled event type: ${event.type}`)
    }

    return NextResponse.json({ received: true })
  } catch (error) {
    console.error('Webhook error:', error)
    return NextResponse.json(
      { error: 'Webhook handler failed' },
      { status: 400 }
    )
  }
}

/**
 * Handle successful checkout session
 * Validates: Requirement 11.4
 */
async function handleCheckoutCompleted(session: any) {
  const userId = session.metadata?.userId
  const planId = session.metadata?.planId as SubscriptionPlan
  const subscriptionId = session.subscription as string

  if (!userId || !planId) {
    console.error('Missing metadata in checkout session')
    return
  }

  const subscriptionManager = new SubscriptionManager()

  // Create subscription record
  await subscriptionManager.createSubscription(userId, planId, subscriptionId)

  console.log(`Subscription created for user ${userId}: ${planId}`)
}

/**
 * Handle subscription update
 * Validates: Requirement 11.4
 */
async function handleSubscriptionUpdated(subscription: any) {
  const userId = subscription.metadata?.userId
  const status = subscription.status

  if (!userId) {
    console.error('Missing userId in subscription metadata')
    return
  }

  // Map Stripe status to our status
  const subscriptionStatus = mapStripeStatus(status)

  // Update subscription status in database
  await prisma.subscription.updateMany({
    where: {
      stripeSubscriptionId: subscription.id
    },
    data: {
      status: subscriptionStatus,
      currentPeriodStart: new Date(subscription.current_period_start * 1000),
      currentPeriodEnd: new Date(subscription.current_period_end * 1000)
    }
  })

  // Update user status
  await prisma.user.update({
    where: { id: userId },
    data: {
      subscriptionStatus
    }
  })

  console.log(`Subscription updated for user ${userId}: ${status}`)
}

/**
 * Handle subscription deletion/cancellation
 * Validates: Requirement 11.5
 */
async function handleSubscriptionDeleted(subscription: any) {
  const userId = subscription.metadata?.userId

  if (!userId) {
    console.error('Missing userId in subscription metadata')
    return
  }

  const subscriptionManager = new SubscriptionManager()

  // Downgrade user to free plan
  await subscriptionManager.downgradeToFree(userId)

  console.log(`Subscription canceled for user ${userId}`)
}

/**
 * Handle successful payment
 * Validates: Requirement 11.4
 */
async function handlePaymentSucceeded(invoice: any) {
  const subscriptionId = invoice.subscription

  if (!subscriptionId) {
    return
  }

  // Update subscription status to active
  await prisma.subscription.updateMany({
    where: {
      stripeSubscriptionId: subscriptionId
    },
    data: {
      status: 'active' as SubscriptionStatus
    }
  })

  console.log(`Payment succeeded for subscription ${subscriptionId}`)
}

/**
 * Handle failed payment
 * Validates: Requirement 11.5
 */
async function handlePaymentFailed(invoice: any) {
  const subscriptionId = invoice.subscription

  if (!subscriptionId) {
    return
  }

  // Update subscription status to past_due
  await prisma.subscription.updateMany({
    where: {
      stripeSubscriptionId: subscriptionId
    },
    data: {
      status: 'past_due' as SubscriptionStatus
    }
  })

  // Update user status
  const subscription = await prisma.subscription.findFirst({
    where: {
      stripeSubscriptionId: subscriptionId
    }
  })

  if (subscription) {
    await prisma.user.update({
      where: { id: subscription.userId },
      data: {
        subscriptionStatus: 'past_due' as SubscriptionStatus
      }
    })
  }

  console.log(`Payment failed for subscription ${subscriptionId}`)
}

/**
 * Map Stripe subscription status to our status enum
 */
function mapStripeStatus(stripeStatus: string): SubscriptionStatus {
  switch (stripeStatus) {
    case 'active':
      return 'active' as SubscriptionStatus
    case 'canceled':
      return 'canceled' as SubscriptionStatus
    case 'past_due':
      return 'past_due' as SubscriptionStatus
    case 'unpaid':
      return 'unpaid' as SubscriptionStatus
    default:
      return 'active' as SubscriptionStatus
  }
}
