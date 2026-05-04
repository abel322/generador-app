// Build Pipeline Service
// Responsible for building APKs

import { prisma } from '@/lib/prisma'
import { emitAppEvent } from '@/lib/events'
import { buildLogger } from '@/lib/logger'
import { alertService } from '@/lib/alert-service'
import { promises as fs } from 'fs'
import path from 'path'
import { exec } from 'child_process'
import { promisify } from 'util'

const execAsync = promisify(exec)

interface BuildJob {
  id: string
  appId: string
  status: 'queued' | 'building' | 'completed' | 'failed'
  createdAt: Date
  completedAt?: Date
  priority: number // Higher priority jobs are processed first
  retryCount: number // Number of retry attempts
}

interface BuildResult {
  success: boolean
  apkUrl?: string
  errorMessage?: string
  buildDuration?: number
}

interface AppConfig {
  name: string
  colors: {
    primary: string
    secondary: string
    background: string
    text: string
  }
  monetization: {
    admob: {
      enabled: boolean
      bannerId?: string
      interstitialId?: string
      appId?: string
    }
  }
}

export class BuildPipelineService {
  private buildQueue: Map<string, BuildJob> = new Map()
  private isProcessing = false
  private maxConcurrentBuilds = 3 // Maximum concurrent builds to prevent resource exhaustion
  private currentBuilds = 0
  private maxRetries = 2 // Maximum retry attempts for failed builds

  /**
   * Queue a build for an app
   * Creates a Build record in the database and adds to queue
   */
  async queueBuild(appId: string, priority: number = 0): Promise<{ id: string; status: string }> {
    // Get app from database
    const app = await prisma.app.findUnique({
      where: { id: appId },
      include: { user: true }
    })

    if (!app) {
      throw new Error(`App not found: ${appId}`)
    }

    // Create build record in database
    const build = await prisma.build.create({
      data: {
        appId,
        status: 'queued',
        buildLog: 'Build queued for processing'
      }
    })

    // Add to in-memory queue with priority
    const buildJob: BuildJob = {
      id: build.id,
      appId,
      status: 'queued',
      createdAt: new Date(),
      priority,
      retryCount: 0
    }
    this.buildQueue.set(build.id, buildJob)

    // Update app status
    await prisma.app.update({
      where: { id: appId },
      data: { 
        status: 'building',
        buildId: build.id
      }
    })

    // Start processing queue if not already processing
    if (!this.isProcessing) {
      this.processQueue().catch(error => {
        buildLogger.error('Error processing build queue', error as Error, {
          operation: 'processQueue'
        })
      })
    }

    return {
      id: build.id,
      status: 'queued'
    }
  }

  /**
   * Process the build queue with concurrency control
   * Processes multiple builds in parallel up to maxConcurrentBuilds
   */
  private async processQueue(): Promise<void> {
    if (this.isProcessing) return
    this.isProcessing = true

    try {
      while (this.buildQueue.size > 0) {
        // Get queued jobs sorted by priority (highest first) and creation time
        const queuedJobs = Array.from(this.buildQueue.entries())
          .filter(([_, job]) => job.status === 'queued')
          .sort((a, b) => {
            // Sort by priority first (descending)
            if (b[1].priority !== a[1].priority) {
              return b[1].priority - a[1].priority
            }
            // Then by creation time (ascending - FIFO)
            return a[1].createdAt.getTime() - b[1].createdAt.getTime()
          })

        if (queuedJobs.length === 0) {
          break
        }

        // Process builds up to concurrency limit
        const buildsToProcess = queuedJobs.slice(0, this.maxConcurrentBuilds - this.currentBuilds)
        
        if (buildsToProcess.length === 0) {
          // Wait for current builds to complete
          await new Promise(resolve => setTimeout(resolve, 5000))
          continue
        }

        // Start builds in parallel
        const buildPromises = buildsToProcess.map(([buildId, job]) => 
          this.executeBuildWithTracking(buildId, job.appId)
        )

        // Wait for at least one build to complete before checking queue again
        await Promise.race(buildPromises)
      }
    } finally {
      this.isProcessing = false
      
      // If there are still queued jobs, restart processing
      const hasQueuedJobs = Array.from(this.buildQueue.values()).some(job => job.status === 'queued')
      if (hasQueuedJobs) {
        setTimeout(() => this.processQueue().catch(err => {
          buildLogger.error('Error restarting queue processing', err as Error)
        }), 1000)
      }
    }
  }

