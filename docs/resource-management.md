# Resource Management System

## Overview

This document describes the resource management implementation for App Factory Pro, covering rate limiting and build queue management to ensure system scalability and prevent resource exhaustion.

**Requirements Implemented:**
- **Requirement 12.2**: Build job queue to prevent resource exhaustion
- **Requirement 12.3**: Rate limiting on API endpoints

## Rate Limiting

### Architecture

The rate limiting system uses an in-memory store to track request counts per identifier (user ID or IP address) within configurable time windows.

**Key Components:**
- `lib/rate-limiter.ts` - Core rate limiter implementation
- `lib/rate-limit-middleware.ts` - Middleware helpers for API routes

### Rate Limit Configuration

Different endpoints have different rate limits based on their resource intensity:

| Endpoint Type | Window | Max Requests | Purpose |
|--------------|--------|--------------|---------|
| General API | 1 minute | 60 requests | Standard API operations |
| App Creation | 1 minute | 10 requests | Prevent excessive app generation |
| Batch Generation | 5 minutes | 2 requests | Limit resource-intensive batch operations |
| Build Requests | 1 minute | 5 requests | Control build pipeline load |

### Usage

#### In API Routes

```typescript
import { appCreationRateLimiter } from '@/lib/rate-limiter'
import { applyRateLimit } from '@/lib/rate-limit-middleware'

export async function POST(request: NextRequest) {
  // Apply rate limiting
  const rateLimitResponse = await applyRateLimit(
    request,
    appCreationRateLimiter,
    userId
  )
  
  if (rateLimitResponse) {
    return rateLimitResponse // Returns 429 Too Many Requests
  }
  
  // Continue with normal request handling
}
```

### Response Headers

Rate-limited responses include standard headers:
- `X-RateLimit-Limit` - Maximum requests allowed
- `X-RateLimit-Remaining` - Requests remaining in current window
- `X-RateLimit-Reset` - Timestamp when the limit resets
- `Retry-After` - Seconds until retry is allowed (on 429 responses)

### Protected Endpoints

The following endpoints are protected with rate limiting:

1. **POST /api/apps** - App creation (10 req/min)
2. **POST /api/apps/batch** - Batch generation (2 req/5min)
3. **GET /api/subscription** - Subscription status (60 req/min)
4. **GET /api/builds/queue** - Queue statistics (60 req/min)

## Build Queue Management

### Architecture

The build pipeline uses an enhanced queue system with:
- **Priority-based processing** - Higher priority builds are processed first
- **Concurrency control** - Maximum 3 concurrent builds to prevent resource exhaustion
- **Automatic retry** - Failed builds are retried up to 2 times
- **Queue statistics** - Real-time monitoring of queue status

### Queue Features

#### 1. Priority Queueing

Builds can be queued with different priorities:

```typescript
// High priority build (processed first)
await buildService.queueBuild(appId, 10)

// Normal priority build
await buildService.queueBuild(appId, 0)
```

Builds are processed in order of:
1. Priority (highest first)
2. Creation time (FIFO for same priority)

#### 2. Concurrency Control

The system limits concurrent builds to prevent resource exhaustion:
- Maximum 3 builds running simultaneously
- Additional builds wait in queue
- Automatic processing as builds complete

#### 3. Automatic Retry

Failed builds are automatically retried:
- Maximum 2 retry attempts
- Retried builds have lower priority
- Build logs track retry attempts

#### 4. Queue Statistics

Real-time statistics available via API:

```typescript
GET /api/builds/queue

Response:
{
  "success": true,
  "queue": {
    "totalJobs": 15,
    "queuedJobs": 10,
    "buildingJobs": 3,
    "completedJobs": 2,
    "failedJobs": 0
  }
}
```

#### 5. Build Cancellation

Queued builds can be cancelled:

```typescript
const cancelled = await buildService.cancelBuild(buildId)
```

### Queue Position Tracking

When a build is queued, the response includes the queue position:

```typescript
{
  "id": "build-123",
  "status": "queued",
  "queuePosition": 5  // 5th in queue
}
```

## Monitoring and Observability

### Metrics to Monitor

1. **Rate Limit Hits**
   - Track 429 responses per endpoint
   - Identify users hitting limits frequently
   - Adjust limits based on usage patterns

2. **Queue Depth**
   - Monitor queued jobs count
   - Alert on excessive queue depth
   - Scale build resources if needed

3. **Build Duration**
   - Track average build time
   - Identify slow builds
   - Optimize build process

4. **Concurrent Builds**
   - Monitor current build count
   - Ensure concurrency limit is appropriate
   - Adjust based on system resources

### Health Checks

The system provides health check endpoints:

```typescript
GET /api/builds/queue - Queue statistics
GET /api/subscription - User subscription status
```

## Performance Considerations

### Rate Limiter

- **Memory Usage**: In-memory store scales with active users
- **Cleanup**: Expired entries cleaned every 60 seconds
- **Scalability**: For multi-instance deployments, consider Redis-backed rate limiting

### Build Queue

- **Concurrency**: Adjust `maxConcurrentBuilds` based on server resources
- **Retry Logic**: Balance between reliability and resource usage
- **Queue Persistence**: Current implementation uses in-memory queue; consider database-backed queue for production

## Future Enhancements

1. **Distributed Rate Limiting**
   - Use Redis for multi-instance deployments
   - Shared rate limit state across servers

2. **Dynamic Queue Sizing**
   - Adjust concurrency based on system load
   - Auto-scale build workers

3. **Advanced Priority**
   - Premium users get higher priority
   - Time-based priority adjustments

4. **Queue Persistence**
   - Database-backed queue for reliability
   - Survive server restarts

5. **Metrics Dashboard**
   - Real-time monitoring UI
   - Historical analytics
   - Alert configuration

## Testing

Comprehensive test suites verify functionality:

- `lib/__tests__/rate-limiter.test.ts` - Rate limiter unit tests
- `services/__tests__/build-queue.test.ts` - Build queue unit tests

Run tests:
```bash
npm test -- lib/__tests__/rate-limiter.test.ts
npm test -- services/__tests__/build-queue.test.ts
```

## Configuration

### Rate Limiter Configuration

Edit `lib/rate-limiter.ts` to adjust limits:

```typescript
export const apiRateLimiter = new RateLimiter({
  windowMs: 60000,    // Time window
  maxRequests: 60     // Max requests per window
})
```

### Build Queue Configuration

Edit `services/build-pipeline.ts` to adjust queue settings:

```typescript
private maxConcurrentBuilds = 3  // Concurrent builds
private maxRetries = 2            // Retry attempts
```

## Troubleshooting

### Rate Limit Issues

**Problem**: Users hitting rate limits frequently
**Solution**: 
- Review rate limit configuration
- Check for API abuse
- Consider increasing limits for legitimate use cases

### Queue Backlog

**Problem**: Build queue growing too large
**Solution**:
- Increase `maxConcurrentBuilds`
- Add more build workers
- Optimize build process
- Implement queue prioritization

### Build Failures

**Problem**: Builds failing repeatedly
**Solution**:
- Check build logs for errors
- Verify build environment
- Review retry logic
- Consider manual intervention for persistent failures
