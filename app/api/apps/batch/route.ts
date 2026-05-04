// API Route for Batch App Generation
// POST /api/apps/batch - Generate multiple apps with varied configurations

import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/auth/config'
import { BatchGenerator } from '@/services/batch-generator'
import { AppCategory } from '@/lib/types'
import { batchGenerationRateLimiter } from '@/lib/rate-limiter'
import { applyRateLimit } from '@/lib/rate-limit-middleware'

export async function POST(request: NextRequest) {
  try {
    // Authenticate user
    const session = await getServerSession(authOptions)
    
    if (!session || !session.user?.email) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      )
    }

    // Parse request body
    const body = await request.json()
    const { category, count } = body

    // Validate count
    const appCount = count ? parseInt(count) : 20
    if (appCount < 1 || appCount > 100) {
      return NextResponse.json(
        { error: 'Count must be between 1 and 100' },
        { status: 400 }
      )
    }

    // Validate category if provided
    const validCategories: AppCategory[] = ['productivity', 'entertainment', 'education', 'lifestyle', 'business']
    if (category && !validCategories.includes(category)) {
      return NextResponse.json(
        { error: 'Invalid category' },
        { status: 400 }
      )
    }

    // Get user ID from session
    const userId = (session.user as any).id

    // Apply rate limiting (Requirement 12.3)
    const rateLimitResponse = await applyRateLimit(
      request,
      batchGenerationRateLimiter,
      userId
    )
    
    if (rateLimitResponse) {
      return rateLimitResponse
    }

    // Initialize batch generator
    const batchGenerator = new BatchGenerator()

    // Check quota first
    const quota = await batchGenerator.getBatchQuota(userId)
    if (!quota.available) {
      return NextResponse.json(
        { error: quota.reason || 'Batch generation not available' },
        { status: 403 }
      )
    }

    // Limit count to available quota
    const finalCount = Math.min(appCount, quota.maxApps)

    // Generate batch
    const result = await batchGenerator.generateBatch({
      userId,
      baseCategory: category,
      count: finalCount
    })

    if (!result.success && result.appsCreated === 0) {
      return NextResponse.json(
        { 
          error: 'Batch generation failed',
          details: result.errors
        },
        { status: 500 }
      )
    }

    // Return result
    return NextResponse.json({
      success: result.success,
      appsCreated: result.appsCreated,
      requestedCount: finalCount,
      apps: result.apps,
      errors: result.errors.length > 0 ? result.errors : undefined
    })

  } catch (error) {
    console.error('Batch generation error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}

// GET /api/apps/batch - Get batch generation quota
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

    // Initialize batch generator
    const batchGenerator = new BatchGenerator()

    // Get quota
    const quota = await batchGenerator.getBatchQuota(userId)

    return NextResponse.json(quota)

  } catch (error) {
    console.error('Error getting batch quota:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}
