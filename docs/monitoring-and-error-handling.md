# Monitoring and Error Handling System

## Overview

App Factory Pro implements a comprehensive monitoring and error handling system to ensure reliability, quick issue detection, and automated alerting for critical errors.

## Components

### 1. Structured Logging (`lib/logger.ts`)

The logging system provides detailed, structured logs with multiple severity levels:

#### Log Levels
- **DEBUG**: Detailed information for debugging
- **INFO**: General informational messages
- **WARN**: Warning messages for potentially problematic situations
- **ERROR**: Error messages for failures that don't require immediate attention
- **CRITICAL**: Critical errors that require immediate attention and trigger alerts

#### Usage Example
```typescript
import { logger, buildLogger } from '@/lib/logger'

// Basic logging
logger.info('User logged in', { userId: 'user-123' })

// Error logging with context
logger.error('Database query failed', error, {
  userId: 'user-123',
  operation: 'fetchUserData'
})

// Critical error (triggers alert)
logger.critical('Payment processing failed', error, {
  userId: 'user-123',
  amount: 10.00
})

// Service-specific loggers
buildLogger.info('Build started', { buildId: 'build-123', appId: 'app-456' })
```

#### Log Format
```json
{
  "timestamp": "2024-01-15T10:30:00.000Z",
  "level": "error",
  "message": "Build failed",
  "context": {
    "service": "build-pipeline",
    "buildId": "build-123",
    "appId": "app-456",
    "userId": "user-789"
  },
  "error": {
    "name": "BuildError",
    "message": "Compilation failed",
    "stack": "..."
  }
}
```

### 2. Health Check System (`lib/health-check.ts`)

Monitors critical system components and provides health status endpoints.

#### Monitored Components
- **Database**: Connection and query performance
- **Build Pipeline**: Queue status and stuck builds detection
- **AI Service**: OpenAI API configuration and availability
- **Payment Service**: Stripe configuration
- **Publication Service**: Google Play credentials

#### Health Status Levels
- **HEALTHY**: Component operating normally
- **DEGRADED**: Component operational but with issues (e.g., slow response)
- **UNHEALTHY**: Component not functioning

#### API Endpoints

**GET /api/health**
Returns simplified health status:
```json
{
  "status": "healthy",
  "timestamp": "2024-01-15T10:30:00.000Z",
  "uptime": 86400
}
```

**GET /api/health?detailed=true**
Returns detailed component health:
```json
{
  "status": "healthy",
  "timestamp": "2024-01-15T10:30:00.000Z",
  "uptime": 86400,
  "components": [
    {
      "name": "database",
      "status": "healthy",
      "message": "Database connection healthy",
      "responseTime": 45,
      "lastChecked": "2024-01-15T10:30:00.000Z"
    },
    {
      "name": "build-pipeline",
      "status": "degraded",
      "message": "Build queue is large (52 pending)",
      "lastChecked": "2024-01-15T10:30:00.000Z",
      "metadata": {
        "queuedBuilds": 52,
        "stuckBuilds": 0
      }
    }
  ]
}
```

#### HTTP Status Codes
- **200**: System healthy or degraded (still operational)
- **503**: System unhealthy (service unavailable)

### 3. Alert Service (`lib/alert-service.ts`)

Handles alerting administrators about critical system issues.

#### Alert Severity Levels
- **LOW**: Minor issues, informational
- **MEDIUM**: Issues requiring attention
- **HIGH**: Serious issues requiring prompt action
- **CRITICAL**: Critical failures requiring immediate action

#### Alert Methods
The alert service supports multiple notification channels:
- Email notifications (SendGrid, AWS SES)
- SMS alerts (Twilio)
- Slack/Teams webhooks
- PagerDuty/OpsGenie integration
- Push notifications

#### Specialized Alert Functions

```typescript
import { alertService } from '@/lib/alert-service'

// Database failure alert
await alertService.alertDatabaseFailure(error, { query: 'SELECT ...' })

// Build pipeline failure
await alertService.alertBuildPipelineFailure(buildId, appId, error)

// Payment processing failure
await alertService.alertPaymentFailure(userId, error, { amount: 10.00 })

// Publication failure
await alertService.alertPublicationFailure(appId, error)

// AI service degradation
await alertService.alertAIServiceFailure('generateAppNames', error)

// Resource exhaustion
await alertService.alertResourceExhaustion('memory', 95, 90)
```

#### Rate Limiting
Alerts are rate-limited to prevent alert fatigue:
- Database failures: Max 5 alerts per 5 minutes
- Build failures: Max 3 alerts per 10 minutes per app
- AI service failures: Max 10 alerts per 5 minutes

#### Alert API

