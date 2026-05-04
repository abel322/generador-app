import { BuildPipelineService } from '@/services/build-pipeline'
import { prisma } from '@/lib/prisma'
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

/**
 * Test Suite for APK Storage
 * Validates Requirements 7.3 and 7.4
 * 
 * Requirement 7.3: THE Build_Pipeline SHALL store compiled APK files in secure storage
 * Requirement 7.4: WHEN build completes successfully, THE Build_Pipeline SHALL update app status to "Ready"
 */
describe('APK Storage - Requirements 7.3 and 7.4', () => {
  let service: BuildPipelineService
  const mockAppId = 'test-app-id-123'
  const mockBuildId = 'test-build-id-456'
  const mockUserId = 'test-user-id-789'

  const mockAppConfig = {
    name: 'Test Storage App',
    colors: {
      primary: '#FF5733',
      secondary: '#33FF57',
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

  const mockApp = {
    id: mockAppId,
    userId: mockUserId,
    name: 'Test Storage App',
    packageName: 'com.test.storage.app',
    category: 'productivity',
    status: 'building',
    config: mockAppConfig,
    user: {
      id: mockUserId,
      email: 'test@example.com',
    },
  }

  beforeEach(() => {
    service = new BuildPipelineService()
    jest.clearAllMocks()
  })

  describe('Requirement 7.3: Store compiled APK files in secure storage', () => {
    it('should store APK in generatedApps/{appId}/apk/ directory', async () => {
      const expectedStorageDir = path.join(
        process.cwd(),
        'generatedApps',
        mockAppId,
        'apk'
      )
      const expectedApkPath = path.join(expectedStorageDir, `${mockAppId}.apk`)

      // Mock successful build
      ;(fs.mkdir as jest.Mock).mockResolvedValue(undefined)
      ;(fs.readdir as jest.Mock).mockResolvedValue([])
      ;(fs.copyFile as jest.Mock).mockResolvedValue(undefined)
      ;(fs.writeFile as jest.Mock).mockResolvedValue(undefined)
      ;(fs.readFile as jest.Mock).mockResolvedValue(
        JSON.stringify({ name: 'Test App' })
      )

      const result = await service.buildAPK(
        mockAppConfig,
        mockAppId,
        'com.test.storage.app'
      )

      // Verify storage directory was created
      expect(fs.mkdir).toHaveBeenCalledWith(expectedStorageDir, {
        recursive: true,
      })

      // Verify APK was copied to storage location
      expect(fs.copyFile).toHaveBeenCalledWith(
        expect.stringContaining('app-release.apk'),
        expectedApkPath
      )

      // Verify result contains download URL
      expect(result.success).toBe(true)
      expect(result.apkUrl).toBe(`/api/builds/${mockAppId}/download`)
    })

    it('should create storage directory recursively if it does not exist', async () => {
      const expectedStorageDir = path.join(
        process.cwd(),
        'generatedApps',
        mockAppId,
        'apk'
      )

      ;(fs.mkdir as jest.Mock).mockResolvedValue(undefined)
      ;(fs.readdir as jest.Mock).mockResolvedValue([])
      ;(fs.copyFile as jest.Mock).mockResolvedValue(undefined)
      ;(fs.writeFile as jest.Mock).mockResolvedValue(undefined)
      ;(fs.readFile as jest.Mock).mockResolvedValue(
        JSON.stringify({ name: 'Test App' })
      )

      await service.buildAPK(mockAppConfig, mockAppId, 'com.test.storage.app')

      // Verify mkdir was called with recursive option
      expect(fs.mkdir).toHaveBeenCalledWith(expectedStorageDir, {
        recursive: true,
      })
    })

    it('should return download URL in format /api/builds/{appId}/download', async () => {
      ;(fs.mkdir as jest.Mock).mockResolvedValue(undefined)
      ;(fs.readdir as jest.Mock).mockResolvedValue([])
      ;(fs.copyFile as jest.Mock).mockResolvedValue(undefined)
      ;(fs.writeFile as jest.Mock).mockResolvedValue(undefined)
      ;(fs.readFile as jest.Mock).mockResolvedValue(
        JSON.stringify({ name: 'Test App' })
      )

      const result = await service.buildAPK(
        mockAppConfig,
        mockAppId,
        'com.test.storage.app'
      )

      expect(result.apkUrl).toBe(`/api/builds/${mockAppId}/download`)
    })

    it('should handle storage errors gracefully', async () => {
      ;(fs.mkdir as jest.Mock).mockRejectedValue(
        new Error('Storage permission denied')
      )

      const result = await service.buildAPK(
        mockAppConfig,
        mockAppId,
        'com.test.storage.app'
      )

      expect(result.success).toBe(false)
      expect(result.errorMessage).toContain('Storage permission denied')
    })
  })

  describe('Requirement 7.4: Update app status to "Ready" when build completes', () => {
    it('should update app status to "ready" after successful build', async () => {
      const mockBuild = {
        id: mockBuildId,
        appId: mockAppId,
        status: 'queued',
        buildLog: 'Build queued',
        createdAt: new Date(),
      }

      ;(prisma.app.findUnique as jest.Mock).mockResolvedValue(mockApp)
      ;(prisma.build.create as jest.Mock).mockResolvedValue(mockBuild)
      ;(prisma.build.update as jest.Mock).mockResolvedValue({
        ...mockBuild,
        status: 'completed',
      })
      ;(prisma.app.update as jest.Mock).mockResolvedValue({
        ...mockApp,
        status: 'ready',
      })

      // Mock successful build
      ;(fs.mkdir as jest.Mock).mockResolvedValue(undefined)
      ;(fs.readdir as jest.Mock).mockResolvedValue([])
      ;(fs.copyFile as jest.Mock).mockResolvedValue(undefined)
      ;(fs.writeFile as jest.Mock).mockResolvedValue(undefined)
      ;(fs.readFile as jest.Mock).mockResolvedValue(
        JSON.stringify({ name: 'Test App' })
      )

      await service.queueBuild(mockAppId)

      // Wait for async processing
      await new Promise((resolve) => setTimeout(resolve, 100))

      // Verify app status was updated to "ready"
      expect(prisma.app.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: mockAppId },
          data: expect.objectContaining({
            status: 'ready',
          }),
        })
      )
    })

    it('should NOT update app status to "ready" if build fails', async () => {
      const mockBuild = {
        id: mockBuildId,
        appId: mockAppId,
        status: 'queued',
        buildLog: 'Build queued',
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

      // Mock build failure
      ;(fs.mkdir as jest.Mock).mockRejectedValue(new Error('Build failed'))

      await service.queueBuild(mockAppId)

      // Wait for async processing
      await new Promise((resolve) => setTimeout(resolve, 100))

      // Verify app status was updated to "build_failed", NOT "ready"
      expect(prisma.app.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: mockAppId },
          data: expect.objectContaining({
            status: 'build_failed',
          }),
        })
      )

      // Verify it was NOT called with "ready"
      expect(prisma.app.update).not.toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: mockAppId },
          data: expect.objectContaining({
            status: 'ready',
          }),
        })
      )
    })

    it('should store APK URL in build record when build completes', async () => {
      const mockBuild = {
        id: mockBuildId,
        appId: mockAppId,
        status: 'queued',
        buildLog: 'Build queued',
        createdAt: new Date(),
      }

      ;(prisma.app.findUnique as jest.Mock).mockResolvedValue(mockApp)
      ;(prisma.build.create as jest.Mock).mockResolvedValue(mockBuild)
      ;(prisma.build.update as jest.Mock).mockResolvedValue({
        ...mockBuild,
        status: 'completed',
      })
      ;(prisma.app.update as jest.Mock).mockResolvedValue({
        ...mockApp,
        status: 'ready',
      })

      // Mock successful build
      ;(fs.mkdir as jest.Mock).mockResolvedValue(undefined)
      ;(fs.readdir as jest.Mock).mockResolvedValue([])
      ;(fs.copyFile as jest.Mock).mockResolvedValue(undefined)
      ;(fs.writeFile as jest.Mock).mockResolvedValue(undefined)
      ;(fs.readFile as jest.Mock).mockResolvedValue(
        JSON.stringify({ name: 'Test App' })
      )

      await service.queueBuild(mockAppId)

      // Wait for async processing
      await new Promise((resolve) => setTimeout(resolve, 100))

      // Verify build record was updated with APK URL
      expect(prisma.build.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: mockBuildId },
          data: expect.objectContaining({
            status: 'completed',
            apkUrl: `/api/builds/${mockAppId}/download`,
          }),
        })
      )
    })
  })

  describe('Integration: Storage and Status Update', () => {
    it('should complete full workflow: build -> store APK -> update status to ready', async () => {
      const mockBuild = {
        id: mockBuildId,
        appId: mockAppId,
        status: 'queued',
        buildLog: 'Build queued',
        createdAt: new Date(),
      }

      ;(prisma.app.findUnique as jest.Mock).mockResolvedValue(mockApp)
      ;(prisma.build.create as jest.Mock).mockResolvedValue(mockBuild)
      ;(prisma.build.update as jest.Mock).mockResolvedValue({
        ...mockBuild,
        status: 'completed',
      })
      ;(prisma.app.update as jest.Mock).mockResolvedValue({
        ...mockApp,
        status: 'ready',
      })

      // Mock successful build and storage
      ;(fs.mkdir as jest.Mock).mockResolvedValue(undefined)
      ;(fs.readdir as jest.Mock).mockResolvedValue([])
      ;(fs.copyFile as jest.Mock).mockResolvedValue(undefined)
      ;(fs.writeFile as jest.Mock).mockResolvedValue(undefined)
      ;(fs.readFile as jest.Mock).mockResolvedValue(
        JSON.stringify({ name: 'Test App' })
      )

      // Start build
      const buildJob = await service.queueBuild(mockAppId)
      expect(buildJob.status).toBe('queued')

      // Wait for async processing
      await new Promise((resolve) => setTimeout(resolve, 100))

      // Verify complete workflow
      // 1. Storage directory created
      expect(fs.mkdir).toHaveBeenCalledWith(
        expect.stringContaining(path.join('generatedApps', mockAppId, 'apk')),
        { recursive: true }
      )

      // 2. APK copied to storage
      expect(fs.copyFile).toHaveBeenCalled()

      // 3. Build record updated with APK URL
      expect(prisma.build.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            status: 'completed',
            apkUrl: `/api/builds/${mockAppId}/download`,
          }),
        })
      )

      // 4. App status updated to "ready"
      expect(prisma.app.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            status: 'ready',
          }),
        })
      )
    })
  })
})
