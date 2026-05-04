// Unit tests for Rate Limiter
// Tests rate limiting functionality (Requirement 12.3)

import { RateLimiter } from '../rate-limiter'

describe('RateLimiter', () => {
  describe('Basic rate limiting', () => {
    it('should allow requests within limit', async () => {
      const limiter = new RateLimiter({
        windowMs: 60000,
        maxRequests: 5
      })

      const result1 = await limiter.checkLimit('user:123')
      expect(result1.allowed).toBe(true)
      expect(result1.remaining).toBe(4)

      const result2 = await limiter.checkLimit('user:123')
      expect(result2.allowed).toBe(true)
      expect(result2.remaining).toBe(3)
    })

    it('should block requests exceeding limit', async () => {
      const limiter = new RateLimiter({
        windowMs: 60000,
        maxRequests: 3
      })

      // Make 3 requests (should all succeed)
      await limiter.checkLimit('user:456')
      await limiter.checkLimit('user:456')
      await limiter.checkLimit('user:456')

      // 4th request should be blocked
      const result = await limiter.checkLimit('user:456')
      expect(result.allowed).toBe(false)
      expect(result.remaining).toBe(0)
    })

    it('should track different identifiers separately', async () => {
      const limiter = new RateLimiter({
        windowMs: 60000,
        maxRequests: 2
      })

      const result1 = await limiter.checkLimit('user:1')
      const result2 = await limiter.checkLimit('user:2')

      expect(result1.allowed).toBe(true)
      expect(result2.allowed).toBe(true)
      expect(result1.remaining).toBe(1)
      expect(result2.remaining).toBe(1)
    })
  })

  describe('Time window reset', () => {
    it('should reset after time window expires', async () => {
      const limiter = new RateLimiter({
        windowMs: 100, // 100ms window for testing
        maxRequests: 2
      })

      // Use up the limit
      await limiter.checkLimit('user:789')
      await limiter.checkLimit('user:789')
      
      const blocked = await limiter.checkLimit('user:789')
      expect(blocked.allowed).toBe(false)

      // Wait for window to expire
      await new Promise(resolve => setTimeout(resolve, 150))

      // Should be allowed again
      const result = await limiter.checkLimit('user:789')
      expect(result.allowed).toBe(true)
      expect(result.remaining).toBe(1)
    })
  })

  describe('Status and reset', () => {
    it('should return current status', async () => {
      const limiter = new RateLimiter({
        windowMs: 60000,
        maxRequests: 5
      })

      await limiter.checkLimit('user:status')
      await limiter.checkLimit('user:status')

      const status = limiter.getStatus('user:status')
      expect(status).not.toBeNull()
      expect(status?.count).toBe(2)
      expect(status?.remaining).toBe(3)
    })

    it('should reset limit for identifier', async () => {
      const limiter = new RateLimiter({
        windowMs: 60000,
        maxRequests: 2
      })

      await limiter.checkLimit('user:reset')
      await limiter.checkLimit('user:reset')
      
      const blocked = await limiter.checkLimit('user:reset')
      expect(blocked.allowed).toBe(false)

      // Reset the limit
      limiter.reset('user:reset')

      // Should be allowed again
      const result = await limiter.checkLimit('user:reset')
      expect(result.allowed).toBe(true)
    })

    it('should return null status for unknown identifier', () => {
      const limiter = new RateLimiter({
        windowMs: 60000,
        maxRequests: 5
      })

      const status = limiter.getStatus('unknown')
      expect(status).toBeNull()
    })
  })

  describe('Edge cases', () => {
    it('should handle concurrent requests correctly', async () => {
      const limiter = new RateLimiter({
        windowMs: 60000,
        maxRequests: 10
      })

      // Make 10 concurrent requests
      const promises = Array.from({ length: 10 }, () => 
        limiter.checkLimit('user:concurrent')
      )

      const results = await Promise.all(promises)
      
      // All should be allowed
      expect(results.every(r => r.allowed)).toBe(true)

      // Next request should be blocked
      const blocked = await limiter.checkLimit('user:concurrent')
      expect(blocked.allowed).toBe(false)
    })

    it('should handle zero remaining correctly', async () => {
      const limiter = new RateLimiter({
        windowMs: 60000,
        maxRequests: 1
      })

      const result1 = await limiter.checkLimit('user:zero')
      expect(result1.allowed).toBe(true)
      expect(result1.remaining).toBe(0)

      const result2 = await limiter.checkLimit('user:zero')
      expect(result2.allowed).toBe(false)
      expect(result2.remaining).toBe(0)
    })
  })
})
