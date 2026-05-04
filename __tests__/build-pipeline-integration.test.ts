import { BuildPipelineService } from '@/services/build-pipeline'
import { AppGeneratorService } from '@/services/app-generator'
import { AIContentEngine } from '@/services/ai-content-engine'
import { prisma } from '@/lib/prisma'
import { emitAppEvent } from '@/lib/events'

// Mock dependencies
jest.mock('@/lib/prisma', () => ({
  prisma: {
    app: {
      findUnique: jest.fn(),
      update: jest.fn(),
      create: jest.fn(),
    },
    build: {
      create: jest.fn(),
      update: jest.fn(),
      findUnique: jest.fn(),
    },
  },
}))

jest.mock('@/lib/events', () => ({
  emitAppEvent: jest.fn(),
}))

jest.mock('@/services/ai-content-engine')

jest.mock('fs', () => ({
  promises: {
    mkdir: jest.fn(),
    readdir: jest.fn(),
    copyFile: jest.fn(),
    writeFile: jest.fn(),
    readFile: jest.fn(),
  },
}))

jest.mock('child_process', () => ({
  exec: jest.fn((cmd, options, callback) => {
    callback(null, { stdout: 'success', stderr: '' })
  }),
}))

describe('Build Pipeline Integration', () => {
  const mockUserId = 'test-user-id'
  const mockAppId = 'test-app-id'
  const mockBuildId = 'test-build-id'

  const mockAppConfig = {
    name: 'Test App',
    category: 'productivity' as const,
    colors: {
      primary: '#FF0000',
      secondary: '#00FF00',
      background: '#FFFFFF',
      text: '#000000',
    },
    contentType: 'static' as const,
    monetization: {
      admob: {
        enabled: true,
      },
    },
  }

  beforeEach(() => {
    jest.clearAllMocks()
    
    // Mock AIContentEngine
    const mockAIEngine = {
      generateAppName: jest.fn().mockResolvedValue(['App Pro', 'App Plus', 'My App']),
      generateDescription: jest.fn().mockResolvedValue('A productivity app description'),
      generateKeywords: jest.fn().mockResolvedValue(['productivity', 'task', 'app'])
    };
    
    (AIContentEngine as jest.MockedClass<typeof AIContentEngine>).mockImplementation(() => mockAIEngine as any)
  })

  describe('Complete App Creation and Build Workflow', () => {
    it('should create app and automatically trigger build', async () => {
      // Mock app creation
      const mockApp = {
        id: mockAppId,
        userId: mockUserId,
        name: 'Test App',
        packageName: 'com.test.app',
        category: 'productivity',
        status: 'created',
        config: mockAppConfig,
        aiGeneratedContent: {},
        createdAt: new Date(),
        updatedAt: new Date(),
        user: {
          id: mockUserId,
          email: 'test@example.com',
        },
      }

      ;(prisma.app.create as jest.Mock).mockResolvedValue(mockApp)
      ;(prisma.app.findUnique as jest.Mock).mockResolvedValue(mockApp)
      ;(prisma.app.update as jest.Mock).mockResolvedValue({
        ...mockApp,
        status: 'building',
      })

      // Mock build creation
      const mockBuild = {
        id: mockBuildId,
        appId: mockAppId,
        status: 'queued',
        buildLog: 'Build queued for processing',
        createdAt: new Date(),
      }

      ;(prisma.build.create as jest.Mock).mockResolvedValue(mockBuild)

      // Step 1: Create app
      const appGenerator = new AppGeneratorService()
      const generatedApp = await appGenerator.generateSingleApp(
        mockAppConfig,
        mockUserId
      )

      expect(generatedApp.id).toBe(mockAppId)
      expect(generatedApp.name).toBe('Test App')

      // Verify app:created event was emitted
      expect(emitAppEvent).toHaveBeenCalledWith(
        'app:created',
        mockAppId,
        mockUserId,
        expect.objectContaining({
          name: 'Test App',
          category: 'productivity',
        })
      )

      // Step 2: Trigger build
      const buildService = new BuildPipelineService()
      const buildJob = await buildService.queueBuild(generatedApp.id)

      expect(buildJob.id).toBe(mockBuildId)
      expect(buildJob.status).toBe('queued')

      // Verify build was created in database
      expect(prisma.build.create).toHaveBeenCalledWith({
        data: {
          appId: mockAppId,
          status: 'queued',
          buildLog: 'Build queued for processing',
        },
      })

      // Verify app status was updated to building
      expect(prisma.app.update).toHaveBeenCalledWith({
        where: { id: mockAppId },
        data: {
          status: 'building',
          buildId: mockBuildId,
        },
      })
    })

    it('should handle build completion and emit events', async () => {
      const mockApp = {
        id: mockAppId,
        userId: mockUserId,
        name: 'Test App',
        packageName: 'com.test.app',
        category: 'productivity',
        status: 'building',
        config: mockAppConfig,
        user: {
          id: mockUserId,
          email: 'test@example.com',
        },
      }

      const mockBuild = {
        id: mockBuildId,
        appId: mockAppId,
        status: 'queued',
        buildLog: 'Build queued for processing',
        createdAt: new Date(),
      }

      ;(prisma.app.findUnique as jest.Mock).mockResolvedValue(mockApp)
      ;(prisma.build.create as jest.Mock).mockResolvedValue(mockBuild)
      ;(prisma.build.update as jest.Mock).mockResolvedValue({
        ...mockBuild,
        status: 'building',
      })
      ;(prisma.app.update as jest.Mock).mockResolvedValue(mockApp)

      const buildService = new BuildPipelineService()
      await buildService.queueBuild(mockAppId)

      // Wait for async processing
      await new Promise(resolve => setTimeout(resolve, 100))

      // Verify build:started event was emitted
      expect(emitAppEvent).toHaveBeenCalledWith(
        'build:started',
        mockAppId,
        mockUserId,
        expect.objectContaining({
          buildId: mockBuildId,
          appName: 'Test App',
        })
      )
    })

    it('should handle build failures gracefully', async () => {
      const mockApp = {
        id: mockAppId,
        userId: mockUserId,
        name: 'Test App',
        packageName: 'com.test.app',
        category: 'productivity',
        status: 'building',
        config: mockAppConfig,
        user: {
          id: mockUserId,
          email: 'test@example.com',
        },
      }

      const mockBuild = {
        id: mockBuildId,
        appId: mockAppId,
        status: 'queued',
        buildLog: 'Build queued for processing',
        createdAt: new Date(),
      }

      ;(prisma.app.findUnique as jest.Mock).mockResolvedValue(mockApp)
      ;(prisma.build.create as jest.Mock).mockResolvedValue(mockBuild)
      ;(prisma.build.update as jest.Mock).mockResolvedValue({
        ...mockBuild,
        status: 'failed',
      })
      ;(prisma.app.update as jest.Mock).mockResolvedValue({
        ...mockApp,
        status: 'build_failed',
      })

      // Mock file system error
      const fs = require('fs')
      ;(fs.promises.mkdir as jest.Mock).mockRejectedValue(
        new Error('File system error')
      )

      const buildService = new BuildPipelineService()
      await buildService.queueBuild(mockAppId)

      // Wait for async processing
      await new Promise(resolve => setTimeout(resolve, 100))

      // Verify build:failed event was emitted
      expect(emitAppEvent).toHaveBeenCalledWith(
        'build:failed',
        mockAppId,
        mockUserId,
        expect.objectContaining({
          buildId: mockBuildId,
          errorMessage: expect.any(String),
        })
      )

      // Verify app status was updated to build_failed
      expect(prisma.app.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: mockAppId },
          data: expect.objectContaining({
            status: 'build_failed',
          }),
        })
      )
    })
  })

  describe('Build Status Tracking', () => {
    it('should track build progress through all stages', async () => {
      const mockApp = {
        id: mockAppId,
        userId: mockUserId,
        name: 'Test App',
        packageName: 'com.test.app',
        status: 'created',
        config: mockAppConfig,
        user: {
          id: mockUserId,
          email: 'test@example.com',
        },
      }

      const mockBuild = {
        id: mockBuildId,
        appId: mockAppId,
        status: 'queued',
        buildLog: 'Build queued for processing',
        createdAt: new Date(),
      }

      ;(prisma.app.findUnique as jest.Mock).mockResolvedValue(mockApp)
      ;(prisma.build.create as jest.Mock).mockResolvedValue(mockBuild)
      ;(prisma.build.findUnique as jest.Mock)
        .mockResolvedValueOnce({ ...mockBuild, status: 'queued' })
        .mockResolvedValueOnce({ ...mockBuild, status: 'building' })
        .mockResolvedValueOnce({ ...mockBuild, status: 'completed' })

      const buildService = new BuildPipelineService()

      // Queue build
      const buildJob = await buildService.queueBuild(mockAppId)
      expect(buildJob.status).toBe('queued')

      // Check status - queued
      let status = await buildService.getBuildStatus(mockBuildId)
      expect(status).toBe('queued')

      // Check status - building
      status = await buildService.getBuildStatus(mockBuildId)
      expect(status).toBe('building')

      // Check status - completed
      status = await buildService.getBuildStatus(mockBuildId)
      expect(status).toBe('completed')
    })
  })

  describe('APK Download', () => {
    it('should provide APK download URL after successful build', async () => {
      const mockApp = {
        id: mockAppId,
        userId: mockUserId,
        name: 'Test App',
        packageName: 'com.test.app',
        builds: [
          {
            id: mockBuildId,
            status: 'completed',
            apkUrl: '/api/builds/test-app-id/download',
          },
        ],
      }

      ;(prisma.app.findUnique as jest.Mock).mockResolvedValue(mockApp)

      const buildService = new BuildPipelineService()
      const apkUrl = await buildService.downloadAPK(mockAppId)

      expect(apkUrl).toBe('/api/builds/test-app-id/download')
    })

    it('should throw error if APK not available', async () => {
      const mockApp = {
        id: mockAppId,
        userId: mockUserId,
        name: 'Test App',
        packageName: 'com.test.app',
        builds: [],
      }

      ;(prisma.app.findUnique as jest.Mock).mockResolvedValue(mockApp)

      const buildService = new BuildPipelineService()

      await expect(buildService.downloadAPK(mockAppId)).rejects.toThrow(
        'No APK available for this app'
      )
    })
  })
})