  /**
   * Execute build with concurrency tracking
   */
  private async executeBuildWithTracking(buildId: string, appId: string): Promise<void> {
    this.currentBuilds++
    try {
      await this.executeBuild(buildId, appId)
    } finally {
      this.currentBuilds--
      // Only delete from queue if not being retried (status is not 'queued')
      const job = this.buildQueue.get(buildId)
      if (!job || job.status !== 'queued') {
        this.buildQueue.delete(buildId)
      }
    }
  }

  /**
   * Execute the actual build process
   */
  private async executeBuild(buildId: string, appId: string): Promise<void> {
    const startTime = Date.now()
    let buildLog = ''
    const job = this.buildQueue.get(buildId)

    if (!job) {
      buildLogger.error('Build job not found', undefined, {
        buildId,
        operation: 'executeBuild'
      })
      return
    }

    try {
      // Get app details
      const app = await prisma.app.findUnique({
        where: { id: appId },
        include: { user: true }
      })

      if (!app) {
        throw new Error(`App not found: ${appId}`)
      }

      // Update build status to building
      await prisma.build.update({
        where: { id: buildId },
        data: { 
          status: 'building',
          buildLog: 'Starting build process...'
        }
      })

      // Emit build started event
      emitAppEvent('build:started', appId, app.userId, {
        buildId,
        appName: app.name
      })

      buildLogger.info('Build started', {
        buildId,
        appId,
        userId: app.userId,
        appName: app.name
      })

      buildLog += 'Build started\n'

      // Execute build steps
      const result = await this.buildAPK(app.config as AppConfig, appId, app.packageName)

      if (result.success) {
        // Build succeeded
        const buildDuration = Math.floor((Date.now() - startTime) / 1000)
        
        await prisma.build.update({
          where: { id: buildId },
          data: {
            status: 'completed',
            apkUrl: result.apkUrl,
            buildDuration,
            completedAt: new Date(),
            buildLog: buildLog + '\nBuild completed successfully'
          }
        })

        await prisma.app.update({
          where: { id: appId },
          data: { status: 'ready' }
        })

        buildLogger.info('Build completed successfully', {
          buildId,
          appId,
          userId: app.userId,
          buildDuration
        })

        // Emit build completed event
        emitAppEvent('build:completed', appId, app.userId, {
          buildId,
          apkUrl: result.apkUrl,
          buildDuration
        })
      } else {
        throw new Error(result.errorMessage || 'Build failed')
      }
    } catch (error) {
      // Build failed
      const errorMessage = error instanceof Error ? error.message : 'Unknown error'
      buildLog += `\nBuild failed: ${errorMessage}`

      buildLogger.error('Build failed', error as Error, {
        buildId,
        appId,
        operation: 'executeBuild'
      })

      const job = this.buildQueue.get(buildId)
      
      // Check if we should retry
      if (job && job.retryCount < this.maxRetries) {
        job.retryCount++
        job.status = 'queued'
        
        buildLogger.info('Retrying build', {
          buildId,
          appId,
          retryCount: job.retryCount,
          maxRetries: this.maxRetries
        })
        
        await prisma.build.update({
          where: { id: buildId },
          data: {
            buildLog: buildLog + `\nRetrying build (attempt ${job.retryCount + 1}/${this.maxRetries + 1})...`
          }
        })
        
        // Re-queue the build with lower priority
        this.buildQueue.set(buildId, { ...job, priority: job.priority - 1 })
        return
      }

      // Max retries reached or no job found - mark as failed
      buildLogger.error('Build failed after max retries', error as Error, {
        buildId,
        appId,
        retryCount: job?.retryCount || 0
      })

      // Send alert for build failure
      await alertService.alertBuildPipelineFailure(buildId, appId, error as Error)

      // Update build status to failed
      await prisma.build.update({
        where: { id: buildId },
        data: {
          status: 'failed',
          errorMessage,
          buildLog,
          completedAt: new Date()
        }
      })

      // Get app details for event emission
      const app = await prisma.app.findUnique({
        where: { id: appId },
        include: { user: true }
      })

      if (app) {
        // Update app status to build_failed
        await prisma.app.update({
          where: { id: appId },
          data: { status: 'build_failed' }
        })

        // Emit build failed event
        emitAppEvent('build:failed', appId, app.userId, {
          buildId,
          errorMessage
        })
      }
    }
  }

