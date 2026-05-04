// API Route for Build Queue Management
// GET /api/builds/queue - Get build queue statistics

import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/auth/config'
import { BuildPipelineService } from '@/services/build-pipeline'
import { apiRateLimiter } from '@/lib/rate-limiter'
import { applyRateLimit } from '@/lib/rate-limit-middleware'

const buildService = new BuildPipelineService()

/**
 * GET /api/builds/queue
 * Get build queue statistics (Requirement 12.2)
 */
export async function GET(request: NextRequest) {
  try {
    // Authenticate user
    const session = await getServerSession(authOptions)
    
    if (!session || !session.user?.email) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      )
    }

    // Get user ID from session
    const userId = (session.user as any).id

    // Apply rate limiting
    const rateLimitResponse = await applyRateLimit(
      request,
      apiRateLimiter,
      userId
    )
    
    if (rateLimitResponse) {
      return rateLimitResponse
    }

    // Get queue statistics
    const stats = buildService.getQueueStats()

    return NextResponse.json({
      success: true,
      queue: stats
    })

  } catch (error) {
    console.error('Error getting queue stats:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}
