import { AppGeneratorService } from '@/services/app-generator'
import { AppConfig, AppCategory } from '@/lib/types'
import { prisma } from '@/lib/prisma'
import { emitAppEvent } from '@/lib/events'
import { AIContentEngine } from '@/services/ai-content-engine'
import { SubscriptionManager } from '@/services/subscription-manager'

// Mock dependencies
jest.mock('@/lib/prisma', () => ({
  prisma: {
    app: {
      create: jest.fn(),
    },
    user: {
      findUnique: jest.fn(),
      update: jest.fn(),
    },
    subscription: {
      create: jest.fn(),
      updateMany: jest.fn(),
    },
  },
}))

jest.mock('@/lib/events', () => ({
  emitAppEvent: jest.fn(),
}))

jest.mock('@/services/ai-content-engine')
jest.mock('@/services/subscription-manager')

describe('AppGeneratorService', () => {
  let service: AppGeneratorService
  const mockUserId = 'user-123'
  let mockAIEngine: jest.Mocked<AIContentEngine>
  let mockSubscriptionManager: jest.Mocked<SubscriptionManager>

  beforeEach(() => {
    jest.clearAllMocks()
    
    // Mock AIContentEngine methods
    mockAIEngine = {
      generateAppName: jest.fn().mockResolvedValue(['App Pro', 'App Plus', 'My App', 'Smart App', 'App Master']),
      generateDescription: jest.fn().mockResolvedValue('A productivity app that helps you get things done efficiently.'),
      generateKeywords: jest.fn().mockResolvedValue(['productivity', 'task', 'mobile app', 'utility', 'tools'])
    } as any

    // Mock SubscriptionManager methods
    mockSubscriptionManager = {
      canCreateApp: jest.fn().mockResolvedValue({ allowed: true }),
      getUserSubscription: jest.fn().mockResolvedValue({
        plan: 'pro',
        appLimit: 20,
        currentAppCount: 5
      })
    } as any

    ;(AIContentEngine as jest.MockedClass<typeof AIContentEngine>).mockImplementation(() => mockAIEngine)
    ;(SubscriptionManager as jest.MockedClass<typeof SubscriptionManager>).mockImplementation(() => mockSubscriptionManager)
    
    service = new AppGeneratorService()
  })

  describe('validateAppConfig', () => {
    it('should validate a correct app configuration', () => {
      const validConfig: AppConfig = {
        name: 'Test App',
        category: 'productivity',
        colors: {
          primary: '#FF5733',
          secondary: '#33FF57',
          background: '#FFFFFF',
          text: '#000000',
        },
        contentType: 'static',
        monetization: {
          admob: {
            enabled: true,
          },
        },
        features: {
          pushNotifications: false,
          analytics: true,
          crashReporting: true,
        },
      }

      const result = service.validateAppConfig(validConfig)
      expect(result.valid).toBe(true)
      expect(result.errors).toBeUndefined()
    })

    it('should reject empty app name', () => {
      const invalidConfig: AppConfig = {
        name: '',
        category: 'productivity',
        colors: {
          primary: '#FF5733',
          secondary: '#33FF57',
          background: '#FFFFFF',
          text: '#000000',
        },
        contentType: 'static',
        monetization: {
          admob: {
            enabled: true,
          },
        },
        features: {
          pushNotifications: false,
          analytics: true,
          crashReporting: true,
        },
      }

      const result = service.validateAppConfig(invalidConfig)
      expect(result.valid).toBe(false)
      expect(result.errors).toContain('App name is required')
    })

    it('should reject app name longer than 50 characters', () => {
      const invalidConfig: AppConfig = {
        name: 'A'.repeat(51),
        category: 'productivity',
        colors: {
          primary: '#FF5733',
          secondary: '#33FF57',
          background: '#FFFFFF',
          text: '#000000',
        },
        contentType: 'static',
        monetization: {
          admob: {
            enabled: true,
          },
        },
        features: {
          pushNotifications: false,
          analytics: true,
          crashReporting: true,
        },
      }

      const result = service.validateAppConfig(invalidConfig)
      expect(result.valid).toBe(false)
      expect(result.errors).toContain('App name must be 50 characters or less')
    })

    it('should reject invalid color format', () => {
      const invalidConfig: AppConfig = {
        name: 'Test App',
        category: 'productivity',
        colors: {
          primary: 'invalid-color',
          secondary: '#33FF57',
          background: '#FFFFFF',
          text: '#000000',
        },
        contentType: 'static',
        monetization: {
          admob: {
            enabled: true,
          },
        },
        features: {
          pushNotifications: false,
          analytics: true,
          crashReporting: true,
        },
      }

      const result = service.validateAppConfig(invalidConfig)
      expect(result.valid).toBe(false)
      expect(result.errors).toContain('Invalid primary color format')
    })

    it('should reject invalid category', () => {
      const invalidConfig: any = {
        name: 'Test App',
        category: 'invalid-category',
        colors: {
          primary: '#FF5733',
          secondary: '#33FF57',
          background: '#FFFFFF',
          text: '#000000',
        },
        contentType: 'static',
        monetization: {
          admob: {
            enabled: true,
          },
        },
        features: {
          pushNotifications: false,
          analytics: true,
          crashReporting: true,
        },
      }

      const result = service.validateAppConfig(invalidConfig)
      expect(result.valid).toBe(false)
      expect(result.errors).toContain('Valid category is required')
    })
  })

  describe('getAppTemplate', () => {
    it('should return productivity template', () => {
      const template = service.getAppTemplate('productivity')
      expect(template.category).toBe('productivity')
      expect(template.structure).toBe('productivity-template')
      expect(template.baseFiles).toContain('App.tsx')
    })

    it('should return entertainment template', () => {
      const template = service.getAppTemplate('entertainment')
      expect(template.category).toBe('entertainment')
      expect(template.structure).toBe('entertainment-template')
      expect(template.baseFiles).toContain('components/MediaPlayer.tsx')
    })

    it('should return education template', () => {
      const template = service.getAppTemplate('education')
      expect(template.category).toBe('education')
      expect(template.structure).toBe('education-template')
      expect(template.baseFiles).toContain('components/LessonView.tsx')
    })

    it('should return lifestyle template', () => {
      const template = service.getAppTemplate('lifestyle')
      expect(template.category).toBe('lifestyle')
      expect(template.structure).toBe('lifestyle-template')
      expect(template.baseFiles).toContain('components/ContentFeed.tsx')
    })

    it('should return business template', () => {
      const template = service.getAppTemplate('business')
      expect(template.category).toBe('business')
      expect(template.structure).toBe('business-template')
      expect(template.baseFiles).toContain('components/Dashboard.tsx')
    })
  })

  describe('generateSingleApp', () => {
    const validConfig: AppConfig = {
      name: 'Test App',
      category: 'productivity',
      colors: {
        primary: '#FF5733',
        secondary: '#33FF57',
        background: '#FFFFFF',
        text: '#000000',
      },
      contentType: 'static',
      monetization: {
        admob: {
          enabled: true,
        },
      },
      features: {
        pushNotifications: false,
        analytics: true,
        crashReporting: true,
      },
    }

    it('should create app in database with AI content', async () => {
      const mockApp = {
        id: 'app-123',
        userId: mockUserId,
        name: 'Test App',
        packageName: 'com.appfactory.testapp.1234567890',
        category: 'productivity',
        status: 'created',
        config: validConfig,
        aiGeneratedContent: {
          alternativeNames: ['Test App Pro', 'Test App Plus', 'My Test App'],
          description: 'A productivity app that helps you get things done.',
          keywords: ['productivity', 'test app', 'mobile app'],
        },
        createdAt: new Date(),
        updatedAt: new Date(),
      }

      ;(prisma.app.create as jest.Mock).mockResolvedValue(mockApp)

      const result = await service.generateSingleApp(validConfig, mockUserId)

      expect(prisma.app.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          userId: mockUserId,
          name: 'Test App',
          category: 'productivity',
          status: 'created',
        }),
      })

      expect(result.id).toBe('app-123')
      expect(result.name).toBe('Test App')
      expect(result.aiGeneratedContent).toBeDefined()
      expect(result.aiGeneratedContent?.description).toBeTruthy()
      expect(result.aiGeneratedContent?.keywords).toBeDefined()
    })

    it('should emit app:created event', async () => {
      const mockApp = {
        id: 'app-123',
        userId: mockUserId,
        name: 'Test App',
        packageName: 'com.appfactory.testapp.1234567890',
        category: 'productivity',
        status: 'created',
        config: validConfig,
        aiGeneratedContent: {},
        createdAt: new Date(),
        updatedAt: new Date(),
      }

      ;(prisma.app.create as jest.Mock).mockResolvedValue(mockApp)

      await service.generateSingleApp(validConfig, mockUserId)

      expect(emitAppEvent).toHaveBeenCalledWith(
        'app:created',
        'app-123',
        mockUserId,
        expect.objectContaining({
          name: 'Test App',
          category: 'productivity',
        })
      )
    })

    it('should throw error for invalid configuration', async () => {
      const invalidConfig: AppConfig = {
        ...validConfig,
        name: '',
      }

      await expect(
        service.generateSingleApp(invalidConfig, mockUserId)
      ).rejects.toThrow('Invalid app configuration')
    })

    it('should generate unique package names', async () => {
      const mockApp1 = {
        id: 'app-1',
        userId: mockUserId,
        name: 'Test App',
        packageName: 'com.appfactory.testapp.1234567890',
        category: 'productivity',
        status: 'created',
        config: validConfig,
        aiGeneratedContent: {},
        createdAt: new Date(),
        updatedAt: new Date(),
      }

      const mockApp2 = {
        ...mockApp1,
        id: 'app-2',
        packageName: 'com.appfactory.testapp.1234567891',
      }

      ;(prisma.app.create as jest.Mock)
        .mockResolvedValueOnce(mockApp1)
        .mockResolvedValueOnce(mockApp2)

      const result1 = await service.generateSingleApp(validConfig, mockUserId)
      const result2 = await service.generateSingleApp(validConfig, mockUserId)

      expect(result1.packageName).toMatch(/^com\.appfactory\.testapp\.\d+$/)
      expect(result2.packageName).toMatch(/^com\.appfactory\.testapp\.\d+$/)
    })
  })

  describe('generateBatchApps', () => {
    it('should generate multiple apps', async () => {
      const configs: AppConfig[] = [
        {
          name: 'App 1',
          category: 'productivity',
          colors: {
            primary: '#FF5733',
            secondary: '#33FF57',
            background: '#FFFFFF',
            text: '#000000',
          },
          contentType: 'static',
          monetization: {
            admob: {
              enabled: true,
            },
          },
          features: {
            pushNotifications: false,
            analytics: true,
            crashReporting: true,
          },
        },
        {
          name: 'App 2',
          category: 'entertainment',
          colors: {
            primary: '#FF5733',
            secondary: '#33FF57',
            background: '#FFFFFF',
            text: '#000000',
          },
          contentType: 'dynamic',
          monetization: {
            admob: {
              enabled: true,
            },
          },
          features: {
            pushNotifications: false,
            analytics: true,
            crashReporting: true,
          },
        },
      ]

      ;(prisma.app.create as jest.Mock)
        .mockResolvedValueOnce({
          id: 'app-1',
          userId: mockUserId,
          name: 'App 1',
          packageName: 'com.appfactory.app1.123',
          category: 'productivity',
          status: 'created',
          config: configs[0],
          aiGeneratedContent: {},
          createdAt: new Date(),
          updatedAt: new Date(),
        })
        .mockResolvedValueOnce({
          id: 'app-2',
          userId: mockUserId,
          name: 'App 2',
          packageName: 'com.appfactory.app2.456',
          category: 'entertainment',
          status: 'created',
          config: configs[1],
          aiGeneratedContent: {},
          createdAt: new Date(),
          updatedAt: new Date(),
        })

      const results = await service.generateBatchApps(configs, mockUserId)

      expect(results).toHaveLength(2)
      expect(results[0].name).toBe('App 1')
      expect(results[1].name).toBe('App 2')
      expect(prisma.app.create).toHaveBeenCalledTimes(2)
    })
  })

  describe('Subscription Limit Control - Requirements 2.2, 2.5', () => {
    const validConfig: AppConfig = {
      name: 'Test App',
      category: 'productivity',
      colors: {
        primary: '#FF5733',
        secondary: '#33FF57',
        background: '#FFFFFF',
        text: '#000000',
      },
      contentType: 'static',
      monetization: {
        admob: {
          enabled: true,
        },
      },
      features: {
        pushNotifications: false,
        analytics: true,
        crashReporting: true,
      },
    }

    it('should check subscription limits before creating app', async () => {
      mockSubscriptionManager.canCreateApp.mockResolvedValue({ allowed: true })
      
      const mockApp = {
        id: 'app-123',
        userId: mockUserId,
        name: 'Test App',
        packageName: 'com.appfactory.testapp.123',
        category: 'productivity',
        status: 'created',
        config: validConfig,
        aiGeneratedContent: {},
        createdAt: new Date(),
        updatedAt: new Date(),
      }

      ;(prisma.app.create as jest.Mock).mockResolvedValue(mockApp)

      await service.generateSingleApp(validConfig, mockUserId)

      expect(mockSubscriptionManager.canCreateApp).toHaveBeenCalledWith(mockUserId)
    })

    it('should prevent app creation when limit is reached', async () => {
      mockSubscriptionManager.canCreateApp.mockResolvedValue({
        allowed: false,
        reason: 'App limit reached (3/3). Upgrade your plan to create more apps.'
      })

      await expect(
        service.generateSingleApp(validConfig, mockUserId)
      ).rejects.toThrow('App limit reached')
    })

    it('should allow unlimited apps for premium users', async () => {
      mockSubscriptionManager.canCreateApp.mockResolvedValue({ allowed: true })
      mockSubscriptionManager.getUserSubscription.mockResolvedValue({
        plan: 'premium',
        appLimit: -1,
        currentAppCount: 100
      } as any)

      const mockApp = {
        id: 'app-123',
        userId: mockUserId,
        name: 'Test App',
        packageName: 'com.appfactory.testapp.123',
        category: 'productivity',
        status: 'created',
        config: validConfig,
        aiGeneratedContent: {},
        createdAt: new Date(),
        updatedAt: new Date(),
      }

      ;(prisma.app.create as jest.Mock).mockResolvedValue(mockApp)

      const result = await service.generateSingleApp(validConfig, mockUserId)
      expect(result).toBeDefined()
    })

    it('should prevent batch generation for free users', async () => {
      mockSubscriptionManager.getUserSubscription.mockResolvedValue({
        plan: 'free',
        appLimit: 3,
        currentAppCount: 1
      } as any)

      const configs = [validConfig, validConfig]

      await expect(
        service.generateBatchApps(configs, mockUserId)
      ).rejects.toThrow('Batch generation is only available for Pro and Premium users')
    })

    it('should stop batch generation when limit is reached', async () => {
      mockSubscriptionManager.getUserSubscription.mockResolvedValue({
        plan: 'pro',
        appLimit: 20,
        currentAppCount: 18
      } as any)

      // First app succeeds, second app hits limit during canCreateApp check in batch loop
      mockSubscriptionManager.canCreateApp
        .mockResolvedValueOnce({ allowed: true }) // First check in batch loop
        .mockResolvedValueOnce({ allowed: true }) // First check in generateSingleApp
        .mockResolvedValueOnce({ allowed: true }) // Second check in batch loop
        .mockResolvedValueOnce({ allowed: true }) // Second check in generateSingleApp
        .mockResolvedValueOnce({ 
          allowed: false, 
          reason: 'App limit reached (20/20)' 
        }) // Third check in batch loop - stops here

      const configs = [validConfig, validConfig, validConfig]

      ;(prisma.app.create as jest.Mock)
        .mockResolvedValueOnce({
          id: 'app-1',
          userId: mockUserId,
          name: 'Test App',
          packageName: 'com.appfactory.testapp.1',
          category: 'productivity',
          status: 'created',
          config: validConfig,
          aiGeneratedContent: {},
          createdAt: new Date(),
          updatedAt: new Date(),
        })
        .mockResolvedValueOnce({
          id: 'app-2',
          userId: mockUserId,
          name: 'Test App',
          packageName: 'com.appfactory.testapp.2',
          category: 'productivity',
          status: 'created',
          config: validConfig,
          aiGeneratedContent: {},
          createdAt: new Date(),
          updatedAt: new Date(),
        })

      const results = await service.generateBatchApps(configs, mockUserId)

      // Should only create 2 apps before hitting limit
      expect(results).toHaveLength(2)
      expect(mockSubscriptionManager.canCreateApp).toHaveBeenCalledTimes(5)
    })
  })
})
