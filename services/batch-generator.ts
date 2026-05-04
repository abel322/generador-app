// Batch Generator Service
// Responsible for generating multiple apps with varied configurations for Pro/Premium users
// Validates: Requirements 6.1, 6.2, 6.3, 6.5

import { AppConfig, AppCategory } from '@/lib/types'
import { AppGeneratorService } from './app-generator'
import { SubscriptionManager } from './subscription-manager'

interface BatchGenerationConfig {
  baseCategory?: AppCategory
  count?: number
  userId: string
}

interface BatchGenerationResult {
  success: boolean
  appsCreated: number
  errors: string[]
  apps: any[]
}

interface BatchJob {
  id: string
  userId: string
  config: BatchGenerationConfig
  status: 'queued' | 'processing' | 'completed' | 'failed'
  createdAt: Date
  completedAt?: Date
  result?: BatchGenerationResult
}

export class BatchGenerator {
  private appGenerator: AppGeneratorService
  private subscriptionManager: SubscriptionManager
  private batchQueue: Map<string, BatchJob> = new Map()
  private isProcessing = false
  private jobIdCounter = 0

  // Color palettes for variation
  private colorPalettes = [
    { primary: '#FF6B6B', secondary: '#4ECDC4', background: '#F7FFF7', text: '#1A535C' },
    { primary: '#6C5CE7', secondary: '#A29BFE', background: '#DFE6E9', text: '#2D3436' },
    { primary: '#00B894', secondary: '#00CEC9', background: '#FFEAA7', text: '#2D3436' },
    { primary: '#FD79A8', secondary: '#FDCB6E', background: '#F8F9FA', text: '#2C3E50' },
    { primary: '#E17055', secondary: '#FDCB6E', background: '#FAB1A0', text: '#2D3436' },
    { primary: '#0984E3', secondary: '#74B9FF', background: '#DFE6E9', text: '#2D3436' },
    { primary: '#6C5CE7', secondary: '#FD79A8', background: '#F8F9FA', text: '#2D3436' },
    { primary: '#00B894', secondary: '#55EFC4', background: '#FFFFFF', text: '#2D3436' },
    { primary: '#FF7675', secondary: '#FD79A8', background: '#FAB1A0', text: '#2D3436' },
    { primary: '#A29BFE', secondary: '#74B9FF', background: '#DFE6E9', text: '#2D3436' },
  ]

  // App name templates by category
  private nameTemplates = {
    productivity: [
      'TaskMaster', 'ProFlow', 'WorkHub', 'FocusZone', 'TaskPro',
      'QuickTask', 'DoItNow', 'TaskFlow', 'WorkSmart', 'ProTask',
      'TaskGenius', 'WorkWise', 'TaskHero', 'ProActive', 'TaskVault',
      'WorkForce', 'TaskNinja', 'ProPlanner', 'TaskWave', 'WorkPulse'
    ],
    entertainment: [
      'FunZone', 'PlayHub', 'JoyBox', 'FunTime', 'PlayNow',
      'EntertainMe', 'FunWorld', 'PlayZone', 'JoyTime', 'FunHub',
      'PlayMaster', 'JoyZone', 'FunPulse', 'PlayWave', 'JoyHub',
      'FunStream', 'PlayBox', 'JoyFlow', 'FunVibe', 'PlayPulse'
    ],
    education: [
      'LearnHub', 'EduPro', 'StudyZone', 'LearnNow', 'EduMaster',
      'StudyPro', 'LearnWise', 'EduZone', 'StudyHub', 'LearnFlow',
      'EduGenius', 'StudyWave', 'LearnPulse', 'EduHub', 'StudyMaster',
      'LearnBox', 'EduFlow', 'StudyGenius', 'LearnVault', 'EduPulse'
    ],
    lifestyle: [
      'LifeHub', 'StyleZone', 'LifePro', 'StyleHub', 'LifeFlow',
      'StyleMaster', 'LifeWise', 'StylePro', 'LifeZone', 'StyleFlow',
      'LifePulse', 'StyleWave', 'LifeBox', 'StyleGenius', 'LifeVault',
      'StyleHub', 'LifeMaster', 'StyleZone', 'LifeWave', 'StylePulse'
    ],
    business: [
      'BizHub', 'ProBiz', 'BizZone', 'BizMaster', 'ProBusiness',
      'BizFlow', 'BizPro', 'BusinessHub', 'BizWise', 'ProZone',
      'BizGenius', 'BusinessPro', 'BizPulse', 'ProFlow', 'BizVault',
      'BusinessZone', 'BizWave', 'ProMaster', 'BizBox', 'BusinessFlow'
    ]
  }

