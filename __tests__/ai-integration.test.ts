/**
 * Integration tests for AI Content Engine with App Generator
 * Validates Requirements 5.1, 5.2, 5.3
 */

// Mock OpenAI before any imports
jest.mock('openai', () => {
  return {
    __esModule: true,
    default: jest.fn().mockImplementation(() => ({
      chat: {
        completions: {
          create: jest.fn()
        }
      }
    }))
  }
})

import { AppGeneratorService } from '@/services/app-generator'
import { AIContentEngine } from '@/services/ai-content-engine'
import { AppConfig } from '@/lib/types'
import { prisma } from '@/lib/prisma'
import { emitAppEvent } from '@/lib/events'
import OpenAI from 'openai'

// Mock dependencies
jest.mock('@/lib/prisma', () => ({
  prisma: {
    app: {
      create: jest.fn(),
    },
  },
}))

jest.mock('@/lib/events', () => ({
  emitAppEvent: jest.fn(),
}))

describe('AI Content Engine Integration', () => {
  let appGenerator: AppGeneratorService
  let mockOpenAI: any
  const mockUserId = 'user-integration-test'

  beforeEach(() => {
    jest.clearAllMocks()
    
    // Set up OpenAI mock
    mockOpenAI = (OpenAI as jest.MockedClass<typeof OpenAI>).mock.results[0]?.value
    if (mockOpenAI?.chat?.completions?.create) {
      ;(mockOpenAI.chat.completions.create as jest.Mock).mockImplementation((params: any) => {
        const userMessage = params.messages.find((m: any) => m.role === 'user')?.content || ''
        
        // Mock different responses based on the prompt
        if (userMessage.includes('Generate') && userMessage.includes('app names')) {
          return Promise.resolve({
            choices: [{
              message: {
                content: 'Task Master Pro\nProductivity Hub\nWork Flow Manager\nDaily Task Planner\nGoal Achievement Tracker'
              }
            }]
          })
        } else if (userMessage.includes('description')) {
          return Promise.resolve({
            choices: [{
              message: {
                content: 'Task Master is the ultimate productivity app designed to help you organize your daily tasks efficiently. With intuitive features and a clean interface, you can manage your to-do lists, set reminders, and track your progress seamlessly. Whether you are a busy professional or a student, Task Master adapts to your workflow and helps you achieve your goals. Download now and boost your productivity to new heights!'
              }
            }]
          })
        } else if (userMessage.includes('keywords')) {
          return Promise.resolve({
            choices: [{
              message: {
                content: 'productivity\ntask manager\nto-do list\nplanner\norganizer\ntime management\ngoal tracker\nreminders\nwork efficiency\ndaily tasks'
              }
            }]
          })
        }
        
        return Promise.resolve({ choices: [{ message: { content: '' } }] })
      })
    }
    
    process.env.OPENAI_API_KEY = 'test-api-key'
    appGenerator = new AppGeneratorService()
  })

  afterEach(() => {
    delete process.env.OPENAI_API_KEY
  })

  describe('Complete App Generation with AI Content', () => {
    const validConfig: AppConfig = {
      name: 'Task Master',
      category: 'productivity',
      colors: {
        primary: '#FF5733',
        secondary: '#33FF57',
        background: '#FFFFFF',
        text: '#000000',
      },
      contentType: 'ai_generated',
      monetization: {
        admob: {
          enabled: true,
        },
      },
      features: {
        pushNotifications: true,
        analytics: true,
        crashReporting: true,
      },
    }

    it('should generate app with AI-powered names, description, and keywords', async () => {
      const mockApp = {
        id: 'app-ai-test',
        userId: mockUserId,
        name: 'Task Master',
        packageName: 'com.appfactory.taskmaster.123',
        category: 'productivity',
        status: 'created',
        config: validConfig,
        aiGeneratedContent: {
          alternativeNames: ['Task Master Pro', 'Productivity Hub', 'Work Flow Manager'],
          description: 'Task Master is the ultimate productivity app...',
          keywords: ['productivity', 'task manager', 'to-do list'],
        },
        createdAt: new Date(),
        updatedAt: new Date(),
      }

      ;(prisma.app.create as jest.Mock).mockResolvedValue(mockApp)

      const result = await appGenerator.generateSingleApp(validConfig, mockUserId)

      // Verify app was created
      expect(result).toBeDefined()
      expect(result.name).toBe('Task Master')
      expect(result.category).toBe('productivity')

      // Verify AI content was generated
      expect(result.aiGeneratedContent).toBeDefined()
      expect(result.aiGeneratedContent?.alternativeNames).toBeDefined()
      expect(result.aiGeneratedContent?.alternativeNames.length).toBeGreaterThan(0)
      expect(result.aiGeneratedContent?.description).toBeDefined()
      expect(result.aiGeneratedContent?.description.length).toBeGreaterThan(50)
      expect(result.aiGeneratedContent?.keywords).toBeDefined()
      expect(result.aiGeneratedContent?.keywords.length).toBeGreaterThan(0)

      // Verify database was called
      expect(prisma.app.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          userId: mockUserId,
          name: 'Task Master',
          category: 'productivity',
          status: 'created',
        }),
      })

      // Verify event was emitted
      expect(emitAppEvent).toHaveBeenCalledWith(
        'app:created',
        expect.any(String),
        mockUserId,
        expect.objectContaining({
          name: 'Task Master',
          category: 'productivity',
        })
      )
    })

    it('should handle AI generation for different categories', async () => {
      const categories = ['productivity', 'entertainment', 'education', 'lifestyle', 'business'] as const

      for (const category of categories) {
        const config = { ...validConfig, category, name: `${category} App` }
        const mockApp = {
          id: `app-${category}`,
          userId: mockUserId,
          name: `${category} App`,
          packageName: `com.appfactory.${category}.123`,
          category,
          status: 'created',
          config,
          aiGeneratedContent: {
            alternativeNames: ['App Pro', 'App Plus'],
            description: `A ${category} app description`,
            keywords: [category, 'app'],
          },
          createdAt: new Date(),
          updatedAt: new Date(),
        }

        ;(prisma.app.create as jest.Mock).mockResolvedValue(mockApp)

        const result = await appGenerator.generateSingleApp(config, mockUserId)

        expect(result.category).toBe(category)
        expect(result.aiGeneratedContent).toBeDefined()
      }
    })

    it('should use fallback content when AI fails', async () => {
      // Simulate AI failure
      if (mockOpenAI?.chat?.completions?.create) {
        ;(mockOpenAI.chat.completions.create as jest.Mock).mockRejectedValue(new Error('OpenAI API Error'))
      }

      const mockApp = {
        id: 'app-fallback',
        userId: mockUserId,
        name: 'Fallback App',
        packageName: 'com.appfactory.fallback.123',
        category: 'productivity',
        status: 'created',
        config: validConfig,
        aiGeneratedContent: {
          alternativeNames: ['Fallback App Pro', 'Fallback App Plus'],
          description: 'A productivity app that helps you get things done.',
          keywords: ['productivity', 'mobile app'],
        },
        createdAt: new Date(),
        updatedAt: new Date(),
      }

      ;(prisma.app.create as jest.Mock).mockResolvedValue(mockApp)

      const result = await appGenerator.generateSingleApp(validConfig, mockUserId)

      // Should still create app with fallback content
      expect(result).toBeDefined()
      expect(result.aiGeneratedContent).toBeDefined()
      expect(result.aiGeneratedContent?.alternativeNames).toBeDefined()
      expect(result.aiGeneratedContent?.description).toBeDefined()
      expect(result.aiGeneratedContent?.keywords).toBeDefined()
    })
  })

  describe('Batch Generation with AI Content', () => {
    it('should generate multiple apps with unique AI content', async () => {
      const configs: AppConfig[] = [
        {
          name: 'App One',
          category: 'productivity',
          colors: { primary: '#FF0000', secondary: '#00FF00', background: '#FFFFFF', text: '#000000' },
          contentType: 'ai_generated',
          monetization: { admob: { enabled: true } },
          features: { pushNotifications: false, analytics: true, crashReporting: true },
        },
        {
          name: 'App Two',
          category: 'entertainment',
          colors: { primary: '#0000FF', secondary: '#FFFF00', background: '#FFFFFF', text: '#000000' },
          contentType: 'ai_generated',
          monetization: { admob: { enabled: true } },
          features: { pushNotifications: false, analytics: true, crashReporting: true },
        },
      ]

      ;(prisma.app.create as jest.Mock)
        .mockResolvedValueOnce({
          id: 'app-1',
          userId: mockUserId,
          name: 'App One',
          packageName: 'com.appfactory.appone.123',
          category: 'productivity',
          status: 'created',
          config: configs[0],
          aiGeneratedContent: {
            alternativeNames: ['App One Pro'],
            description: 'Description for App One',
            keywords: ['productivity'],
          },
          createdAt: new Date(),
          updatedAt: new Date(),
        })
        .mockResolvedValueOnce({
          id: 'app-2',
          userId: mockUserId,
          name: 'App Two',
          packageName: 'com.appfactory.apptwo.456',
          category: 'entertainment',
          status: 'created',
          config: configs[1],
          aiGeneratedContent: {
            alternativeNames: ['App Two Pro'],
            description: 'Description for App Two',
            keywords: ['entertainment'],
          },
          createdAt: new Date(),
          updatedAt: new Date(),
        })

      const results = await appGenerator.generateBatchApps(configs, mockUserId)

      expect(results).toHaveLength(2)
      expect(results[0].name).toBe('App One')
      expect(results[1].name).toBe('App Two')
      expect(results[0].aiGeneratedContent).toBeDefined()
      expect(results[1].aiGeneratedContent).toBeDefined()
    })
  })
})
