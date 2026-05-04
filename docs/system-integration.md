# System Integration Documentation

## Overview

This document describes the complete end-to-end integration of all App Factory Pro components, orchestrated by the `AppOrchestrator` service.

## Architecture

### Component Integration

```
┌─────────────────────────────────────────────────────────────────┐
│                        AppOrchestrator                          │
│                    (Main Coordination Layer)                    │
└─────────────────────────────────────────────────────────────────┘
                              │
        ┌─────────────────────┼─────────────────────┐
        │                     │                     │
        ▼                     ▼                     ▼
┌──────────────┐      ┌──────────────┐     ┌──────────────┐
│ AppGenerator │      │ BuildPipeline│     │ Publication  │
│   Service    │      │   Service    │     │   Service    │
└──────────────┘      └──────────────┘     └──────────────┘
        │                     │                     │
        ▼                     ▼                     ▼
┌──────────────┐      ┌──────────────┐     ┌──────────────┐
│ AIContent    │      │ Subscription │     │ Batch        │
│   Engine     │      │   Manager    │     │ Generator    │
└──────────────┘      └──────────────┘     └──────────────┘
        │                     │                     │
        └─────────────────────┴─────────────────────┘
                              │
                              ▼
                    ┌──────────────────┐
                    │   PostgreSQL     │
                    │   + Prisma ORM   │
                    └──────────────────┘
```

## Complete User Flows

### Flow 1: Single App Creation (End-to-End)

**User Journey**: Login → Dashboard → Create App → Build → Publish

**System Flow**:

1. **Authentication** (NextAuth + Google OAuth)
   - User logs in with Google
   - Session created and stored
   - User redirected to dashboard

2. **Dashboard Display**
   - Fetch user data and subscription info
   - Display app list with real-time updates
   - Show metrics (total apps, revenue, status)

3. **App Creation**
   - User fills form (name, category, colors, content type)
   - Frontend validates input
   - POST to `/api/orchestrator` with config

4. **Orchestrated Backend Flow**:
   ```typescript
   AppOrchestrator.createAppCompleteFlow({
     userId,
     config,
     autoPublish: true
   })
   ```

   **Step 4.1**: Subscription Check
   - `SubscriptionManager.canCreateApp(userId)`
   - Verify user hasn't exceeded plan limits
   - Throw error if limit reached

   **Step 4.2**: App Generation
   - `AppGenerator.generateSingleApp(config, userId)`
   - Validate configuration
   - Generate unique package name
   - Call AI Content Engine for descriptions/keywords
   - Create database record
   - Emit `app:created` event

   **Step 4.3**: AI Content Generation
   - `AIContentEngine.generateAppName(category, keywords)`
   - `AIContentEngine.generateDescription(name, category)`
   - `AIContentEngine.generateKeywords(name, category)`
   - Fallback to templates if AI fails

   **Step 4.4**: Build Pipeline
   - `BuildPipeline.queueBuild(appId)`
   - Create build record in database
   - Add to in-memory queue with priority
   - Process queue (max 3 concurrent builds)
   - Copy template, replace placeholders
   - Run `npm install` and `gradlew assembleRelease`
   - Store APK in file system
   - Update app status to 'ready'
   - Emit `build:completed` event

   **Step 4.5**: Publication (if autoPublish=true)
   - Wait for build completion
   - `PublicationService.createAndPublishListing()`
   - Verify Google Play credentials
   - Generate AI content for store listing
   - Create Fastlane configuration
   - Upload APK and metadata to Google Play
   - Update app status to 'published'
   - Emit `publication:completed` event

5. **Real-time Updates**
   - WebSocket events update dashboard
   - User sees status changes in real-time
   - Build logs available for debugging

6. **Error Handling**
   - Each step has try-catch with specific error messages
   - Rollback app creation if critical failure
   - Log all errors with context
   - Send alerts for critical failures
   - Display user-friendly error messages

### Flow 2: Batch App Generation

**User Journey**: Dashboard → Batch Generate → Monitor Progress

**System Flow**:

1. **Batch Request**
   - User clicks "Batch Generate" (Pro/Premium only)
   - POST to `/api/orchestrator/batch`
   - Specify count (default 20) and optional category

