// App Orchestrator Service
// Main orchestration service that coordinates all system components
// Integrates: AppGenerator, AIContentEngine, BuildPipeline, PublicationService, BatchGenerator, SubscriptionManager
// Validates: All requirements (end-to-end integration)

import { AppGeneratorService } from './app-generator'
import { AIContentEngine } from './ai-content-engine'
import { BuildPipelineService } from './build-pipeline'
import { PublicationService } from './publication-service'
import { BatchGenerator } from './batch-generator'
import { SubscriptionManager } from './subscription-manager'
import { AppConfig, AppCategory } from '@/lib/types'
import { prisma } from '@/lib/prisma'
import { emitAppEvent } from '@/lib/events'
import { logger } from '@/lib/logger'
import { alertService } from '@/lib/alert-service'

interface CreateAppFlowOptions {
  userId: string
  config: AppConfig
  autoPublish?: boolean
  publishTrack?: 'internal' | 'alpha' | 'beta' | 'production'
}

interface CreateAppFlowResult {
  success: boolean
  app?: any
  build?: any
  publication?: any
  errors: string[]
}

interface BatchCreateFlowOptions {
  userId: string
  count?: number
  baseCategory?: AppCategory
  autoPublish?: boolean
  publishTrack?: 'internal' | 'alpha' | 'beta' | 'production'
}

interface BatchCreateFlowResult {
  success: boolean
  appsCreated: number
  appsBuilt: number
  appsPublished: number
  errors: string[]
  apps: any[]
}

/**
 * Main orchestrator service that coordinates all system components
 * Provides end-to-end workflows from app creation to publication
 */
export class AppOrchestrator {
  private appGenerator: AppGeneratorService
  private aiEngine: AIContentEngine
  private buildPipeline: BuildPipelineService
  private publicationService: PublicationService
  private batchGenerator: BatchGenerator
  private subscriptionManager: SubscriptionManager

  constructor() {
    this.appGenerator = new AppGeneratorService()
    this.aiEngine = new AIContentEngine()
    this.buildPipeline = new BuildPipelineService()
    this.publicationService = new PublicationService()
    this.batchGenerator = new BatchGenerator()
    this.subscriptionManager = new SubscriptionManager()

    logger.info('AppOrchestrator initialized', {
      service: 'app-orchestrator',
      operation: 'constructor'
    })
  }

