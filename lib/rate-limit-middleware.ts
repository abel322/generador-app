// Rate Limiting Middleware for API Routes
// Provides helper functions to apply rate limiting to Next.js API routes

import { NextRequest, NextResponse } from 'next/server'
import { RateLimiter } from './rate-limiter'

/**
 * Get identifier for rate limiting (IP address or user ID)
 */
export function getRateLimitIdentifier(request: NextRequest, userId?: string): string {
  // Prefer user ID if available for authenticated requests
  if (userId) {
    return `user:${userId}`
  }

  // Fall back to IP address
  const forwarded = request.headers.get('x-forwarded-for')
  const ip = forwarded ? forwarded.split(',')[0].trim() : request.headers.get('x-real-ip') || 'unknown'
  
  return `ip:${ip}`
}

/**
 * Apply rate limiting to a request
 * Returns null if allowed, or a NextResponse with 429 status if rate limited
 */
export async function applyRateLimit(
  request: NextRequest,
  rateLimiter: RateLimiter,
  userId?: string
): Promise<NextResponse | null> {
  const identifier = getRateLimitIdentifier(request, userId)
  const result = await rateLimiter.checkLimit(identifier)

  // Add rate limit headers
  const headers = {
    'X-RateLimit-Limit': rateLimiter['config'].maxRequests.toString(),
    'X-RateLimit-Remaining': result.remaining.toString(),
    'X-RateLimit-Reset': new Date(result.resetTime).toISOString(),
  }

  if (!result.allowed) {
    const retryAfter = Math.ceil((result.resetTime - Date.now()) / 1000)
    
    return NextResponse.json(
      {
        error: 'Too many requests',
        message: 'Rate limit exceeded. Please try again later.',
        retryAfter
      },
      {
        status: 429,
        headers: {
          ...headers,
          'Retry-After': retryAfter.toString()
        }
      }
    )
  }

  // Request allowed - return null and let the route handler continue
  return null
}

/**
 * Wrapper function to easily add rate limiting to API route handlers
 */
export function withRateLimit(
  rateLimiter: RateLimiter,
  handler: (request: NextRequest, userId?: string) => Promise<NextResponse>
) {
  return async (request: NextRequest, userId?: string): Promise<NextResponse> => {
    const rateLimitResponse = await applyRateLimit(request, rateLimiter, userId)
    
    if (rateLimitResponse) {
      return rateLimitResponse
    }

    return handler(request, userId)
  }
}
