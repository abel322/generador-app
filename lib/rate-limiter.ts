// Rate Limiter Service
// Implements rate limiting to prevent API abuse (Requirement 12.3)

interface RateLimitConfig {
  windowMs: number // Time window in milliseconds
  maxRequests: number // Maximum requests per window
}

interface RateLimitEntry {
  count: number
  resetTime: number
}

export class RateLimiter {
  private store: Map<string, RateLimitEntry> = new Map()
  private config: RateLimitConfig

  constructor(config: RateLimitConfig) {
    this.config = config
    
    // Clean up expired entries every minute
    setInterval(() => this.cleanup(), 60000)
  }

  /**
   * Check if a request should be rate limited
   * Returns true if request is allowed, false if rate limited
   */
  async checkLimit(identifier: string): Promise<{ allowed: boolean; remaining: number; resetTime: number }> {
    const now = Date.now()
    const entry = this.store.get(identifier)

    // No entry or expired entry - allow request
    if (!entry || now >= entry.resetTime) {
      const resetTime = now + this.config.windowMs
      this.store.set(identifier, {
        count: 1,
        resetTime
      })
      
      return {
        allowed: true,
        remaining: this.config.maxRequests - 1,
        resetTime
      }
    }

    // Entry exists and not expired
    if (entry.count >= this.config.maxRequests) {
      // Rate limit exceeded
      return {
        allowed: false,
        remaining: 0,
        resetTime: entry.resetTime
      }
    }

    // Increment count and allow request
    entry.count++
    this.store.set(identifier, entry)

    return {
      allowed: true,
      remaining: this.config.maxRequests - entry.count,
      resetTime: entry.resetTime
    }
  }

  /**
   * Clean up expired entries from store
   */
  private cleanup(): void {
    const now = Date.now()
    for (const [key, entry] of this.store.entries()) {
      if (now >= entry.resetTime) {
        this.store.delete(key)
      }
    }
  }

  /**
   * Reset rate limit for a specific identifier
   */
  reset(identifier: string): void {
    this.store.delete(identifier)
  }

  /**
   * Get current rate limit status for an identifier
   */
  getStatus(identifier: string): { count: number; remaining: number; resetTime: number } | null {
    const entry = this.store.get(identifier)
    if (!entry) {
      return null
    }

    return {
      count: entry.count,
      remaining: Math.max(0, this.config.maxRequests - entry.count),
      resetTime: entry.resetTime
    }
  }
}

// Rate limiter instances for different endpoints
export const apiRateLimiter = new RateLimiter({
  windowMs: 60000, // 1 minute
  maxRequests: 60 // 60 requests per minute
})

export const appCreationRateLimiter = new RateLimiter({
  windowMs: 60000, // 1 minute
  maxRequests: 10 // 10 app creations per minute
})

export const batchGenerationRateLimiter = new RateLimiter({
  windowMs: 300000, // 5 minutes
  maxRequests: 2 // 2 batch generations per 5 minutes
})

export const buildRateLimiter = new RateLimiter({
  windowMs: 60000, // 1 minute
  maxRequests: 5 // 5 build requests per minute
})
