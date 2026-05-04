// Unit tests for Build Queue Management
// Tests build job queue functionality (Requirement 12.2)

import { BuildPipelineService } from '../build-pipeline'
import { prisma } from '@/lib/prisma'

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

describe('BuildPipelineService - Queue Management', () => {
  let buildService: BuildPipelineService

  beforeEach(() => {
    buildService = new BuildPipelineService()
    jest.clearAllMocks()
  })

  describe('Queue statistics', () => {
    it('should return empty queue stats initially', () => {
      const stats = buildService.getQueueStats()

      expect(stats.totalJobs).toBe(0)
      expect(stats.queuedJobs).toBe(0)
      expect(stats.buildingJobs).toBe(0)
      expect(stats.completedJobs).toBe(0)
      expect(stats.failedJobs).toBe(0)
    })

    it('should track queued jobs', async () => {
      // Mock database responses
      const mockApp = {
        id: 'app-1',
        userId: 'user-1',
        name: 'Test App',
        user: { id: 'user-1', email: 'test@example.com' }
      }

      const mockBuild = {
        id: 'build-1',
        appId: 'app-1',
        status: 'queued',
        buildLog: 'Build queued'
      }

      ;(prisma.app.findUnique as jest.Mock).mockResolvedValue(mockApp)
      ;(prisma.build.create as jest.Mock).mockResolvedValue(mockBuild)
      ;(prisma.app.update as jest.Mock).mockResolvedValue(mockApp)

      // Queue a build
      await buildService.queueBuild('app-1')

      const stats = buildService.getQueueStats()
      expect(stats.queuedJobs).toBeGreaterThan(0)
    })
  })

  describe('Queue position', () => {
    it('should return queue position for build', async () => {
      const mockApp = {
        id: 'app-1',
        userId: 'user-1',
        name: 'Test App',
        user: { id: 'user-1', email: 'test@example.com' }
      }

      const mockBuild = {
        id: 'build-1',
        appId: 'app-1',
        status: 'queued',
        buildLog: 'Build queued'
      }

      ;(prisma.app.findUnique as jest.Mock).mockResolvedValue(mockApp)
      ;(prisma.build.create as jest.Mock).mockResolvedValue(mockBuild)
      ;(prisma.app.update as jest.Mock).mockResolvedValue(mockApp)

      const result = await buildService.queueBuild('app-1')

      expect(result.queuePosition).toBeGreaterThan(0)
    })
  })

  describe('Priority handling', () => {
    it('should accept priority parameter', async () => {
      const mockApp = {
        id: 'app-1',
        userId: 'user-1',
        name: 'Test App',
        user: { id: 'user-1', email: 'test@example.com' }
      }

      const mockBuild = {
        id: 'build-1',
        appId: 'app-1',
        status: 'queued',
        buildLog: 'Build queued'
      }

      ;(prisma.app.findUnique as jest.Mock).mockResolvedValue(mockApp)
      ;(prisma.build.create as jest.Mock).mockResolvedValue(mockBuild)
      ;(prisma.app.update as jest.Mock).mockResolvedValue(mockApp)

      // Queue with high priority
      const result = await buildService.queueBuild('app-1', 10)

      expect(result.id).toBe('build-1')
      expect(result.status).toBe('queued')
    })
  })

  describe('Build cancellation', () => {
    it('should cancel queued build', async () => {
      const mockApp = {
        id: 'app-1',
        userId: 'user-1',
        name: 'Test App',
        user: { id: 'user-1', email: 'test@example.com' }
      }

      const mockBuild = {
        id: 'build-1',
        appId: 'app-1',
        status: 'queued',
        buildLog: 'Build queued'
      }

      ;(prisma.app.findUnique as jest.Mock).mockResolvedValue(mockApp)
      ;(prisma.build.create as jest.Mock).mockResolvedValue(mockBuild)
      ;(prisma.app.update as jest.Mock).mockResolvedValue(mockApp)
      ;(prisma.build.update as jest.Mock).mockResolvedValue({
        ...mockBuild,
        status: 'failed',
        errorMessage: 'Build cancelled by user'
      })

      // Queue a build
      const result = await buildService.queueBuild('app-1')

      // Cancel it
      const cancelled = await buildService.cancelBuild(result.id)

      expect(cancelled).toBe(true)
      expect(prisma.build.update).toHaveBeenCalledWith({
        where: { id: result.id },
        data: expect.objectContaining({
          status: 'failed',
          errorMessage: 'Build cancelled by user'
        })
      })
    })

    it('should return false for non-existent build', async () => {
      const cancelled = await buildService.cancelBuild('non-existent')
      expect(cancelled).toBe(false)
    })
  })

  describe('Error handling', () => {
    it('should throw error for non-existent app', async () => {
      ;(prisma.app.findUnique as jest.Mock).mockResolvedValue(null)

      await expect(buildService.queueBuild('non-existent'))
        .rejects.toThrow('App not found: non-existent')
    })
  })
})
