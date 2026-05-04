// Unit tests for BatchGenerator
// Tests batch app generation with varied configurations

import { BatchGenerator } from '@/services/batch-generator'
import { AppGeneratorService } from '@/services/app-generator'
import { SubscriptionManager } from '@/services/subscription-manager'
import { prisma } from '@/lib/prisma'

// Mock dependencies
jest.mock('@/services/app-generator')
jest.mock('@/services/subscription-manager')
jest.mock('@/lib/prisma', () => ({
  prisma: {
    user: {
      findUnique: jest.fn(),
      update: jest.fn(),
    },
    app: {
      create: jest.fn(),
    },
    subscription: {
      findFirst: jest.fn(),
    },
  },
}))
jest.mock('@/lib/events', () => ({
  emitAppEvent: jest.fn(),
}))

describe('BatchGenerator', () => {
  let batchGenerator: BatchGenerator
  let mockAppGenerator: jest.Mocked<AppGeneratorService>
  let mockSubscriptionManager: jest.Mocked<SubscriptionManager>

  beforeEach(() => {
    jest.clearAllMocks()
    
    batchGenerator = new BatchGenerator()
    mockAppGenerator = (batchGenerator as any).appGenerator
    mockSubscriptionManager = (batchGenerator as any).subscriptionManager
  })

  describe('generateBatch', () => {
    it('should reject batch generation for free users', async () => {
      // Mock free user subscription
      mockSubscriptionManager.getUserSubscription.mockResolvedValue({
        plan: 'free',
        planConfig: { id: 'free', name: 'Free', price: 0, appLimit: 3, features: [] },
        status: 'active',
        appLimit: 3,
        currentAppCount: 0,
        remainingApps: 3,
        subscription: null
      })

      const result = await batchGenerator.generateBatch({
        userId: 'user-1',
        count: 20
      })

      expect(result.success).toBe(false)
      expect(result.appsCreated).toBe(0)
      expect(result.errors).toContain('Batch generation is only available for Pro and Premium users')
    })

    it('should generate multiple apps for Pro users', async () => {
      // Mock Pro user subscription
      mockSubscriptionManager.getUserSubscription.mockResolvedValue({
        plan: 'pro',
        planConfig: { id: 'pro', name: 'Pro', price: 10, appLimit: 20, features: [] },
        status: 'active',
        appLimit: 20,
        currentAppCount: 0,
        remainingApps: 20,
        subscription: null
      })

      // Mock successful app creation
      mockSubscriptionManager.canCreateApp.mockResolvedValue({ allowed: true })
      mockAppGenerator.generateSingleApp.mockResolvedValue({
        id: 'app-1',
        userId: 'user-1',
        name: 'Test App',
        packageName: 'com.test.app',
        category: 'productivity',
        status: 'created',
        config: {} as any,
        aiGeneratedContent: {} as any,
        createdAt: new Date(),
        updatedAt: new Date()
      })

      const result = await batchGenerator.generateBatch({
        userId: 'user-1',
        count: 5
      })

      expect(result.success).toBe(true)
      expect(result.appsCreated).toBe(5)
      expect(mockAppGenerator.generateSingleApp).toHaveBeenCalledTimes(5)
    })

    it('should generate apps with varied configurations', async () => {
      // Mock Premium user subscription
      mockSubscriptionManager.getUserSubscription.mockResolvedValue({
        plan: 'premium',
        planConfig: { id: 'premium', name: 'Premium', price: 29, appLimit: -1, features: [] },
        status: 'active',
        appLimit: -1,
        currentAppCount: 0,
        remainingApps: 'unlimited',
        subscription: null
      })

      mockSubscriptionManager.canCreateApp.mockResolvedValue({ allowed: true })
      
      const generatedConfigs: any[] = []
      mockAppGenerator.generateSingleApp.mockImplementation(async (config) => {
        generatedConfigs.push(config)
        return {
          id: `app-${generatedConfigs.length}`,
          userId: 'user-1',
          name: config.name,
          packageName: `com.test.${config.name}`,
          category: config.category,
          status: 'created',
          config,
          aiGeneratedContent: {} as any,
          createdAt: new Date(),
          updatedAt: new Date()
        }
      })

      const result = await batchGenerator.generateBatch({
        userId: 'user-1',
        count: 10
      })

      expect(result.success).toBe(true)
      expect(result.appsCreated).toBe(10)

      // Verify configurations are varied
      const names = generatedConfigs.map(c => c.name)
      const uniqueNames = new Set(names)
      expect(uniqueNames.size).toBeGreaterThan(1) // Should have different names

      const colors = generatedConfigs.map(c => c.colors.primary)
      const uniqueColors = new Set(colors)
      expect(uniqueColors.size).toBeGreaterThan(1) // Should have different colors

      const contentTypes = generatedConfigs.map(c => c.contentType)
      const uniqueContentTypes = new Set(contentTypes)
      expect(uniqueContentTypes.size).toBeGreaterThan(1) // Should have different content types
    })

    it('should respect subscription limits during batch generation', async () => {
      // Mock Pro user with limited remaining apps
      mockSubscriptionManager.getUserSubscription.mockResolvedValue({
        plan: 'pro',
        planConfig: { id: 'pro', name: 'Pro', price: 10, appLimit: 20, features: [] },
        status: 'active',
        appLimit: 20,
        currentAppCount: 17,
        remainingApps: 3,
        subscription: null
      })

      // Allow only 3 apps
      let appsCreated = 0
      mockSubscriptionManager.canCreateApp.mockImplementation(async () => {
        if (appsCreated < 3) {
          return { allowed: true }
        }
        return { allowed: false, reason: 'App limit reached' }
      })

      mockAppGenerator.generateSingleApp.mockImplementation(async (config) => {
        appsCreated++
        return {
          id: `app-${appsCreated}`,
          userId: 'user-1',
          name: config.name,
          packageName: `com.test.${config.name}`,
          category: config.category,
          status: 'created',
          config,
          aiGeneratedContent: {} as any,
          createdAt: new Date(),
          updatedAt: new Date()
        }
      })

      const result = await batchGenerator.generateBatch({
        userId: 'user-1',
        count: 10 // Request 10 but should only create 3
      })

      expect(result.appsCreated).toBe(3)
      expect(result.errors.length).toBeGreaterThan(0)
      expect(result.errors[0]).toContain('App limit reached')
    })

    it('should continue batch generation even if some apps fail', async () => {
      mockSubscriptionManager.getUserSubscription.mockResolvedValue({
        plan: 'premium',
        planConfig: { id: 'premium', name: 'Premium', price: 29, appLimit: -1, features: [] },
        status: 'active',
        appLimit: -1,
        currentAppCount: 0,
        remainingApps: 'unlimited',
        subscription: null
      })

      mockSubscriptionManager.canCreateApp.mockResolvedValue({ allowed: true })

      // Fail on 3rd app
      let callCount = 0
      mockAppGenerator.generateSingleApp.mockImplementation(async (config) => {
        callCount++
        if (callCount === 3) {
          throw new Error('Build failed')
        }
        return {
          id: `app-${callCount}`,
          userId: 'user-1',
          name: config.name,
          packageName: `com.test.${config.name}`,
          category: config.category,
          status: 'created',
          config,
          aiGeneratedContent: {} as any,
          createdAt: new Date(),
          updatedAt: new Date()
        }
      })

      const result = await batchGenerator.generateBatch({
        userId: 'user-1',
        count: 5
      })

      expect(result.appsCreated).toBe(4) // 5 attempts, 1 failed
      expect(result.errors.length).toBe(1)
      expect(result.errors[0]).toContain('Build failed')
    })

    it('should use base category when specified', async () => {
      mockSubscriptionManager.getUserSubscription.mockResolvedValue({
        plan: 'pro',
        planConfig: { id: 'pro', name: 'Pro', price: 10, appLimit: 20, features: [] },
        status: 'active',
        appLimit: 20,
        currentAppCount: 0,
        remainingApps: 20,
        subscription: null
      })

      mockSubscriptionManager.canCreateApp.mockResolvedValue({ allowed: true })

      const generatedConfigs: any[] = []
      mockAppGenerator.generateSingleApp.mockImplementation(async (config) => {
        generatedConfigs.push(config)
        return {
          id: `app-${generatedConfigs.length}`,
          userId: 'user-1',
          name: config.name,
          packageName: `com.test.${config.name}`,
          category: config.category,
          status: 'created',
          config,
          aiGeneratedContent: {} as any,
          createdAt: new Date(),
          updatedAt: new Date()
        }
      })

      await batchGenerator.generateBatch({
        userId: 'user-1',
        baseCategory: 'education',
        count: 5
      })

      // All apps should be education category
      const categories = generatedConfigs.map(c => c.category)
      expect(categories.every(c => c === 'education')).toBe(true)
    })
  })

  describe('getBatchQuota', () => {
    it('should return unavailable for free users', async () => {
      mockSubscriptionManager.getUserSubscription.mockResolvedValue({
        plan: 'free',
        planConfig: { id: 'free', name: 'Free', price: 0, appLimit: 3, features: [] },
        status: 'active',
        appLimit: 3,
        currentAppCount: 0,
        remainingApps: 3,
        subscription: null
      })

      const quota = await batchGenerator.getBatchQuota('user-1')

      expect(quota.available).toBe(false)
      expect(quota.maxApps).toBe(0)
      expect(quota.reason).toContain('Pro or Premium')
    })

    it('should return remaining apps for Pro users', async () => {
      mockSubscriptionManager.getUserSubscription.mockResolvedValue({
        plan: 'pro',
        planConfig: { id: 'pro', name: 'Pro', price: 10, appLimit: 20, features: [] },
        status: 'active',
        appLimit: 20,
        currentAppCount: 5,
        remainingApps: 15,
        subscription: null
      })

      const quota = await batchGenerator.getBatchQuota('user-1')

      expect(quota.available).toBe(true)
      expect(quota.maxApps).toBe(15)
    })

    it('should return 100 for Premium users with unlimited apps', async () => {
      mockSubscriptionManager.getUserSubscription.mockResolvedValue({
        plan: 'premium',
        planConfig: { id: 'premium', name: 'Premium', price: 29, appLimit: -1, features: [] },
        status: 'active',
        appLimit: -1,
        currentAppCount: 50,
        remainingApps: 'unlimited',
        subscription: null
      })

      const quota = await batchGenerator.getBatchQuota('user-1')

      expect(quota.available).toBe(true)
      expect(quota.maxApps).toBe(100)
    })

    it('should return unavailable when limit reached', async () => {
      mockSubscriptionManager.getUserSubscription.mockResolvedValue({
        plan: 'pro',
        planConfig: { id: 'pro', name: 'Pro', price: 10, appLimit: 20, features: [] },
        status: 'active',
        appLimit: 20,
        currentAppCount: 20,
        remainingApps: 0,
        subscription: null
      })

      const quota = await batchGenerator.getBatchQuota('user-1')

      expect(quota.available).toBe(false)
      expect(quota.maxApps).toBe(0)
      expect(quota.reason).toContain('limit reached')
    })
  })

  describe('queueBatchGeneration', () => {
    it('should queue a batch generation job', async () => {
      const result = await batchGenerator.queueBatchGeneration({
        userId: 'user-1',
        count: 10
      })

      expect(result.jobId).toBeDefined()
      expect(result.status).toBe('queued')
      expect(result.jobId).toMatch(/^batch-/)
    })

    it('should process queued jobs sequentially', async () => {
      // Mock Pro user subscription
      mockSubscriptionManager.getUserSubscription.mockResolvedValue({
        plan: 'pro',
        planConfig: { id: 'pro', name: 'Pro', price: 10, appLimit: 20, features: [] },
        status: 'active',
        appLimit: 20,
        currentAppCount: 0,
        remainingApps: 20,
        subscription: null
      })

      mockSubscriptionManager.canCreateApp.mockResolvedValue({ allowed: true })
      mockAppGenerator.generateSingleApp.mockResolvedValue({
        id: 'app-1',
        userId: 'user-1',
        name: 'Test App',
        packageName: 'com.test.app',
        category: 'productivity',
        status: 'created',
        config: {} as any,
        aiGeneratedContent: {} as any,
        createdAt: new Date(),
        updatedAt: new Date()
      })

      // Queue first job
      const job1 = await batchGenerator.queueBatchGeneration({
        userId: 'user-1',
        count: 3
      })

      expect(job1.status).toBe('queued')

      // Wait for processing
      await new Promise(resolve => setTimeout(resolve, 100))

      // Check job status
      const status1 = await batchGenerator.getBatchJobStatus(job1.jobId)
      expect(status1).toBeDefined()
      expect(['processing', 'completed']).toContain(status1?.status)
    })

    it('should handle multiple concurrent batch requests sequentially', async () => {
      mockSubscriptionManager.getUserSubscription.mockResolvedValue({
        plan: 'premium',
        planConfig: { id: 'premium', name: 'Premium', price: 29, appLimit: -1, features: [] },
        status: 'active',
        appLimit: -1,
        currentAppCount: 0,
        remainingApps: 'unlimited',
        subscription: null
      })

      mockSubscriptionManager.canCreateApp.mockResolvedValue({ allowed: true })
      mockAppGenerator.generateSingleApp.mockResolvedValue({
        id: 'app-1',
        userId: 'user-1',
        name: 'Test App',
        packageName: 'com.test.app',
        category: 'productivity',
        status: 'created',
        config: {} as any,
        aiGeneratedContent: {} as any,
        createdAt: new Date(),
        updatedAt: new Date()
      })

      // Queue multiple jobs
      const job1 = await batchGenerator.queueBatchGeneration({
        userId: 'user-1',
        count: 2
      })

      const job2 = await batchGenerator.queueBatchGeneration({
        userId: 'user-2',
        count: 2
      })

      expect(job1.jobId).not.toBe(job2.jobId)
      expect(job1.status).toBe('queued')
      expect(job2.status).toBe('queued')

      // Wait for processing
      await new Promise(resolve => setTimeout(resolve, 200))

      // Both jobs should be processed
      const status1 = await batchGenerator.getBatchJobStatus(job1.jobId)
      const status2 = await batchGenerator.getBatchJobStatus(job2.jobId)

      expect(status1).toBeDefined()
      expect(status2).toBeDefined()
    })

    it('should return job status with result when completed', async () => {
      mockSubscriptionManager.getUserSubscription.mockResolvedValue({
        plan: 'pro',
        planConfig: { id: 'pro', name: 'Pro', price: 10, appLimit: 20, features: [] },
        status: 'active',
        appLimit: 20,
        currentAppCount: 0,
        remainingApps: 20,
        subscription: null
      })

      mockSubscriptionManager.canCreateApp.mockResolvedValue({ allowed: true })
      mockAppGenerator.generateSingleApp.mockResolvedValue({
        id: 'app-1',
        userId: 'user-1',
        name: 'Test App',
        packageName: 'com.test.app',
        category: 'productivity',
        status: 'created',
        config: {} as any,
        aiGeneratedContent: {} as any,
        createdAt: new Date(),
        updatedAt: new Date()
      })

      const job = await batchGenerator.queueBatchGeneration({
        userId: 'user-1',
        count: 2
      })

      // Wait for processing to complete
      await new Promise(resolve => setTimeout(resolve, 200))

      const status = await batchGenerator.getBatchJobStatus(job.jobId)
      
      expect(status).toBeDefined()
      expect(status?.result).toBeDefined()
      expect(status?.result?.appsCreated).toBeGreaterThan(0)
    })
  })

  describe('getUserBatchJobs', () => {
    it('should return all jobs for a specific user', async () => {
      mockSubscriptionManager.getUserSubscription.mockResolvedValue({
        plan: 'pro',
        planConfig: { id: 'pro', name: 'Pro', price: 10, appLimit: 20, features: [] },
        status: 'active',
        appLimit: 20,
        currentAppCount: 0,
        remainingApps: 20,
        subscription: null
      })

      // Queue jobs for different users
      await batchGenerator.queueBatchGeneration({
        userId: 'user-1',
        count: 5
      })

      await batchGenerator.queueBatchGeneration({
        userId: 'user-2',
        count: 3
      })

      await batchGenerator.queueBatchGeneration({
        userId: 'user-1',
        count: 2
      })

      // Get jobs for user-1
      const user1Jobs = await batchGenerator.getUserBatchJobs('user-1')
      
      expect(user1Jobs.length).toBe(2)
      expect(user1Jobs.every(job => job.userId === 'user-1')).toBe(true)

      // Get jobs for user-2
      const user2Jobs = await batchGenerator.getUserBatchJobs('user-2')
      
      expect(user2Jobs.length).toBe(1)
      expect(user2Jobs[0].userId).toBe('user-2')
    })

    it('should return empty array for user with no jobs', async () => {
      const jobs = await batchGenerator.getUserBatchJobs('user-3')
      expect(jobs).toEqual([])
    })
  })
})