  // Content types for variation
  private contentTypes: Array<'static' | 'dynamic' | 'ai_generated'> = [
    'static', 'dynamic', 'ai_generated'
  ]

  constructor() {
    this.appGenerator = new AppGeneratorService()
    this.subscriptionManager = new SubscriptionManager()
  }

  /**
   * Queue a batch generation job for sequential processing
   * Validates: Requirement 6.5
   */
  async queueBatchGeneration(config: BatchGenerationConfig): Promise<{ jobId: string; status: string }> {
    // Generate unique job ID
    const jobId = `batch-${Date.now()}-${++this.jobIdCounter}`

    // Create batch job
    const batchJob: BatchJob = {
      id: jobId,
      userId: config.userId,
      config,
      status: 'queued',
      createdAt: new Date()
    }

    // Add to queue
    this.batchQueue.set(jobId, batchJob)

    // Start processing queue if not already processing
    if (!this.isProcessing) {
      this.processQueue().catch(error => {
        console.error('Error processing batch queue:', error)
      })
    }

    return {
      jobId,
      status: 'queued'
    }
  }

  /**
   * Process the batch queue sequentially
   * Ensures only one batch generation runs at a time to prevent system overload
   * Validates: Requirement 6.5
   */
  private async processQueue(): Promise<void> {
    if (this.isProcessing) return
    this.isProcessing = true

    try {
      for (const [jobId, job] of this.batchQueue.entries()) {
        if (job.status === 'queued') {
          // Update job status to processing
          job.status = 'processing'
          this.batchQueue.set(jobId, job)

          // Execute batch generation
          const result = await this.executeBatchGeneration(job.config)

          // Update job with result
          job.status = result.success ? 'completed' : 'failed'
          job.completedAt = new Date()
          job.result = result
          this.batchQueue.set(jobId, job)

          // Keep completed jobs in queue for a short time for status checking
          // Remove after 5 minutes
          setTimeout(() => {
            this.batchQueue.delete(jobId)
          }, 5 * 60 * 1000)
        }
      }
    } finally {
      this.isProcessing = false
    }
  }

  /**
   * Execute the actual batch generation
   * This is the original generateBatch logic
   */
  private async executeBatchGeneration(config: BatchGenerationConfig): Promise<BatchGenerationResult> {
    const { userId, baseCategory, count = 20 } = config
    const errors: string[] = []
    const apps: any[] = []

    try {
      // Check if user has Pro or Premium plan (Requirement 6.1)
      const subscription = await this.subscriptionManager.getUserSubscription(userId)
      
      if (!subscription || subscription.plan === 'free') {
        return {
          success: false,
          appsCreated: 0,
          errors: ['Batch generation is only available for Pro and Premium users'],
          apps: []
        }
      }

      // Generate varied configurations (Requirements 6.2, 6.3)
      const appConfigs = this.generateVariedConfigs(count, baseCategory)

      // Create apps sequentially, respecting subscription limits
      for (let i = 0; i < appConfigs.length; i++) {
        try {
          // Check if user can still create apps (respects plan limits)
          const limitCheck = await this.subscriptionManager.canCreateApp(userId)
          
          if (!limitCheck.allowed) {
            errors.push(`Stopped at app ${i + 1}: ${limitCheck.reason}`)
            break
          }

          // Generate the app
          const app = await this.appGenerator.generateSingleApp(appConfigs[i], userId)
          apps.push(app)

        } catch (error) {
          const errorMessage = error instanceof Error ? error.message : 'Unknown error'
          errors.push(`Error creating app ${i + 1}: ${errorMessage}`)
          // Continue with next app even if one fails
        }
      }

      return {
        success: apps.length > 0,
        appsCreated: apps.length,
        errors,
        apps
      }

    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error'
      return {
        success: false,
        appsCreated: 0,
        errors: [errorMessage],
        apps: []
      }
    }
  }

