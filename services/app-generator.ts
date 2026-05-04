// App Generator Service
// Responsible for generating mobile applications

import { AppConfig, GeneratedApp, AIGeneratedContent, AppCategory } from '@/lib/types'
import { prisma } from '@/lib/prisma'
import { emitAppEvent } from '@/lib/events'
import { AIContentEngine } from './ai-content-engine'
import { SubscriptionManager } from './subscription-manager'
import { ConfigurationParser } from './configuration-parser'

interface ValidationResult {
  valid: boolean
  errors?: string[]
}

interface AppTemplate {
  structure: string
  baseFiles: string[]
  category: AppCategory
}

export class AppGeneratorService {
  private aiEngine: AIContentEngine
  private subscriptionManager: SubscriptionManager
  private configParser: ConfigurationParser

  constructor() {
    this.aiEngine = new AIContentEngine()
    this.subscriptionManager = new SubscriptionManager()
    this.configParser = new ConfigurationParser()
  }

  /**
   * Generate a single app from configuration
   * Validates config, creates database record, emits events
   * Validates: Requirements 2.2, 2.5 (subscription limits)
   */
  async generateSingleApp(config: AppConfig, userId: string): Promise<GeneratedApp> {
    // Check subscription limits before creating app
    const limitCheck = await this.subscriptionManager.canCreateApp(userId)
    if (!limitCheck.allowed) {
      throw new Error(limitCheck.reason || 'Cannot create app: subscription limit reached')
    }

    // Validate configuration
    const validation = this.validateAppConfig(config)
    if (!validation.valid) {
      throw new Error(`Invalid app configuration: ${validation.errors?.join(', ')}`)
    }

    // Generate unique package name
    const packageName = this.generatePackageName(config.name)

    // Get template for category
    const template = this.getAppTemplate(config.category)

    // Generate AI content using OpenAI
    const aiContent = await this.generateAIContent(config)

    // Create app in database
    const app = await prisma.app.create({
      data: {
        userId,
        name: config.name,
        packageName,
        category: config.category,
        status: 'created',
        config: config as any,
        aiGeneratedContent: aiContent as any,
      }
    })

    // Emit real-time event
    emitAppEvent('app:created', app.id, userId, {
      name: app.name,
      category: app.category,
      packageName: app.packageName,
    })

    // Return generated app
    return {
      id: app.id,
      userId: app.userId,
      name: app.name,
      packageName: app.packageName,
      category: app.category,
      status: app.status,
      config: config,
      aiGeneratedContent: aiContent,
      createdAt: app.createdAt,
      updatedAt: app.updatedAt,
    }
  }

  /**
   * Generate multiple apps in batch
   * Validates: Requirements 2.2, 6.4 (respects plan limits during batch generation)
   */
  async generateBatchApps(configs: AppConfig[], userId: string): Promise<GeneratedApp[]> {
    const apps: GeneratedApp[] = []
    
    // Check if user has access to batch generation
    const userSubscription = await this.subscriptionManager.getUserSubscription(userId)
    if (!userSubscription || userSubscription.plan === 'free') {
      throw new Error('Batch generation is only available for Pro and Premium users')
    }
    
    for (const config of configs) {
      // Check limit before each app creation
      const limitCheck = await this.subscriptionManager.canCreateApp(userId)
      if (!limitCheck.allowed) {
        console.warn(`Batch generation stopped: ${limitCheck.reason}`)
        break // Stop batch generation when limit is reached
      }
      
      try {
        const app = await this.generateSingleApp(config, userId)
        apps.push(app)
      } catch (error) {
        console.error(`Error generating app in batch: ${error}`)
        // Continue with next app even if one fails
      }
    }
    
    return apps
  }

  /**
   * Validate app configuration
   * Uses ConfigurationParser for comprehensive validation (Requirement 13.1, 13.2)
   */
  validateAppConfig(config: AppConfig): ValidationResult {
    const parseResult = this.configParser.parse(config)
    
    return {
      valid: parseResult.success,
      errors: parseResult.errors
    }
  }

  /**
   * Get app template based on category
   */
  getAppTemplate(category: AppCategory): AppTemplate {
    const templates: Record<AppCategory, AppTemplate> = {
      productivity: {
        structure: 'productivity-template',
        baseFiles: ['App.tsx', 'screens/Home.tsx', 'components/TaskList.tsx'],
        category: 'productivity'
      },
      entertainment: {
        structure: 'entertainment-template',
        baseFiles: ['App.tsx', 'screens/Home.tsx', 'components/MediaPlayer.tsx'],
        category: 'entertainment'
      },
      education: {
        structure: 'education-template',
        baseFiles: ['App.tsx', 'screens/Home.tsx', 'components/LessonView.tsx'],
        category: 'education'
      },
      lifestyle: {
        structure: 'lifestyle-template',
        baseFiles: ['App.tsx', 'screens/Home.tsx', 'components/ContentFeed.tsx'],
        category: 'lifestyle'
      },
      business: {
        structure: 'business-template',
        baseFiles: ['App.tsx', 'screens/Home.tsx', 'components/Dashboard.tsx'],
        category: 'business'
      }
    }

    return templates[category]
  }

  /**
   * Generate unique package name from app name
   */
  private generatePackageName(appName: string): string {
    const sanitized = appName
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '')
      .substring(0, 20)
    
    return `com.appfactory.${sanitized}.${Date.now()}`
  }

  /**
   * Generate AI content using OpenAI
   * Validates: Requirements 5.1, 5.2, 5.3
   */
  private async generateAIContent(config: AppConfig): Promise<AIGeneratedContent> {
    try {
      // Extract keywords from app name and category
      const baseKeywords = [
        config.name.toLowerCase(),
        config.category,
        'mobile',
        'app'
      ]

      // Generate AI content in parallel for better performance
      const [alternativeNames, description, keywords] = await Promise.all([
        this.aiEngine.generateAppName(config.category, baseKeywords),
        this.aiEngine.generateDescription(config.name, config.category),
        this.aiEngine.generateKeywords(config.name, config.category)
      ])

      return {
        alternativeNames,
        description,
        keywords,
        content: {
          generated: true,
          timestamp: new Date().toISOString()
        }
      }
    } catch (error) {
      console.error('Error generating AI content:', error)
      // Fallback to placeholder content if AI generation fails
      return this.generatePlaceholderContent(config)
    }
  }

  /**
   * Generate placeholder AI content
   * Fallback when AI generation fails (Requirement 5.5)
   */
  private generatePlaceholderContent(config: AppConfig): AIGeneratedContent {
    return {
      alternativeNames: [
        `${config.name} Pro`,
        `${config.name} Plus`,
        `My ${config.name}`
      ],
      description: `A ${config.category} app that helps you get things done. ${config.name} provides an intuitive interface and powerful features.`,
      keywords: [
        config.category,
        config.name.toLowerCase(),
        'mobile app',
        'productivity',
        'utility'
      ],
      content: {
        placeholder: true,
        message: 'AI content will be generated in task 10'
      }
    }
  }
}
