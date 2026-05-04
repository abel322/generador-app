import { BuildPipelineService } from '@/services/build-pipeline'
import { prisma } from '@/lib/prisma'
import { eventEmitter } from '@/lib/events'
import { promises as fs } from 'fs'
import path from 'path'

// Mock dependencies
jest.mock('@/lib/prisma', () => ({
  prisma: {
    app: {
      findUnique: jest.fn(),
      update: jest.fn(),
    },
    build: {
      create: jest.fn(),
      update: jest.fn(),
      findUnique: jest.fn(),
    },
  },
}))

jest.mock('@/lib/events', () => ({
  eventEmitter: {
    emit: jest.fn(),
  },
  emitAppEvent: jest.fn(),
}))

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

describe('BuildPipelineService', () => {
  let service: BuildPipelineService
  const mockAppId = 'test-app-id'
  const mockBuildId = 'test-build-id'
  const mockUserId = 'test-user-id'

  const mockApp = {
    id: mockAppId,
    userId: mockUserId,
    name: 'Test App',
    packageName: 'com.test.app',
    category: 'productivity',
    status: 'created',
    config: {
      name: 'Test App',
      colors: {
        primary: '#FF0000',
        secondary: '#00FF00',
        background: '#FFFFFF',
        text: '#000000',
      },
      monetization: {
        admob: {
          enabled: true,
          bannerId: 'test-banner-id',
          interstitialId: 'test-interstitial-id',
        },
      },
    },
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

  beforeEach(() => {
    service = new BuildPipelineService()
    jest.clearAllMocks()
  })

  describe('queueBuild', () => {
    it('should create a build record and queue the build', async () => {
      ;(prisma.app.findUnique as jest.Mock).mockResolvedValue(mockApp)
      ;(prisma.build.create as jest.Mock).mockResolvedValue(mockBuild)
      ;(prisma.app.update as jest.Mock).mockResolvedValue({
        ...mockApp,
        status: 'building',
        buildId: mockBuildId,
      })

      const result = await service.queueBuild(mockAppId)

      expect(result).toEqual({
        id: mockBuildId,
        status: 'queued',
      })

      expect(prisma.app.findUnique).toHaveBeenCalledWith({
        where: { id: mockAppId },
        include: { user: true },
      })

      expect(prisma.build.create).toHaveBeenCalledWith({
        data: {
          appId: mockAppId,
          status: 'queued',
          buildLog: 'Build queued for processing',
        },
      })

      expect(prisma.app.update).toHaveBeenCalledWith({
        where: { id: mockAppId },
        data: {
          status: 'building',
          buildId: mockBuildId,
        },
      })
    })

    it('should throw error if app not found', async () => {
      ;(prisma.app.findUnique as jest.Mock).mockResolvedValue(null)

      await expect(service.queueBuild(mockAppId)).rejects.toThrow(
        `App not found: ${mockAppId}`
      )
    })
  })

  describe('getBuildStatus', () => {
    it('should return build status', async () => {
      ;(prisma.build.findUnique as jest.Mock).mockResolvedValue({
        ...mockBuild,
        status: 'completed',
      })

      const status = await service.getBuildStatus(mockBuildId)

      expect(status).toBe('completed')
      expect(prisma.build.findUnique).toHaveBeenCalledWith({
        where: { id: mockBuildId },
      })
    })

    it('should throw error if build not found', async () => {
      ;(prisma.build.findUnique as jest.Mock).mockResolvedValue(null)

      await expect(service.getBuildStatus(mockBuildId)).rejects.toThrow(
        `Build not found: ${mockBuildId}`
      )
    })
  })

  describe('downloadAPK', () => {
    it('should return APK URL for completed build', async () => {
      const mockAppWithBuild = {
        ...mockApp,
        builds: [
          {
            id: mockBuildId,
            status: 'completed',
            apkUrl: '/api/builds/test-app-id/download',
          },
        ],
      }

      ;(prisma.app.findUnique as jest.Mock).mockResolvedValue(mockAppWithBuild)

      const apkUrl = await service.downloadAPK(mockAppId)

      expect(apkUrl).toBe('/api/builds/test-app-id/download')
      expect(prisma.app.findUnique).toHaveBeenCalledWith({
        where: { id: mockAppId },
        include: { builds: { orderBy: { createdAt: 'desc' }, take: 1 } },
      })
    })

    it('should throw error if app not found', async () => {
      ;(prisma.app.findUnique as jest.Mock).mockResolvedValue(null)

      await expect(service.downloadAPK(mockAppId)).rejects.toThrow(
        `App not found: ${mockAppId}`
      )
    })

    it('should throw error if no APK available', async () => {
      const mockAppWithoutBuild = {
        ...mockApp,
        builds: [],
      }

      ;(prisma.app.findUnique as jest.Mock).mockResolvedValue(mockAppWithoutBuild)

      await expect(service.downloadAPK(mockAppId)).rejects.toThrow(
        'No APK available for this app'
      )
    })
  })

  describe('buildAPK', () => {
    const mockAppConfig = {
      name: 'Test App',
      colors: {
        primary: '#FF0000',
        secondary: '#00FF00',
        background: '#FFFFFF',
        text: '#000000',
      },
      monetization: {
        admob: {
          enabled: true,
          bannerId: 'test-banner-id',
          interstitialId: 'test-interstitial-id',
        },
      },
    }

    beforeEach(() => {
      // Mock file system operations
      ;(fs.mkdir as jest.Mock).mockResolvedValue(undefined)
      ;(fs.readdir as jest.Mock).mockResolvedValue([])
      ;(fs.copyFile as jest.Mock).mockResolvedValue(undefined)
      ;(fs.writeFile as jest.Mock).mockResolvedValue(undefined)
      ;(fs.readFile as jest.Mock).mockResolvedValue(
        JSON.stringify({ name: 'APP_NAME' })
      )
    })

    it('should return success false on error', async () => {
      ;(fs.mkdir as jest.Mock).mockRejectedValue(new Error('File system error'))

      const result = await service.buildAPK(
        mockAppConfig,
        mockAppId,
        'com.test.app'
      )

      expect(result.success).toBe(false)
      expect(result.errorMessage).toBe('File system error')
    })
  })

  describe('Build Queue Management', () => {
    it('should process builds sequentially', async () => {
      ;(prisma.app.findUnique as jest.Mock).mockResolvedValue(mockApp)
      ;(prisma.build.create as jest.Mock).mockResolvedValue(mockBuild)
      ;(prisma.app.update as jest.Mock).mockResolvedValue({
        ...mockApp,
        status: 'building',
      })

      // Queue first build
      const result1 = await service.queueBuild(mockAppId)
      expect(result1.status).toBe('queued')

      // Verify build was queued
      expect(prisma.build.create).toHaveBeenCalledTimes(1)
    })
  })

  describe('Event Emission', () => {
    it('should emit build:started event when build starts', async () => {
      const { emitAppEvent } = require('@/lib/events')
      
      ;(prisma.app.findUnique as jest.Mock).mockResolvedValue(mockApp)
      ;(prisma.build.create as jest.Mock).mockResolvedValue(mockBuild)
      ;(prisma.build.update as jest.Mock).mockResolvedValue({
        ...mockBuild,
        status: 'building',
      })
      ;(prisma.app.update as jest.Mock).mockResolvedValue(mockApp)

      await service.queueBuild(mockAppId)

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
  })

  describe('Error Handling', () => {
    it('should update build status to failed on error', async () => {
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

      // Mock buildAPK to fail
      ;(fs.mkdir as jest.Mock).mockRejectedValue(new Error('Build error'))

      await service.queueBuild(mockAppId)

      // Wait for async processing
      await new Promise(resolve => setTimeout(resolve, 100))

      // Verify build status was updated to failed
      expect(prisma.build.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: mockBuildId },
          data: expect.objectContaining({
            status: 'failed',
          }),
        })
      )
    })

    it('should emit build:failed event on error', async () => {
      const { emitAppEvent } = require('@/lib/events')
      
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

      // Mock buildAPK to fail
      ;(fs.mkdir as jest.Mock).mockRejectedValue(new Error('Build error'))

      await service.queueBuild(mockAppId)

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
    })
  })
})
