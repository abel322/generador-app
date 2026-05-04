// API endpoint for batch app creation with orchestration
// Handles batch generation with building and optional publishing

import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/auth/config'
import { appOrchestrator } from '@/services/app-orchestrator'
import { AppCategory } from '@/lib/types'
import { logger } from '@/lib/logger'

/**
 * POST /api/orchestrator/batch
 * Create multiple apps with complete end-to-end flow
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
    const {
      count = 20,
      baseCategory,
      autoPublish = false,
      publishTrack = 'internal'
    } = body

    // Get user ID from session
    const userId = session.user.id

    logger.info('Orchestrated batch creation requested', {
      service: 'api-orchestrator-batch',
      userId,
      count,
      baseCategory,
      autoPublish
    })

    // Execute batch flow
    const result = await appOrchestrator.createBatchCompleteFlow({
      userId,
      count,
      baseCategory: baseCategory as AppCategory,
      autoPublish,
      publishTrack
    })

    if (result.success) {
      return NextResponse.json({
        success: true,
        appsCreated: result.appsCreated,
        appsBuilt: result.appsBuilt,
        appsPublished: result.appsPublished,
        apps: result.apps,
        errors: result.errors,
        message: `Successfully created ${result.appsCreated} apps`
      })
    } else {
      return NextResponse.json({
        success: false,
        appsCreated: result.appsCreated,
        appsBuilt: result.appsBuilt,
        appsPublished: result.appsPublished,
        apps: result.apps,
        errors: result.errors,
        message: 'Batch creation failed'
      }, { status: 207 }) // Multi-status
    }

  } catch (error) {
    logger.error('Orchestrated batch creation failed', error as Error, {
      service: 'api-orchestrator-batch',
      operation: 'POST'
    })

    return NextResponse.json(
      {
        error: 'Failed to create batch',
        message: error instanceof Error ? error.message : 'Unknown error'
      },
      { status: 500 }
    )
  }
}