  /**
   * Complete end-to-end flow: Create App → Build → Publish
   * Orchestrates the entire lifecycle with error handling and rollback
   */
  async createAppCompleteFlow(options: CreateAppFlowOptions): Promise<CreateAppFlowResult> {
    const { userId, config, autoPublish = false, publishTrack = 'internal' } = options
    const errors: string[] = []
    let app: any = null
    let build: any = null
    let publication: any = null

    try {
      logger.info('Starting complete app creation flow', {
        service: 'app-orchestrator',
        operation: 'createAppCompleteFlow',
        userId,
        appName: config.name,
        autoPublish
      })

      // Step 1: Check subscription limits
      const limitCheck = await this.subscriptionManager.canCreateApp(userId)
      if (!limitCheck.allowed) {
        throw new Error(limitCheck.reason || 'Cannot create app')
      }

      // Step 2: Generate app with AI content
      try {
        app = await this.appGenerator.generateSingleApp(config, userId)
        logger.info('App created successfully', {
          service: 'app-orchestrator',
          appId: app.id,
          userId
        })
      } catch (error) {
        const errorMsg = error instanceof Error ? error.message : 'App generation failed'
        errors.push(`App generation: ${errorMsg}`)
        throw error
      }

      // Step 3: Queue build
      try {
        const buildResult = await this.buildPipeline.queueBuild(app.id)
        build = buildResult
        
        logger.info('Build queued successfully', {
          service: 'app-orchestrator',
          appId: app.id,
          buildId: build.id,
          userId
        })

        // Wait for build to complete (with timeout)
        const buildCompleted = await this.waitForBuildCompletion(build.id, 600000) // 10 min timeout
        
        if (!buildCompleted.success) {
          errors.push(`Build failed: ${buildCompleted.error}`)
          
          // Don't throw - app is created, just build failed
          logger.warn('Build failed but app was created', {
            service: 'app-orchestrator',
            appId: app.id,
            buildId: build.id,
            error: buildCompleted.error
          })
        }
      } catch (error) {
        const errorMsg = error instanceof Error ? error.message : 'Build queueing failed'
        errors.push(`Build: ${errorMsg}`)
        
        // Don't throw - app is created, just build failed
        logger.warn('Build queueing failed but app was created', {
          service: 'app-orchestrator',
          appId: app.id,
          error: errorMsg
        })
      }

      // Step 4: Auto-publish if requested and build succeeded
      if (autoPublish && build && errors.length === 0) {
        try {
          // Get the built APK path
          const appData = await prisma.app.findUnique({
            where: { id: app.id },
            include: { builds: { orderBy: { createdAt: 'desc' }, take: 1 } }
          })

          const latestBuild = appData?.builds[0]
          
          if (latestBuild && latestBuild.status === 'completed' && latestBuild.apkUrl) {
            // Verify Google Play credentials
            const hasCredentials = await this.publicationService.verifyAuthentication()
            
            if (hasCredentials) {
              const apkPath = this.resolveApkPath(latestBuild.apkUrl, app.id)
              
              publication = await this.publicationService.createAndPublishListing(
                app.id,
                app.name,
                app.category,
                apkPath,
                app.packageName,
                publishTrack,
                userId
              )

              if (publication.success) {
                // Update app status
                await prisma.app.update({
                  where: { id: app.id },
                  data: {
                    status: 'published',
                    publicationStatus: 'published',
                    playStoreUrl: publication.url
                  }
                })

                emitAppEvent('publication:completed', app.id, userId, {
                  playStoreUrl: publication.url
                })

                logger.info('App published successfully', {
                  service: 'app-orchestrator',
                  appId: app.id,
                  playStoreUrl: publication.url
                })
              } else {
                errors.push(`Publication: ${publication.error}`)
              }
            } else {
              errors.push('Publication: Google Play credentials not configured')
            }
          } else {
            errors.push('Publication: Build not completed or APK not available')
          }
        } catch (error) {
          const errorMsg = error instanceof Error ? error.message : 'Publication failed'
          errors.push(`Publication: ${errorMsg}`)
          
          logger.error('Publication failed', error as Error, {
            service: 'app-orchestrator',
            appId: app.id,
            operation: 'createAppCompleteFlow'
          })
        }
      }

      return {
        success: errors.length === 0,
        app,
        build,
        publication,
        errors
      }

    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : 'Unknown error'
      
      logger.error('Complete app creation flow failed', error as Error, {
        service: 'app-orchestrator',
        operation: 'createAppCompleteFlow',
        userId,
        appName: config.name
      })

      // Attempt rollback if app was created but subsequent steps failed
      if (app) {
        await this.rollbackAppCreation(app.id, userId)
      }

      return {
        success: false,
        app,
        build,
        publication,
        errors: errors.length > 0 ? errors : [errorMsg]
      }
    }
  }

