import { SubscriptionManager, SUBSCRIPTION_PLANS } from '@/services/subscription-manager'
import { prisma } from '@/lib/prisma'
import { SubscriptionPlan, SubscriptionStatus } from '@prisma/client'

// Mock Prisma
jest.mock('@/lib/prisma', () => ({
  prisma: {
    user: {
      findUnique: jest.fn(),
      update: jest.fn(),
      create: jest.fn()
    },
    subscription: {
      create: jest.fn(),
      updateMany: jest.fn()
    },
    app: {
      count: jest.fn()
    }
  }
}))

describe('SubscriptionManager', () => {
  let subscriptionManager: SubscriptionManager

  beforeEach(() => {
    subscriptionManager = new SubscriptionManager()
    jest.clearAllMocks()
  })

  describe('getPlanConfig', () => {
    it('should return correct config for free plan', () => {
      const config = subscriptionManager.getPlanConfig('free' as SubscriptionPlan)
      expect(config.name).toBe('Free')
      expect(config.price).toBe(0)
      expect(config.appLimit).toBe(3)
    })

    it('should return correct config for pro plan', () => {
      const config = subscriptionManager.getPlanConfig('pro' as SubscriptionPlan)
      expect(config.name).toBe('Pro')
      expect(config.price).toBe(10)
      expect(config.appLimit).toBe(20)
    })

    it('should return correct config for premium plan', () => {
      const config = subscriptionManager.getPlanConfig('premium' as SubscriptionPlan)
      expect(config.name).toBe('Premium')
      expect(config.price).toBe(29)
      expect(config.appLimit).toBe(-1) // unlimited
    })
  })

  describe('getAllPlans', () => {
    it('should return all three subscription plans', () => {
      const plans = subscriptionManager.getAllPlans()
      expect(plans).toHaveLength(3)
      expect(plans.map(p => p.id)).toEqual(['free', 'pro', 'premium'])
    })
  })

  describe('createSubscription', () => {
    it('should create a new subscription and update user limits', async () => {
      const userId = 'user-123'
      const planId = 'pro' as SubscriptionPlan
      const mockSubscription = {
        id: 'sub-123',
        userId,
        planId,
        status: 'active' as SubscriptionStatus
      }

      ;(prisma.subscription.create as jest.Mock).mockResolvedValue(mockSubscription)
      ;(prisma.user.findUnique as jest.Mock).mockResolvedValue({
        id: userId,
        subscriptionPlan: 'free',
        subscriptions: [mockSubscription]
      })
      ;(prisma.user.update as jest.Mock).mockResolvedValue({})

      const result = await subscriptionManager.createSubscription(userId, planId)

      expect(result.success).toBe(true)
      expect(result.subscription).toEqual(mockSubscription)
      expect(prisma.subscription.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            userId,
            planId,
            status: 'active'
          })
        })
      )
    })

    it('should handle errors gracefully', async () => {
      ;(prisma.subscription.create as jest.Mock).mockRejectedValue(new Error('Database error'))

      const result = await subscriptionManager.createSubscription('user-123', 'pro' as SubscriptionPlan)

      expect(result.success).toBe(false)
    })
  })

  describe('updateSubscriptionLimits', () => {
    it('should update user app limit based on subscription plan', async () => {
      const userId = 'user-123'
      const mockUser = {
        id: userId,
        subscriptionPlan: 'pro' as SubscriptionPlan,
        subscriptions: [{
          planId: 'pro'
        }]
      }

      ;(prisma.user.findUnique as jest.Mock).mockResolvedValue(mockUser)
      ;(prisma.user.update as jest.Mock).mockResolvedValue({})

      await subscriptionManager.updateSubscriptionLimits(userId)

      expect(prisma.user.update).toHaveBeenCalledWith({
        where: { id: userId },
        data: {
          subscriptionPlan: 'pro',
          appLimit: 20
        }
      })
    })

    it('should throw error if user not found', async () => {
      ;(prisma.user.findUnique as jest.Mock).mockResolvedValue(null)

      await expect(subscriptionManager.updateSubscriptionLimits('invalid-user'))
        .rejects.toThrow('User not found')
    })
  })

  describe('canCreateApp', () => {
    it('should allow app creation when under limit', async () => {
      const mockUser = {
        id: 'user-123',
        appLimit: 3,
        apps: [{ id: 'app-1' }] // 1 app created
      }

      ;(prisma.user.findUnique as jest.Mock).mockResolvedValue(mockUser)

      const result = await subscriptionManager.canCreateApp('user-123')

      expect(result.allowed).toBe(true)
    })

    it('should deny app creation when limit reached', async () => {
      const mockUser = {
        id: 'user-123',
        appLimit: 3,
        apps: [{ id: 'app-1' }, { id: 'app-2' }, { id: 'app-3' }] // 3 apps created
      }

      ;(prisma.user.findUnique as jest.Mock).mockResolvedValue(mockUser)

      const result = await subscriptionManager.canCreateApp('user-123')

      expect(result.allowed).toBe(false)
      expect(result.reason).toContain('App limit reached')
    })

    it('should allow unlimited apps for premium users', async () => {
      const mockUser = {
        id: 'user-123',
        appLimit: -1, // unlimited
        apps: Array(100).fill({ id: 'app' }) // 100 apps
      }

      ;(prisma.user.findUnique as jest.Mock).mockResolvedValue(mockUser)

      const result = await subscriptionManager.canCreateApp('user-123')

      expect(result.allowed).toBe(true)
    })

    it('should deny if user not found', async () => {
      ;(prisma.user.findUnique as jest.Mock).mockResolvedValue(null)

      const result = await subscriptionManager.canCreateApp('invalid-user')

      expect(result.allowed).toBe(false)
      expect(result.reason).toBe('User not found')
    })
  })

  describe('getUserSubscription', () => {
    it('should return complete subscription info', async () => {
      const mockUser = {
        id: 'user-123',
        subscriptionPlan: 'pro' as SubscriptionPlan,
        subscriptionStatus: 'active' as SubscriptionStatus,
        appLimit: 20,
        apps: [{ id: 'app-1' }, { id: 'app-2' }],
        subscriptions: [{
          id: 'sub-123',
          planId: 'pro'
        }]
      }

      ;(prisma.user.findUnique as jest.Mock).mockResolvedValue(mockUser)

      const result = await subscriptionManager.getUserSubscription('user-123')

      expect(result).toMatchObject({
        plan: 'pro',
        status: 'active',
        appLimit: 20,
        currentAppCount: 2,
        remainingApps: 18
      })
    })

    it('should show unlimited for premium users', async () => {
      const mockUser = {
        id: 'user-123',
        subscriptionPlan: 'premium' as SubscriptionPlan,
        subscriptionStatus: 'active' as SubscriptionStatus,
        appLimit: -1,
        apps: Array(50).fill({ id: 'app' }),
        subscriptions: []
      }

      ;(prisma.user.findUnique as jest.Mock).mockResolvedValue(mockUser)

      const result = await subscriptionManager.getUserSubscription('user-123')

      expect(result?.remainingApps).toBe('unlimited')
    })
  })

  describe('upgradePlan', () => {
    it('should upgrade from free to pro', async () => {
      const mockUser = {
        id: 'user-123',
        subscriptionPlan: 'free' as SubscriptionPlan
      }

      ;(prisma.user.findUnique as jest.Mock).mockResolvedValue(mockUser)
      ;(prisma.user.update as jest.Mock).mockResolvedValue({})

      const result = await subscriptionManager.upgradePlan('user-123', 'pro' as SubscriptionPlan)

      expect(result.success).toBe(true)
      expect(result.message).toContain('Pro')
      expect(prisma.user.update).toHaveBeenCalledWith({
        where: { id: 'user-123' },
        data: {
          subscriptionPlan: 'pro',
          appLimit: 20
        }
      })
    })

    it('should prevent downgrade', async () => {
      const mockUser = {
        id: 'user-123',
        subscriptionPlan: 'pro' as SubscriptionPlan
      }

      ;(prisma.user.findUnique as jest.Mock).mockResolvedValue(mockUser)

      const result = await subscriptionManager.upgradePlan('user-123', 'free' as SubscriptionPlan)

      expect(result.success).toBe(false)
      expect(result.message).toContain('Cannot downgrade')
    })
  })

  describe('downgradeToFree', () => {
    it('should downgrade user to free plan', async () => {
      ;(prisma.user.update as jest.Mock).mockResolvedValue({})
      ;(prisma.subscription.updateMany as jest.Mock).mockResolvedValue({})

      await subscriptionManager.downgradeToFree('user-123')

      expect(prisma.user.update).toHaveBeenCalledWith({
        where: { id: 'user-123' },
        data: {
          subscriptionPlan: 'free',
          subscriptionStatus: 'canceled',
          appLimit: 3
        }
      })

      expect(prisma.subscription.updateMany).toHaveBeenCalledWith({
        where: {
          userId: 'user-123',
          status: 'active'
        },
        data: {
          status: 'canceled'
        }
      })
    })
  })

  describe('Subscription Plan Limits - Requirement 2.2, 2.4, 2.5', () => {
    it('should enforce free plan limit of 3 apps', async () => {
      const mockUser = {
        id: 'user-123',
        appLimit: 3,
        apps: [{ id: 'app-1' }, { id: 'app-2' }, { id: 'app-3' }]
      }

      ;(prisma.user.findUnique as jest.Mock).mockResolvedValue(mockUser)

      const result = await subscriptionManager.canCreateApp('user-123')
      expect(result.allowed).toBe(false)
    })

    it('should update limits immediately after upgrade', async () => {
      const mockUser = {
        id: 'user-123',
        subscriptionPlan: 'free' as SubscriptionPlan,
        subscriptions: [{ planId: 'pro' }]
      }

      ;(prisma.user.findUnique as jest.Mock).mockResolvedValue(mockUser)
      ;(prisma.user.update as jest.Mock).mockResolvedValue({})

      await subscriptionManager.updateSubscriptionLimits('user-123')

      expect(prisma.user.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            appLimit: 20 // Pro plan limit
          })
        })
      )
    })
  })
})