**GET /api/alerts**
Returns recent alerts (requires authentication):
```json
{
  "alerts": [
    {
      "id": "alert-1234567890-abc123",
      "severity": "high",
      "title": "Build Pipeline Failure",
      "message": "Build build-123 failed for app app-456: Compilation error",
      "timestamp": "2024-01-15T10:30:00.000Z",
      "context": {
        "buildId": "build-123",
        "appId": "app-456"
      },
      "resolved": false
    }
  ],
  "count": 1
}
```

## Integration with Services

### Build Pipeline Service
- Logs build lifecycle events (started, completed, failed)
- Alerts on build failures after max retries
- Tracks build queue status

### Subscription Manager
- Logs subscription operations
- Alerts on payment processing failures
- Tracks subscription status changes

### AI Content Engine
- Logs AI generation attempts
- Alerts on AI service degradation
- Implements graceful fallback to default content

### Publication Service
- Logs publication attempts
- Alerts on publication failures
- Tracks publication status

## Graceful Degradation

The system implements graceful degradation when services are unavailable:

### AI Service Unavailable
- Falls back to predefined content templates
- Logs warning and sends low-severity alert
- Continues app generation with default content

### Payment Service Issues
- Logs payment failures
- Sends high-severity alert
- Provides clear error messages to users

### Build Pipeline Overload
- Queues builds for later processing
- Implements retry logic with exponential backoff
- Alerts when queue size exceeds thresholds

### Database Connection Issues
- Implements connection retry logic
- Sends critical alert on persistent failures
- Returns graceful error responses to users

## Monitoring Best Practices

### For Developers
1. Use appropriate log levels (don't overuse ERROR/CRITICAL)
2. Include relevant context in log messages
3. Use service-specific loggers for better organization
4. Test error handling paths

### For Operations
1. Monitor health check endpoint regularly
2. Set up automated health check polling (every 1-5 minutes)
3. Configure alert notification channels
4. Review alert history regularly
5. Tune alert thresholds based on system behavior

### For Production Deployment
1. Configure environment variables:
   - `ALERT_EMAIL_RECIPIENTS`: Email addresses for alerts
   - `SLACK_WEBHOOK_URL`: Slack webhook for notifications
   - `PAGERDUTY_API_KEY`: PagerDuty integration key

2. Set up external monitoring:
   - Uptime monitoring (Pingdom, UptimeRobot)
   - APM tools (New Relic, Datadog)
   - Log aggregation (CloudWatch, Splunk)

3. Configure log retention:
   - Store logs in centralized logging service
   - Implement log rotation and archival
   - Set appropriate retention policies

## Future Enhancements

1. **Metrics Dashboard**: Real-time visualization of system metrics
2. **Automated Recovery**: Self-healing mechanisms for common failures
3. **Predictive Alerting**: ML-based anomaly detection
4. **Performance Monitoring**: Detailed performance metrics and tracing
5. **User Impact Tracking**: Correlate errors with user experience
6. **Incident Management**: Integration with incident management systems

## Configuration

### Environment Variables

```bash
# Alert Configuration
ALERT_EMAIL_RECIPIENTS=admin@example.com,ops@example.com
SLACK_WEBHOOK_URL=https://hooks.slack.com/services/YOUR/WEBHOOK/URL
PAGERDUTY_API_KEY=your-pagerduty-api-key

# Monitoring Configuration
HEALTH_CHECK_INTERVAL=60000  # 1 minute
LOG_LEVEL=info  # debug, info, warn, error, critical

# External Services
OPENAI_API_KEY=your-openai-key
STRIPE_SECRET_KEY=your-stripe-key
GOOGLE_SERVICE_ACCOUNT_KEY=your-google-credentials
```

## Testing

### Health Check Testing
```bash
# Basic health check
curl http://localhost:3000/api/health

# Detailed health check
curl http://localhost:3000/api/health?detailed=true
```

### Alert Testing
```typescript
// Test alert generation
import { alertService } from '@/lib/alert-service'

await alertService.sendAlert(
  AlertSeverity.HIGH,
  'Test Alert',
  'This is a test alert',
  { test: true }
)
```

### Log Testing
```typescript
// Test logging
import { logger } from '@/lib/logger'

logger.info('Test log message', { test: true })
logger.error('Test error', new Error('Test error'), { test: true })
```

## Troubleshooting

### No Alerts Received
1. Check environment variables are configured
2. Verify webhook URLs are correct
3. Check alert rate limiting hasn't been triggered
4. Review logs for alert service errors

### Health Check Failing
1. Check database connectivity
2. Verify external service credentials
3. Review component-specific error messages
4. Check system resources (CPU, memory, disk)

### Logs Not Appearing
1. Verify log level configuration
2. Check console output in development
3. Verify log aggregation service in production
4. Check file permissions for log files

## Support

For issues or questions about the monitoring system:
1. Check this documentation
2. Review system logs
3. Check health check endpoint
4. Contact the development team
