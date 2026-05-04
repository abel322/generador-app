# BatchGenerator Service

## Overview

The BatchGenerator service enables Pro and Premium users to generate multiple mobile applications simultaneously with automatically varied configurations. This feature is designed to help users scale their app portfolio quickly while respecting subscription plan limits.

**NEW in v2.0**: Sequential job queue system to prevent system overload when processing multiple concurrent batch requests.

## Features

- **Access Control**: Only available for Pro and Premium subscription plans
- **Automatic Variation**: Generates apps with unique names, colors, and content types
- **Plan Limit Enforcement**: Respects user subscription limits during batch generation
- **Sequential Processing**: Creates apps one at a time to avoid system overload
- **Job Queue Management**: Queues multiple batch requests for sequential processing (Requirement 6.5)
- **Error Resilience**: Continues batch generation even if individual apps fail
- **Job Status Tracking**: Monitor the status of queued, processing, and completed batch jobs

## Requirements Validation

This service validates the following requirements:

- **Requirement 6.1**: Batch generation feature enabled for Pro/Premium users only
- **Requirement 6.2**: Creates 20+ apps with varied configurations
- **Requirement 6.3**: Automatically varies app names, colors, and content
- **Requirement 6.5**: Queue apps for sequential processing to avoid system overload

## Usage

### Queue-Based Batch Generation (Recommended)

```typescript
import { BatchGenerator } from '@/services/batch-generator'

const batchGenerator = new BatchGenerator()

// Queue a batch generation job
const job = await batchGenerator.queueBatchGeneration({
  userId: 'user-123',
  count: 20
})

console.log(`Job queued: ${job.jobId}`)

// Check job status
const status = await batchGenerator.getBatchJobStatus(job.jobId)
console.log(`Job status: ${status?.status}`)

// Get result when completed
if (status?.status === 'completed' && status.result) {
  console.log(`Created ${status.result.appsCreated} apps`)
}
```

### Direct Batch Generation (Legacy)

```typescript
import { BatchGenerator } from '@/services/batch-generator'

const batchGenerator = new BatchGenerator()

// Generate 20 apps with varied configurations
const result = await batchGenerator.generateBatch({
  userId: 'user-123',
  count: 20
})

console.log(`Created ${result.appsCreated} apps`)
```

### Category-Specific Batch Generation

```typescript
// Generate 10 education apps
const job = await batchGenerator.queueBatchGeneration({
  userId: 'user-123',
  baseCategory: 'education',
  count: 10
})
```

### Monitor User's Batch Jobs

```typescript
// Get all batch jobs for a user
const userJobs = await batchGenerator.getUserBatchJobs('user-123')

for (const job of userJobs) {
  console.log(`Job ${job.id}: ${job.status}`)
  if (job.result) {
    console.log(`  - Created ${job.result.appsCreated} apps`)
  }
}
```

### Check Batch Quota

```typescript
// Check how many apps user can generate
const quota = await batchGenerator.getBatchQuota('user-123')

if (quota.available) {
  console.log(`Can generate up to ${quota.maxApps} apps`)
} else {
  console.log(`Not available: ${quota.reason}`)
}
```

## API Endpoints

### POST /api/apps/batch

Generate multiple apps in batch (queued for sequential processing).

**Request Body:**
```json
{
  "category": "productivity",  // Optional: specific category
  "count": 20                  // Number of apps to generate (1-100)
}
```

**Response:**
```json
{
  "success": true,
  "appsCreated": 20,
  "requestedCount": 20,
  "apps": [...],
  "errors": []  // Optional: any errors encountered
}
```

### GET /api/apps/batch

Get batch generation quota for current user.

**Response:**
```json
{
  "available": true,
  "maxApps": 15,
  "reason": null  // Only present if not available
}
```

### GET /api/apps/batch/jobs (Future Enhancement)

Get all batch jobs for current user.

**Response:**
```json
{
  "jobs": [
    {
      "id": "batch-1234567890-1",
      "status": "completed",
      "createdAt": "2024-01-01T00:00:00Z",
      "completedAt": "2024-01-01T00:05:00Z",
      "result": {
        "success": true,
        "appsCreated": 20,
        "errors": []
      }
    }
  ]
}
```

### GET /api/apps/batch/jobs/:jobId (Future Enhancement)

Get status of a specific batch job.

**Response:**
```json
{
  "id": "batch-1234567890-1",
  "status": "processing",
  "createdAt": "2024-01-01T00:00:00Z",
  "config": {
    "userId": "user-123",
    "count": 20
  }
}
```

## Configuration Variation

The BatchGenerator automatically varies the following aspects:

### 1. App Names

Each category has 20 unique name templates:

- **Productivity**: TaskMaster, ProFlow, WorkHub, FocusZone, etc.
- **Entertainment**: FunZone, PlayHub, JoyBox, FunTime, etc.
- **Education**: LearnHub, EduPro, StudyZone, LearnNow, etc.
- **Lifestyle**: LifeHub, StyleZone, LifePro, StyleHub, etc.
- **Business**: BizHub, ProBiz, BizZone, BizMaster, etc.