  /**
   * Build APK from app configuration
   * Copies template, replaces placeholders, runs build
   */
  async buildAPK(appConfig: AppConfig, appId: string, packageName: string): Promise<BuildResult> {
    const startTime = Date.now()

    try {
      const baseAppPath = path.join(process.cwd(), 'baseApp')
      const generatedAppPath = path.join(process.cwd(), 'generatedApps', appId)

      // 1. Copy template to generatedApps directory
      await this.copyDirectory(baseAppPath, generatedAppPath)

      // 2. Replace placeholders in config/app.json
      await this.updateAppConfig(generatedAppPath, appConfig)

      // 3. Update package.json
      await this.updatePackageJson(generatedAppPath, appConfig.name, packageName)

      // 4. Update app.json
      await this.updateAppJson(generatedAppPath, appConfig.name)

      // 5. Update Android files
      await this.updateAndroidFiles(generatedAppPath, packageName, appConfig)

      // 6. Install dependencies
      await this.installDependencies(generatedAppPath)

      // 7. Build Android APK
      const apkPath = await this.buildAndroidAPK(generatedAppPath)

      // 8. Copy APK to storage location
      const apkUrl = await this.storeAPK(apkPath, appId)

      const buildDuration = Math.floor((Date.now() - startTime) / 1000)

      return {
        success: true,
        apkUrl,
        buildDuration
      }
    } catch (error) {
      return {
        success: false,
        errorMessage: error instanceof Error ? error.message : 'Unknown build error'
      }
    }
  }

  /**
   * Copy directory recursively
   */
  private async copyDirectory(src: string, dest: string): Promise<void> {
    await fs.mkdir(dest, { recursive: true })
    const entries = await fs.readdir(src, { withFileTypes: true })

    for (const entry of entries) {
      const srcPath = path.join(src, entry.name)
      const destPath = path.join(dest, entry.name)

      if (entry.isDirectory()) {
        // Skip node_modules and build directories
        if (entry.name === 'node_modules' || entry.name === 'build' || entry.name === '.gradle') {
          continue
        }
        await this.copyDirectory(srcPath, destPath)
      } else {
        await fs.copyFile(srcPath, destPath)
      }
    }
  }

  /**
   * Update config/app.json with actual values
   */
  private async updateAppConfig(appPath: string, config: AppConfig): Promise<void> {
    const configPath = path.join(appPath, 'config', 'app.json')
    
    const appConfigData = {
      name: config.name,
      displayName: config.name,
      colors: config.colors,
      admob: {
        enabled: config.monetization.admob.enabled,
        bannerId: config.monetization.admob.bannerId || 'ca-app-pub-3940256099942544/6300978111', // Test ID
        interstitialId: config.monetization.admob.interstitialId || 'ca-app-pub-3940256099942544/1033173712' // Test ID
      }
    }

    await fs.writeFile(configPath, JSON.stringify(appConfigData, null, 2))
  }

  /**
   * Update package.json with app name
   */
  private async updatePackageJson(appPath: string, appName: string, packageName: string): Promise<void> {
    const packageJsonPath = path.join(appPath, 'package.json')
    const packageJson = JSON.parse(await fs.readFile(packageJsonPath, 'utf-8'))
    
    packageJson.name = packageName.replace(/\./g, '-')
    
    await fs.writeFile(packageJsonPath, JSON.stringify(packageJson, null, 2))
  }

  /**
   * Update app.json with app name
   */
  private async updateAppJson(appPath: string, appName: string): Promise<void> {
    const appJsonPath = path.join(appPath, 'app.json')
    
    const appJsonData = {
      name: appName,
      displayName: appName
    }
    
    await fs.writeFile(appJsonPath, JSON.stringify(appJsonData, null, 2))
  }

  /**
   * Update Android configuration files
   */
  private async updateAndroidFiles(appPath: string, packageName: string, config: AppConfig): Promise<void> {
    // Update AndroidManifest.xml
    const manifestPath = path.join(appPath, 'android', 'app', 'src', 'main', 'AndroidManifest.xml')
    let manifest = await fs.readFile(manifestPath, 'utf-8')
    
    manifest = manifest.replace(/package="[^"]*"/, `package="${packageName}"`)
    manifest = manifest.replace(/APP_NAME/g, config.name)
    
    // Add AdMob App ID if provided
    if (config.monetization.admob.appId) {
      manifest = manifest.replace(/ADMOB_APP_ID/g, config.monetization.admob.appId)
    } else {
      // Use test AdMob App ID
      manifest = manifest.replace(/ADMOB_APP_ID/g, 'ca-app-pub-3940256099942544~3347511713')
    }
    
    await fs.writeFile(manifestPath, manifest)

    // Update build.gradle
    const buildGradlePath = path.join(appPath, 'android', 'app', 'build.gradle')
    let buildGradle = await fs.readFile(buildGradlePath, 'utf-8')
    
    buildGradle = buildGradle.replace(/applicationId\s+"[^"]*"/, `applicationId "${packageName}"`)
    buildGradle = buildGradle.replace(/APP_PACKAGE_NAME/g, packageName)
    
    await fs.writeFile(buildGradlePath, buildGradle)
  }

