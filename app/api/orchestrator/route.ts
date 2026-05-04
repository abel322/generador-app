// API endpoint for orchestrated app workflows
// Provides end-to-end app creation, building, and publication flows

import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/auth/config'
import { appOrchestrator } from '@/services/app-orchestrator'
import { AppConfig } from '@/lib/types'
import { logger } from '@/lib/logger'

/**
 * POST /api/orchestrator
 * Create app with complete end-to-end flow
 */
export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)

    if (!session?.user?.email) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      )
    }

    const body = await request.json()
    const { config, autoPublish = false, publishTrack = 'internal' } = body

    if (!config) {
      return NextResponse.json(
        { error: 'App configuration is required' },
        { status: 400 }
      )
    }

    // Get user ID from session
    const userId = session.user.id

    logger.info('Orchestrated app creation requested', {
      service: 'api-orchestrator',
      userId,
      appName: config.name,
      autoPublish
    })

    // Execute complete flow
    const result = await appOrchestrator.createAppCompleteFlow({
      userId,
      config: config as AppConfig,
      autoPublish,
      publishTrack
    })

    if (result.success) {
      return NextResponse.json({
        success: true,
        app: result.app,
        build: result.build,
        publication: result.publication,
        message: 'App created successfully'
      })
    } else {
      return NextResponse.json({
        success: false,
        app: result.app,
        build: result.build,
        publication: result.publication,
        errors: result.errors,
        message: 'App creation completed with errors'
      }, { status: 207 }) // Multi-status
    }

  } catch (error) {
    logger.error('Orchestrated app creation failed', error as Error, {
      service: 'api-orchestrator',
      operation: 'POST'
    })

    return NextResponse.json(
      {
        error: 'Failed to create app',
        message: error instanceof Error ? error.message : 'Unknown error'
      },
      { status: 500 }
    )
  }
}

/**
 * GET /api/orchestrator/health
 * Get system health status
 */
export async function GET(request: NextRequest) {
  try {
    const health = await appOrchestrator.getSystemHealth()

    const statusCode = health.status === 'healthy' ? 200 : health.status === 'degraded' ? 207 : 503

    return NextResponse.json(health, { status: statusCode })

  } catch (error) {
    logger.error('Health check failed', error as Error, {
      service: 'api-orchestrator',
      operation: 'GET'
    })

    return NextResponse.json(
      {
        status: 'unhealthy',
        error: error instanceof Error ? error.message : 'Health check failed'
      },
      { status: 503 }
    )
  }
}