### 2. Color Palettes

10 distinct color palettes are rotated:

```typescript
{ primary: '#FF6B6B', secondary: '#4ECDC4', background: '#F7FFF7', text: '#1A535C' }
{ primary: '#6C5CE7', secondary: '#A29BFE', background: '#DFE6E9', text: '#2D3436' }
// ... 8 more palettes
```

### 3. Content Types

Rotates through three content types:
- `static`: Pre-defined static content
- `dynamic`: Dynamic content generation
- `ai_generated`: AI-powered content generation

### 4. Features

Varies optional features:
- Push notifications (alternating on/off)
- Analytics (always enabled)
- Crash reporting (always enabled)

## Subscription Plan Limits

| Plan | Batch Generation | Max Apps per Batch |
|------|-----------------|-------------------|
| Free | ❌ Not available | 0 |
| Pro | ✅ Available | Up to remaining quota (max 20) |
| Premium | ✅ Available | Up to 100 per batch (unlimited total) |

## Error Handling

The BatchGenerator handles errors gracefully:

1. **Access Denied**: Returns error if user has Free plan
2. **Quota Exceeded**: Stops generation when subscription limit reached
3. **Individual Failures**: Continues with remaining apps if one fails
4. **Network Errors**: Logs errors and returns partial results

Example error response:

```typescript
{
  success: false,
  appsCreated: 5,
  errors: [
    'Stopped at app 6: App limit reached',
    'Error creating app 3: Build failed'
  ],
  apps: [...]  // Successfully created apps
}
```

## UI Integration

The BatchGenerationModal component provides a user-friendly interface:

```typescript
import BatchGenerationModal from '@/app/components/BatchGenerationModal'

<BatchGenerationModal
  isOpen={isModalOpen}
  onClose={() => setIsModalOpen(false)}
  userPlan={user.subscriptionPlan}
/>
```

Features:
- Displays available quota
- Category selection (optional)
- Count input with validation
- Real-time progress feedback
- Automatic page refresh on success

## Testing

Comprehensive unit tests cover:

- Access control for different subscription plans
- Configuration variation across multiple apps
- Subscription limit enforcement
- Error handling and resilience
- Quota calculation

Run tests:

```bash
npm test -- __tests__/batch-generator.test.ts
```

## Performance Considerations

1. **Sequential Processing**: Apps are created one at a time to prevent database overload
2. **Job Queue Management**: Multiple batch requests are queued and processed sequentially to prevent system overload (Requirement 6.5)
3. **Limit Checks**: Subscription limits are checked before each app creation
4. **Error Isolation**: Individual app failures don't stop the entire batch
5. **Resource Management**: Respects system resources by queuing builds
6. **Job Cleanup**: Completed jobs are automatically removed from memory after 5 minutes

## Queue System Architecture

The BatchGenerator uses an in-memory job queue system similar to the BuildPipelineService:

```typescript
interface BatchJob {
  id: string                    // Unique job identifier
  userId: string                // User who requested the batch
  config: BatchGenerationConfig // Batch configuration
  status: 'queued' | 'processing' | 'completed' | 'failed'
  createdAt: Date              // When job was queued
  completedAt?: Date           // When job finished
  result?: BatchGenerationResult // Final result
}
```

**Queue Processing Flow:**
1. User submits batch request → Job is queued
2. Queue processor checks if already processing
3. If not processing, starts sequential processing
4. Processes each queued job one at a time
5. Updates job status and stores result
6. Removes completed jobs after 5 minutes

**Benefits:**
- Prevents system overload from concurrent batch requests
- Ensures fair processing order (FIFO)
- Allows status tracking for long-running jobs
- Maintains system stability under high load

## Future Enhancements

Potential improvements for future versions:

1. **Persistent Queue**: Store jobs in database for durability across server restarts
2. **Parallel Processing**: Generate multiple apps concurrently with rate limiting
3. **Custom Templates**: Allow users to define custom name and color templates
4. **Scheduling**: Schedule batch generation for off-peak hours
5. **Progress Tracking**: Real-time progress updates via WebSocket
6. **Batch History**: Track and display previous batch generation jobs in UI
7. **Priority Queue**: Allow premium users to jump the queue
8. **Job Cancellation**: Allow users to cancel queued or processing jobs
9. **Retry Logic**: Automatically retry failed batch jobs
10. **Batch Analytics**: Track batch generation metrics and performance

## Related Services

- **AppGeneratorService**: Handles individual app generation
- **SubscriptionManager**: Manages subscription plans and limits
- **AIContentEngine**: Generates AI-powered content for apps
- **BuildPipeline**: Compiles APKs for generated apps

## Support

For issues or questions about batch generation:

1. Check subscription plan status
2. Verify available quota with GET /api/apps/batch
3. Review error messages in batch generation response
4. Check system logs for detailed error information