  /**
   * Batch creation flow: Generate multiple apps → Build all → Optionally publish
   */
  async createBatchCompleteFlow(options: BatchCreateFlowOptions): Promise<BatchCreateFlowResult> {
    const { userId, count = 20, baseCategory, autoPublish = false, publishTrack = 'internal' } = options
    const errors: string[] = []
    const apps: any[] = []
    let appsBuilt = 0
    let appsPublished = 0

    try {
      logger.info('Starting batch app creation flow', {
        service: 'app-orchestrator',
        operation: 'createBatchCompleteFlow',
        userId,
        count,
        baseCategory,
        autoPublish
      })

      // Step 1: Check subscription access
      const subscription = await this.subscriptionManager.getUserSubscription(userId)
      if (!subscription || subscription.plan === 'free') {
        throw new Error('Batch generation requires Pro or Premium plan')
      }

      // Step 2: Generate batch of apps
      const batchResult = await this.batchGenerator.generateBatch({
        userId,
        count,
        baseCategory
      })

      apps.push(...batchResult.apps)
      errors.push(...batchResult.errors)

      logger.info('Batch apps generated', {
        service: 'app-orchestrator',
        appsCreated: apps.length,
        userId
      })

      // Step 3: Queue builds for all apps
      for (const app of apps) {
        try {
          await this.buildPipeline.queueBuild(app.id, 1) // Lower priority for batch builds
          appsBuilt++
        } catch (error) {
          const errorMsg = error instanceof Error ? error.message : 'Build queueing failed'
          errors.push(`Build for ${app.name}: ${errorMsg}`)
        }
      }

      logger.info('Batch builds queued', {
        service: 'app-orchestrator',
        appsBuilt,
        userId
      })

      // Step 4: Auto-publish if requested (after builds complete)
      if (autoPublish && apps.length > 0) {
        // Note: In production, this would be handled by a background job
        // that monitors build completion and publishes automatically
        logger.info('Auto-publish requested for batch - will publish after builds complete', {
          service: 'app-orchestrator',
          userId,
          appCount: apps.length
        })
      }

      return {
        success: apps.length > 0,
        appsCreated: apps.length,
        appsBuilt,
        appsPublished,
        errors,
        apps
      }

    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : 'Unknown error'
      
      logger.error('Batch creation flow failed', error as Error, {
        service: 'app-orchestrator',
        operation: 'createBatchCompleteFlow',
        userId
      })

      return {
        success: false,
        appsCreated: apps.length,
        appsBuilt,
        appsPublished,
        errors: errors.length > 0 ? errors : [errorMsg],
        apps
      }
    }
  }

  /**
   * Publish an existing app that has been built
   */
  async publishExistingApp(
    appId: string,
    userId: string,
    track: 'internal' | 'alpha' | 'beta' | 'production' = 'internal'
  ): Promise<{ success: boolean; url?: string; error?: string }> {
    try {
      logger.info('Publishing existing app', {
        service: 'app-orchestrator',
        operation: 'publishExistingApp',
        appId,
        userId,
        track
      })

      // Get app with latest build
      const app = await prisma.app.findUnique({
        where: { id: appId },
        include: { builds: { orderBy: { createdAt: 'desc' }, take: 1 } }
      })

      if (!app) {
        throw new Error('App not found')
      }

      if (app.userId !== userId) {
        throw new Error('Unauthorized')
      }

      const latestBuild = app.builds[0]
      if (!latestBuild || latestBuild.status !== 'completed' || !latestBuild.apkUrl) {
        throw new Error('No completed build available for this app')
      }

      // Verify credentials
      await this.publicationService.verifyAuthentication()

      // Resolve APK path
      const apkPath = this.resolveApkPath(latestBuild.apkUrl, appId)

      // Publish
      const result = await this.publicationService.createAndPublishListing(
        appId,
        app.name,
        app.category as AppCategory,
        apkPath,
        app.packageName,
        track,
        userId
      )

      if (result.success) {
        // Update app status
        await prisma.app.update({
          where: { id: appId },
          data: {
            status: 'published',
            publicationStatus: 'published',
            playStoreUrl: result.url
          }
        })

        emitAppEvent('publication:completed', appId, userId, {
          playStoreUrl: result.url
        })

        logger.info('App published successfully', {
          service: 'app-orchestrator',
          appId,
          playStoreUrl: result.url
        })
      }

      return result

    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : 'Publication failed'
      
      logger.error('Failed to publish existing app', error as Error, {
        service: 'app-orchestrator',
        operation: 'publishExistingApp',
        appId,
        userId
      })

      return {
        success: false,
        error: errorMsg
      }
    }
  }