  /**
   * Install npm dependencies
   */
  private async installDependencies(appPath: string): Promise<void> {
    await execAsync('npm install', { cwd: appPath })
  }

  /**
   * Build Android APK using gradlew
   */
  private async buildAndroidAPK(appPath: string): Promise<string> {
    const androidPath = path.join(appPath, 'android')
    
    // Make gradlew executable on Unix systems
    if (process.platform !== 'win32') {
      await execAsync('chmod +x gradlew', { cwd: androidPath })
    }
    
    // Run gradle build
    const gradleCommand = process.platform === 'win32' ? 'gradlew.bat' : './gradlew'
    await execAsync(`${gradleCommand} assembleRelease`, { cwd: androidPath })
    
    // Return path to generated APK
    return path.join(androidPath, 'app', 'build', 'outputs', 'apk', 'release', 'app-release.apk')
  }

  /**
   * Store APK in storage location
   */
  private async storeAPK(apkPath: string, appId: string): Promise<string> {
    const storageDir = path.join(process.cwd(), 'generatedApps', appId, 'apk')
    await fs.mkdir(storageDir, { recursive: true })
    
    const storedApkPath = path.join(storageDir, `${appId}.apk`)
    await fs.copyFile(apkPath, storedApkPath)
    
    // Return relative URL for download
    return `/api/builds/${appId}/download`
  }

  /**
   * Get build status
   */
  async getBuildStatus(buildId: string): Promise<string> {
    const build = await prisma.build.findUnique({
      where: { id: buildId }
    })

    if (!build) {
      throw new Error(`Build not found: ${buildId}`)
    }

    return build.status
  }

  /**
   * Download APK for an app
   */
  async downloadAPK(appId: string): Promise<string> {
    const app = await prisma.app.findUnique({
      where: { id: appId },
      include: { builds: { orderBy: { createdAt: 'desc' }, take: 1 } }
    })

    if (!app) {
      throw new Error(`App not found: ${appId}`)
    }

    const latestBuild = app.builds[0]
    if (!latestBuild || !latestBuild.apkUrl) {
      throw new Error('No APK available for this app')
    }

    return latestBuild.apkUrl
  }

  /**
   * Get queue position for a build
   */
  private getQueuePosition(buildId: string): number {
    const queuedJobs = Array.from(this.buildQueue.entries())
      .filter(([_, job]) => job.status === 'queued')
      .sort((a, b) => {
        if (b[1].priority !== a[1].priority) {
          return b[1].priority - a[1].priority
        }
        return a[1].createdAt.getTime() - b[1].createdAt.getTime()
      })

    const position = queuedJobs.findIndex(([id]) => id === buildId)
    return position >= 0 ? position + 1 : 0
  }

  /**
   * Get queue statistics
   */
  getQueueStats(): {
    totalJobs: number
    queuedJobs: number
    buildingJobs: number
    completedJobs: number
    failedJobs: number
  } {
    const jobs = Array.from(this.buildQueue.values())
    
    return {
      totalJobs: jobs.length,
      queuedJobs: jobs.filter(j => j.status === 'queued').length,
      buildingJobs: this.currentBuilds,
      completedJobs: jobs.filter(j => j.status === 'completed').length,
      failedJobs: jobs.filter(j => j.status === 'failed').length
    }
  }

  /**
   * Cancel a queued build
   */
  async cancelBuild(buildId: string): Promise<boolean> {
    const job = this.buildQueue.get(buildId)
    
    if (!job || job.status !== 'queued') {
      return false
    }

    // Remove from queue
    this.buildQueue.delete(buildId)

    // Update database
    await prisma.build.update({
      where: { id: buildId },
      data: {
        status: 'failed',
        errorMessage: 'Build cancelled by user',
        completedAt: new Date()
      }
    })

    return true
  }
}
