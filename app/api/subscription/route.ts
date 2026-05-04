import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/auth/config'
import { SubscriptionManager } from '@/services/subscription-manager'
import { apiRateLimiter } from '@/lib/rate-limiter'
import { applyRateLimit } from '@/lib/rate-limit-middleware'

/**
 * GET /api/subscription
 * Get current user's subscription status
 */
export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)

    if (!session?.user?.id) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      )
    }

    // Apply rate limiting (Requirement 12.3)
    const rateLimitResponse = await applyRateLimit(
      request,
      apiRateLimiter,
      session.user.id
    )
    
    if (rateLimitResponse) {
      return rateLimitResponse
    }

    const subscriptionManager = new SubscriptionManager()
    const subscription = await subscriptionManager.getUserSubscription(session.user.id)

    if (!subscription) {
      return NextResponse.json(
        { error: 'Subscription not found' },
        { status: 404 }
      )
    }

    return NextResponse.json(subscription)
  } catch (error) {
    console.error('Error fetching subscription:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}
