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

import { AIContentEngine } from '@/services/ai-content-engine'
import { AppCategory } from '@/lib/types'
import OpenAI from 'openai'

describe('AIContentEngine', () => {
  let aiEngine: AIContentEngine
  let mockOpenAI: jest.Mocked<OpenAI>

  beforeEach(() => {
    // Set environment variable for tests
    process.env.OPENAI_API_KEY = 'test-api-key'
    
    // Clear all mocks
    jest.clearAllMocks()
    
    // Mock OpenAI instance
    mockOpenAI = {
      chat: {
        completions: {
          create: jest.fn(),
        },
      },
    } as any

    ;(OpenAI as jest.MockedClass<typeof OpenAI>).mockImplementation(() => mockOpenAI)
    
    aiEngine = new AIContentEngine()
  })

  afterEach(() => {
    delete process.env.OPENAI_API_KEY
  })

  describe('constructor', () => {
    it('should throw error if OPENAI_API_KEY is not set', () => {
      delete process.env.OPENAI_API_KEY
      expect(() => new AIContentEngine()).toThrow('OPENAI_API_KEY environment variable is not set')
    })

    it('should initialize OpenAI client with API key', () => {
      process.env.OPENAI_API_KEY = 'test-key-123'
      new AIContentEngine()
      expect(OpenAI).toHaveBeenCalledWith({ apiKey: 'test-key-123' })
    })
  })

  describe('generateAppName', () => {
    it('should generate alternative app names using OpenAI', async () => {
      const mockResponse = {
        choices: [
          {
            message: {
              content: 'Task Master\nProductivity Pro\nWork Flow\nDaily Planner\nGoal Tracker'
            }
          }
        ]
      }

      ;(mockOpenAI.chat.completions.create as jest.Mock).mockResolvedValue(mockResponse)

      const result = await aiEngine.generateAppName('productivity', ['task', 'planner'])

      expect(result).toHaveLength(5)
      expect(result).toContain('Task Master')
      expect(result).toContain('Productivity Pro')
      expect(mockOpenAI.chat.completions.create).toHaveBeenCalledWith(
        expect.objectContaining({
          model: 'gpt-3.5-turbo',
          messages: expect.arrayContaining([
            expect.objectContaining({ role: 'system' }),
            expect.objectContaining({ role: 'user' })
          ]),
          temperature: 0.8
        })
      )
    })

    it('should return fallback names if OpenAI returns insufficient names', async () => {
      const mockResponse = {
        choices: [
          {
            message: {
              content: 'App One\nApp Two'
            }
          }
        ]
      }

      ;(mockOpenAI.chat.completions.create as jest.Mock).mockResolvedValue(mockResponse)

      const result = await aiEngine.generateAppName('productivity', ['task'])

      expect(result).toHaveLength(5)
      expect(result).toContain('task Pro')
      expect(result).toContain('My task')
    })

    it('should return fallback names if OpenAI fails', async () => {
      ;(mockOpenAI.chat.completions.create as jest.Mock).mockRejectedValue(new Error('API Error'))

      const result = await aiEngine.generateAppName('productivity', ['task', 'manager'])

      expect(result).toHaveLength(5)
      expect(result).toContain('task Pro')
      expect(result).toContain('My task')
      expect(result).toContain('task Plus')
    })

    it('should handle different categories', async () => {
      const mockResponse = {
        choices: [
          {
            message: {
              content: 'Game Hub\nFun Zone\nPlay Time\nEntertain Me\nJoy Box'
            }
          }
        ]
      }

      ;(mockOpenAI.chat.completions.create as jest.Mock).mockResolvedValue(mockResponse)

      const result = await aiEngine.generateAppName('entertainment', ['game', 'fun'])

      expect(result).toHaveLength(5)
      expect(result[0]).toBeTruthy()
      expect(mockOpenAI.chat.completions.create).toHaveBeenCalledWith(
        expect.objectContaining({
          messages: expect.arrayContaining([
            expect.objectContaining({
              role: 'user',
              content: expect.stringContaining('entertainment')
            })
          ])
        })
      )
    })
  })

  describe('generateDescription', () => {
    it('should generate app description using OpenAI', async () => {
      const mockDescription = 'Task Master is the ultimate productivity app designed to help you organize your daily tasks efficiently. With intuitive features and a clean interface, you can manage your to-do lists, set reminders, and track your progress seamlessly. Whether you are a busy professional or a student, Task Master adapts to your workflow. Download now and boost your productivity!'

      const mockResponse = {
        choices: [
          {
            message: {
              content: mockDescription
            }
          }
        ]
      }

      ;(mockOpenAI.chat.completions.create as jest.Mock).mockResolvedValue(mockResponse)

      const result = await aiEngine.generateDescription('Task Master', 'productivity')

      expect(result).toBe(mockDescription)
      expect(result.length).toBeGreaterThan(50)
      expect(mockOpenAI.chat.completions.create).toHaveBeenCalledWith(
        expect.objectContaining({
          model: 'gpt-3.5-turbo',
          messages: expect.arrayContaining([
            expect.objectContaining({ role: 'system' }),
            expect.objectContaining({
              role: 'user',
              content: expect.stringContaining('Task Master')
            })
          ]),
          temperature: 0.7
        })
      )
    })

    it('should return fallback description if OpenAI returns short content', async () => {
      const mockResponse = {
        choices: [
          {
            message: {
              content: 'Short'
            }
          }
        ]
      }

      ;(mockOpenAI.chat.completions.create as jest.Mock).mockResolvedValue(mockResponse)

      const result = await aiEngine.generateDescription('My App', 'education')

      expect(result).toContain('My App')
      expect(result).toContain('education')
      expect(result.length).toBeGreaterThan(50)
    })

    it('should return fallback description if OpenAI fails', async () => {
      ;(mockOpenAI.chat.completions.create as jest.Mock).mockRejectedValue(new Error('API Error'))

      const result = await aiEngine.generateDescription('Test App', 'lifestyle')

      expect(result).toContain('Test App')
      expect(result).toContain('lifestyle')
      expect(result.length).toBeGreaterThan(50)
    })

    it('should generate descriptions for different categories', async () => {
      const categories: AppCategory[] = ['productivity', 'entertainment', 'education', 'lifestyle', 'business']

      for (const category of categories) {
        const mockResponse = {
          choices: [
            {
              message: {
                content: `This is a great ${category} app with amazing features that will help users achieve their goals. Download now!`
              }
            }
          ]
        }

        ;(mockOpenAI.chat.completions.create as jest.Mock).mockResolvedValue(mockResponse)

        const result = await aiEngine.generateDescription('Test App', category)

        expect(result).toContain(category)
        expect(result.length).toBeGreaterThan(50)
      }
    })
  })

  describe('generateKeywords', () => {
    it('should generate keywords using OpenAI', async () => {
      const mockResponse = {
        choices: [
          {
            message: {
              content: 'productivity\ntask manager\nto-do list\nplanner\norganizer\ntime management\ngoal tracker\nreminders\nwork efficiency\ndaily tasks'
            }
          }
        ]
      }

      ;(mockOpenAI.chat.completions.create as jest.Mock).mockResolvedValue(mockResponse)

      const result = await aiEngine.generateKeywords('Task Master', 'productivity')

      expect(result).toHaveLength(10)
      expect(result).toContain('productivity')
      expect(result).toContain('task manager')
      expect(result.every(keyword => keyword === keyword.toLowerCase())).toBe(true)
      expect(mockOpenAI.chat.completions.create).toHaveBeenCalledWith(
        expect.objectContaining({
          model: 'gpt-3.5-turbo',
          messages: expect.arrayContaining([
            expect.objectContaining({ role: 'system' }),
            expect.objectContaining({
              role: 'user',
              content: expect.stringContaining('Task Master')
            })
          ]),
          temperature: 0.6
        })
      )
    })

    it('should filter out keywords that are too long', async () => {
      const mockResponse = {
        choices: [
          {
            message: {
              content: 'productivity\nthis-is-a-very-long-keyword-that-should-be-filtered-out\ntask\nplanner\norganizer\ntime\ngoal\nreminders\nwork\ndaily'
            }
          }
        ]
      }

      ;(mockOpenAI.chat.completions.create as jest.Mock).mockResolvedValue(mockResponse)

      const result = await aiEngine.generateKeywords('Task Master', 'productivity')

      expect(result.every(keyword => keyword.length < 30)).toBe(true)
    })

    it('should return fallback keywords if OpenAI returns insufficient keywords', async () => {
      const mockResponse = {
        choices: [
          {
            message: {
              content: 'productivity\ntask\napp'
            }
          }
        ]
      }

      ;(mockOpenAI.chat.completions.create as jest.Mock).mockResolvedValue(mockResponse)

      const result = await aiEngine.generateKeywords('My App', 'education')

      expect(result).toHaveLength(10)
      expect(result).toContain('education')
      expect(result).toContain('mobile app')
    })

    it('should return fallback keywords if OpenAI fails', async () => {
      ;(mockOpenAI.chat.completions.create as jest.Mock).mockRejectedValue(new Error('API Error'))

      const result = await aiEngine.generateKeywords('Test App', 'business')

      expect(result).toHaveLength(10)
      expect(result).toContain('business')
      expect(result).toContain('mobile app')
      expect(result).toContain('android')
    })

    it('should normalize keywords to lowercase', async () => {
      const mockResponse = {
        choices: [
          {
            message: {
              content: 'PRODUCTIVITY\nTask Manager\nTO-DO LIST\nPlanner\nORGANIZER\nTime Management\nGoal Tracker\nReminders\nWork Efficiency\nDaily Tasks'
            }
          }
        ]
      }

      ;(mockOpenAI.chat.completions.create as jest.Mock).mockResolvedValue(mockResponse)

      const result = await aiEngine.generateKeywords('Task Master', 'productivity')

      expect(result.every(keyword => keyword === keyword.toLowerCase())).toBe(true)
    })
  })

  describe('Integration with AppGeneratorService', () => {
    it('should generate complete AI content for app creation', async () => {
      const mockNamesResponse = {
        choices: [{ message: { content: 'App One\nApp Two\nApp Three\nApp Four\nApp Five' } }]
      }
      const mockDescriptionResponse = {
        choices: [{ message: { content: 'This is a comprehensive app description that meets all requirements for the Google Play Store.' } }]
      }
      const mockKeywordsResponse = {
        choices: [{ message: { content: 'keyword1\nkeyword2\nkeyword3\nkeyword4\nkeyword5\nkeyword6\nkeyword7\nkeyword8\nkeyword9\nkeyword10' } }]
      }

      ;(mockOpenAI.chat.completions.create as jest.Mock)
        .mockResolvedValueOnce(mockNamesResponse)
        .mockResolvedValueOnce(mockDescriptionResponse)
        .mockResolvedValueOnce(mockKeywordsResponse)

      const [names, description, keywords] = await Promise.all([
        aiEngine.generateAppName('productivity', ['task']),
        aiEngine.generateDescription('Task App', 'productivity'),
        aiEngine.generateKeywords('Task App', 'productivity')
      ])

      expect(names).toHaveLength(5)
      expect(description.length).toBeGreaterThan(50)
      expect(keywords).toHaveLength(10)
    })
  })
})