  /**
   * Generate multiple apps with varied configurations
   * Validates: Requirements 6.1, 6.2, 6.3
   * 
   * @deprecated Use queueBatchGeneration for sequential processing
   */
  async generateBatch(config: BatchGenerationConfig): Promise<BatchGenerationResult> {
    // For backward compatibility, directly execute batch generation
    // In production, this should use queueBatchGeneration
    return this.executeBatchGeneration(config)
  }

  /**
   * Get the status of a batch job
   */
  async getBatchJobStatus(jobId: string): Promise<BatchJob | null> {
    return this.batchQueue.get(jobId) || null
  }

  /**
   * Get all queued and processing jobs for a user
   */
  async getUserBatchJobs(userId: string): Promise<BatchJob[]> {
    const userJobs: BatchJob[] = []
    for (const job of this.batchQueue.values()) {
      if (job.userId === userId) {
        userJobs.push(job)
      }
    }
    return userJobs
  }

  /**
   * Generate varied app configurations
   * Automatically varies names, colors, and content (Requirement 6.3)
   */
  private generateVariedConfigs(count: number, baseCategory?: AppCategory): AppConfig[] {
    const configs: AppConfig[] = []
    const categories: AppCategory[] = baseCategory 
      ? [baseCategory]
      : ['productivity', 'entertainment', 'education', 'lifestyle', 'business']

    for (let i = 0; i < count; i++) {
      // Rotate through categories if no base category specified
      const category = baseCategory || categories[i % categories.length]
      
      // Get varied name from templates
      const nameTemplate = this.nameTemplates[category]
      const name = nameTemplate[i % nameTemplate.length]
      
      // Get varied color palette
      const colors = this.colorPalettes[i % this.colorPalettes.length]
      
      // Get varied content type
      const contentType = this.contentTypes[i % this.contentTypes.length]

      configs.push({
        name,
        category,
        colors,
        contentType,
        monetization: {
          admob: {
            enabled: true,
            bannerId: undefined,
            interstitialId: undefined
          }
        },
        features: {
          pushNotifications: i % 2 === 0, // Vary features
          analytics: true,
          crashReporting: true
        }
      })
    }

    return configs
  }

  /**
   * Get available batch generation quota for user
   */
  async getBatchQuota(userId: string): Promise<{ available: boolean; maxApps: number; reason?: string }> {
    try {
      const subscription = await this.subscriptionManager.getUserSubscription(userId)
      
      if (!subscription || subscription.plan === 'free') {
        return {
          available: false,
          maxApps: 0,
          reason: 'Batch generation requires Pro or Premium plan'
        }
      }

      // Calculate how many apps user can still create
      const remainingApps = subscription.remainingApps
      
      if (typeof remainingApps === 'number' && remainingApps <= 0) {
        return {
          available: false,
          maxApps: 0,
          reason: 'App limit reached. Upgrade your plan to create more apps.'
        }
      }

      const maxApps = remainingApps === 'unlimited' ? 100 : remainingApps

      return {
        available: true,
        maxApps: typeof maxApps === 'number' ? maxApps : 100
      }
    } catch (error) {
      return {
        available: false,
        maxApps: 0,
        reason: 'Error checking batch quota'
      }
    }
  }
}