2. **Orchestrated Batch Flow**:
   ```typescript
   AppOrchestrator.createBatchCompleteFlow({
     userId,
     count: 20,
     baseCategory: 'productivity',
     autoPublish: false
   })
   ```

   **Step 2.1**: Subscription Verification
   - Check user has Pro or Premium plan
   - Verify remaining app quota

   **Step 2.2**: Batch Generation
   - `BatchGenerator.generateBatch(config)`
   - Generate varied configurations (names, colors, content)
   - Create apps sequentially
   - Respect subscription limits
   - Stop if limit reached

   **Step 2.3**: Queue Builds
   - Queue all apps for building
   - Lower priority than single app builds
   - Process sequentially to avoid overload

   **Step 2.4**: Monitor Progress
   - Real-time events for each app
   - Dashboard shows batch progress
   - Errors logged but don't stop batch

3. **Sequential Processing**
   - `BatchGenerator.queueBatchGeneration()` for queue management
   - Only one batch processes at a time
   - Prevents system overload

### Flow 3: Subscription Management

**User Journey**: Dashboard → Upgrade Plan → Payment → Limits Updated

**System Flow**:

1. **Plan Selection**
   - User views available plans
   - Clicks "Upgrade to Pro" or "Upgrade to Premium"
   - Redirected to Stripe Checkout

2. **Payment Processing**
   - Stripe handles payment securely
   - Webhook sent to `/api/webhooks/stripe`
   - `SubscriptionManager.handleWebhook()`

3. **Subscription Update**
   - Create subscription record
   - Update user's plan and limits
   - `SubscriptionManager.updateSubscriptionLimits(userId)`
   - User can now create more apps

4. **Limit Enforcement**
   - Every app creation checks limits
   - `SubscriptionManager.canCreateApp(userId)`
   - Prevents exceeding quota
   - Clear error messages when limit reached

## Error Handling Strategy

### Error Categories

1. **User Input Errors** (400)
   - Invalid configuration
   - Missing required fields
   - Exceeded subscription limits
   - **Response**: Descriptive error message

2. **Authentication Errors** (401/403)
   - Invalid session
   - Unauthorized access
   - **Response**: Redirect to login

3. **External Service Errors** (502/503)
   - OpenAI API failure → Use fallback templates
   - Google Play API failure → Log and notify user
   - Stripe webhook failure → Retry with exponential backoff
   - **Response**: Graceful degradation

4. **System Errors** (500)
   - Database connection failure → Alert admins
   - Build failure → Log, retry (max 2 times), then fail
   - File system errors → Alert admins
   - **Response**: Generic error + detailed logging

### Error Recovery Mechanisms

#### Automatic Retry
```typescript
// Build failures retry up to 2 times
if (job.retryCount < maxRetries) {
  job.retryCount++
  job.status = 'queued'
  // Re-queue with lower priority
}
```

#### Rollback
```typescript
// If app creation fails after database insert
async rollbackAppCreation(appId, userId) {
  await prisma.app.delete({ where: { id: appId } })
  // Cleanup generated files
}
```

#### Fallback Content
```typescript
// If AI generation fails
try {
  content = await aiEngine.generate()
} catch (error) {
  content = generatePlaceholderContent()
  logger.warn('Using fallback content')
}
```

#### Circuit Breaker
- Stop calling failing service after threshold
- Allow limited requests to test recovery
- Resume normal operation when healthy

## Monitoring and Alerting

### Health Checks

**Endpoint**: `GET /api/orchestrator/health`

**Checks**:
- Database connectivity
- Build queue status
- Google Play authentication
- External service availability

**Response**:
```json
{
  "status": "healthy|degraded|unhealthy",
  "services": {
    "database": { "status": "healthy" },
    "buildPipeline": { "status": "healthy", "message": "Queue: 5 queued, 2 building" },
    "googlePlay": { "status": "degraded", "message": "Credentials not configured" }
  }
}
```

### Logging

**Structured Logging** with context:
```typescript
logger.info('App created', {
  service: 'app-orchestrator',
  operation: 'createAppCompleteFlow',
  userId,
  appId,
  appName
})
```

**Log Levels**:
- `DEBUG`: Detailed debugging information
- `INFO`: Normal operations
- `WARN`: Degraded service, using fallbacks
- `ERROR`: Operation failed, user affected
- `CRITICAL`: System failure, admin intervention needed

### Alerting

**Alert Service** sends notifications for:
- Database connection failures (CRITICAL)
- Build pipeline failures (HIGH)
- Payment processing failures (HIGH)
- Publication failures (MEDIUM)
- AI service degradation (LOW)

**Alert Channels**:
- Email (critical alerts)
- Slack (high/critical alerts)
- PagerDuty (critical alerts)
- Dashboard (all alerts)

**Rate Limiting**:
- Prevents alert spam
- Max 5 database alerts per 5 minutes
- Max 3 build alerts per 10 minutes per app

## Real-time Updates

### Event System