  /**
   * Wait for build to complete with timeout
   */
  private async waitForBuildCompletion(
    buildId: string,
    timeoutMs: number = 600000
  ): Promise<{ success: boolean; error?: string }> {
    const startTime = Date.now()
    const pollInterval = 5000 // Check every 5 seconds

    while (Date.now() - startTime < timeoutMs) {
      try {
        const build = await prisma.build.findUnique({
          where: { id: buildId }
        })

        if (!build) {
          return { success: false, error: 'Build not found' }
        }

        if (build.status === 'completed') {
          return { success: true }
        }

        if (build.status === 'failed') {
          return { success: false, error: build.errorMessage || 'Build failed' }
        }

        // Still building or queued, wait and check again
        await new Promise(resolve => setTimeout(resolve, pollInterval))

      } catch (error) {
        logger.error('Error checking build status', error as Error, {
          service: 'app-orchestrator',
          buildId,
          operation: 'waitForBuildCompletion'
        })
        
        return {
          success: false,
          error: error instanceof Error ? error.message : 'Error checking build status'
        }
      }
    }

    return { success: false, error: 'Build timeout' }
  }

  /**
   * Rollback app creation if subsequent steps fail
   */
  private async rollbackAppCreation(appId: string, userId: string): Promise<void> {
    try {
      logger.warn('Rolling back app creation', {
        service: 'app-orchestrator',
        operation: 'rollbackAppCreation',
        appId,
        userId
      })

      // Delete app and related records
      await prisma.app.delete({
        where: { id: appId }
      })

      logger.info('App rollback completed', {
        service: 'app-orchestrator',
        appId,
        userId
      })

    } catch (error) {
      logger.error('Failed to rollback app creation', error as Error, {
        service: 'app-orchestrator',
        appId,
        userId,
        operation: 'rollbackAppCreation'
      })

      // Alert administrators about rollback failure
      await alertService.sendAlert(
        'high' as any,
        'App Rollback Failed',
        `Failed to rollback app ${appId} for user ${userId}`,
        { appId, userId }
      )
    }
  }

  /**
   * Resolve APK path from URL
   */
  private resolveApkPath(apkUrl: string, appId: string): string {
    // If it's a relative URL, convert to absolute path
    if (apkUrl.startsWith('/api/builds/')) {
      return `${process.cwd()}/generatedApps/${appId}/apk/${appId}.apk`
    }
    return apkUrl
  }

  /**
   * Get system health status
   */
  async getSystemHealth(): Promise<{
    status: 'healthy' | 'degraded' | 'unhealthy'
    services: Record<string, { status: string; message?: string }>
  }> {
    const services: Record<string, { status: string; message?: string }> = {}

    // Check database
    try {
      await prisma.$queryRaw`SELECT 1`
      services.database = { status: 'healthy' }
    } catch (error) {
      services.database = {
        status: 'unhealthy',
        message: error instanceof Error ? error.message : 'Database connection failed'
      }
    }

    // Check build queue
    const queueStats = this.buildPipeline.getQueueStats()
    services.buildPipeline = {
      status: queueStats.failedJobs > 10 ? 'degraded' : 'healthy',
      message: `Queue: ${queueStats.queuedJobs} queued, ${queueStats.buildingJobs} building`
    }

    // Check Google Play authentication
    try {
      await this.publicationService.verifyAuthentication()
      services.googlePlay = { status: 'healthy' }
    } catch (error) {
      services.googlePlay = {
        status: 'degraded',
        message: 'Google Play credentials not configured'
      }
    }

    // Determine overall status
    const hasUnhealthy = Object.values(services).some(s => s.status === 'unhealthy')
    const hasDegraded = Object.values(services).some(s => s.status === 'degraded')
    
    const overallStatus = hasUnhealthy ? 'unhealthy' : hasDegraded ? 'degraded' : 'healthy'

    return {
      status: overallStatus,
      services
    }
  }
}

// Export singleton instance
export const appOrchestrator = new AppOrchestrator()
