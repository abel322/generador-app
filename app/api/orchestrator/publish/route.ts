// API endpoint for publishing existing apps
// Handles publication of apps that have already been built

import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/auth/config'
import { appOrchestrator } from '@/services/app-orchestrator'
import { logger } from '@/lib/logger'

/**
 * POST /api/orchestrator/publish
 * Publish an existing app that has been built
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
    const { appId, track = 'internal' } = body

    if (!appId) {
      return NextResponse.json(
        { error: 'App ID is required' },
        { status: 400 }
      )
    }

    // Get user ID from session
    const userId = session.user.id

    logger.info('App publication requested', {
      service: 'api-orchestrator-publish',
      userId,
      appId,
      track
    })

    // Publish app
    const result = await appOrchestrator.publishExistingApp(appId, userId, track)

    if (result.success) {
      return NextResponse.json({
        success: true,
        url: result.url,
        message: 'App published successfully'
      })
    } else {
      return NextResponse.json({
        success: false,
        error: result.error,
        message: 'Publication failed'
      }, { status: 400 })
    }

  } catch (error) {
    logger.error('App publication failed', error as Error, {
      service: 'api-orchestrator-publish',
      operation: 'POST'
    })

    return NextResponse.json(
      {
        error: 'Failed to publish app',
        message: error instanceof Error ? error.message : 'Unknown error'
      },
      { status: 500 }
    )
  }
}