**Event Types**:
- `app:created` - New app generated
- `build:started` - Build process initiated
- `build:completed` - Build finished successfully
- `build:failed` - Build error
- `publication:started` - Publication initiated
- `publication:completed` - App published
- `publication:failed` - Publication error

**Implementation**:
```typescript
// Backend emits events
emitAppEvent('build:completed', appId, userId, {
  buildId,
  apkUrl,
  buildDuration
})

// Frontend subscribes
eventEmitter.subscribe(userId, (event) => {
  // Update UI based on event
  updateAppStatus(event.appId, event.type)
})
```

## Performance Optimization

### Build Queue Management
- Max 3 concurrent builds
- Priority queue (single apps > batch apps)
- Sequential processing for batch generation
- Retry failed builds (max 2 retries)

### Database Optimization
- Indexed queries on userId, appId
- Batch inserts for batch generation
- Connection pooling
- Query optimization with Prisma

### Caching Strategy
- Session data in Redis
- User subscription info cached
- Build queue in memory
- APK files on file system

## Security Considerations

### Authentication
- Google OAuth for user authentication
- NextAuth.js for session management
- Secure session storage
- CSRF protection

### Authorization
- User can only access their own apps
- Subscription limits enforced
- API endpoints protected with session checks

### Data Protection
- Environment variables for secrets
- Google Play credentials encrypted
- Stripe webhooks verified
- SQL injection prevention (Prisma)

### Rate Limiting
- API endpoints rate limited
- Build queue prevents resource exhaustion
- Alert rate limiting prevents spam

## Deployment Considerations

### Environment Variables
```env
# Database
DATABASE_URL=postgresql://...

# Authentication
GOOGLE_CLIENT_ID=...
GOOGLE_CLIENT_SECRET=...
NEXTAUTH_SECRET=...

# External Services
OPENAI_API_KEY=...
STRIPE_SECRET_KEY=...
STRIPE_WEBHOOK_SECRET=...
GOOGLE_PLAY_SERVICE_ACCOUNT_JSON=...

# Monitoring
SLACK_WEBHOOK_URL=...
ALERT_EMAIL_RECIPIENTS=...
```

### Scaling Strategy
- Horizontal scaling for API servers
- Separate build workers for heavy processing
- Database read replicas for queries
- CDN for static assets and APKs
- Queue system (Redis/RabbitMQ) for distributed builds

### Backup and Recovery
- Database backups (daily)
- APK file backups
- Configuration backups
- Disaster recovery plan

## Testing Strategy

### Unit Tests
- Individual service methods
- Error handling paths
- Edge cases

### Integration Tests
- Complete flows end-to-end
- Service interactions
- Database operations

### Property-Based Tests
- Universal properties across all inputs
- Subscription limit enforcement
- Configuration round-trip integrity

### Load Tests
- Concurrent user simulation
- Build queue under load
- Database performance

## Maintenance

### Regular Tasks
- Monitor error logs
- Review alert history
- Check build queue health
- Verify external service status
- Update dependencies

### Troubleshooting
- Check health endpoint
- Review recent logs
- Inspect build queue
- Verify credentials
- Test external services

## API Endpoints Summary

### Orchestrator Endpoints

**POST /api/orchestrator**
- Create app with complete flow
- Body: `{ config, autoPublish, publishTrack }`
- Returns: `{ success, app, build, publication, errors }`

**POST /api/orchestrator/batch**
- Create multiple apps with complete flow
- Body: `{ count, baseCategory, autoPublish, publishTrack }`
- Returns: `{ success, appsCreated, appsBuilt, appsPublished, apps, errors }`

**POST /api/orchestrator/publish**
- Publish existing app
- Body: `{ appId, track }`
- Returns: `{ success, url, error }`

**GET /api/orchestrator/health**
- System health check
- Returns: `{ status, services }`

### Legacy Endpoints (Still Available)

**POST /api/apps** - Create single app (without auto-build)
**POST /api/apps/batch** - Batch generation (without auto-build)
**POST /api/builds/:appId** - Trigger build manually
**GET /api/subscription** - Get subscription info
**POST /api/subscription/upgrade** - Upgrade plan

## Conclusion

The App Factory Pro system is fully integrated with:
- ✅ Complete end-to-end flows from login to publication
- ✅ Robust error handling with rollback and recovery
- ✅ Real-time updates via event system
- ✅ Comprehensive logging and alerting
- ✅ Subscription limit enforcement
- ✅ Graceful degradation for external services
- ✅ Performance optimization with queuing
- ✅ Security best practices
- ✅ Monitoring and health checks

All components work together seamlessly to provide a production-ready SaaS platform for automated app generation and publication.
