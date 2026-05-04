// Alert service for critical error notifications
// Handles alerting administrators about critical system issues

import { logger, LogEntry } from './logger'

export enum AlertSeverity {
  LOW = 'low',
  MEDIUM = 'medium',
  HIGH = 'high',
  CRITICAL = 'critical'
}

export interface Alert {
  id: string
  severity: AlertSeverity
  title: string
  message: string
  timestamp: string
  context?: Record<string, any>
  resolved?: boolean
}

class AlertService {
  private alerts: Map<string, Alert> = new Map()
  private alertThresholds: Map<string, { count: number; lastReset: number }> = new Map()

  /**
   * Send alert for critical error
   */
  async sendAlert(
    severity: AlertSeverity,
    title: string,
    message: string,
    context?: Record<string, any>
  ): Promise<void> {
    const alert: Alert = {
      id: this.generateAlertId(),
      severity,
      title,
      message,
      timestamp: new Date().toISOString(),
      context,
      resolved: false
    }

    // Store alert
    this.alerts.set(alert.id, alert)

    // Log alert
    logger.critical(`ALERT: ${title}`, undefined, {
      service: 'alert-service',
      alertId: alert.id,
      severity,
      ...context
    })

    // Send notifications based on severity
    await this.sendNotifications(alert)

    // Cleanup old alerts (keep last 100)
    if (this.alerts.size > 100) {
      const oldestKey = this.alerts.keys().next().value
      this.alerts.delete(oldestKey)
    }
  }

  /**
   * Send alert notifications to configured channels
   */
  private async sendNotifications(alert: Alert): Promise<void> {
    // In production, this would send notifications via:
    // - Email (SendGrid, AWS SES)
    // - SMS (Twilio)
    // - Slack/Teams webhooks
    // - PagerDuty/OpsGenie
    // - Push notifications

    console.error('[ALERT NOTIFICATION]', JSON.stringify(alert, null, 2))

    // Example: Send email for critical alerts
    if (alert.severity === AlertSeverity.CRITICAL) {
      await this.sendEmailAlert(alert)
    }

    // Example: Send Slack notification for high/critical alerts
    if (alert.severity === AlertSeverity.HIGH || alert.severity === AlertSeverity.CRITICAL) {
      await this.sendSlackAlert(alert)
    }
  }

  /**
   * Send email alert (placeholder implementation)
   */
  private async sendEmailAlert(alert: Alert): Promise<void> {
    // In production, integrate with email service
    logger.info('Email alert would be sent', {
      service: 'alert-service',
      alertId: alert.id,
      recipients: process.env.ALERT_EMAIL_RECIPIENTS || 'admin@example.com'
    })
  }

  /**
   * Send Slack alert (placeholder implementation)
   */
  private async sendSlackAlert(alert: Alert): Promise<void> {
    // In production, send to Slack webhook
    const slackWebhook = process.env.SLACK_WEBHOOK_URL

    if (!slackWebhook) {
      logger.warn('Slack webhook not configured', {
        service: 'alert-service'
      })
      return
    }

    logger.info('Slack alert would be sent', {
      service: 'alert-service',
      alertId: alert.id,
      webhook: slackWebhook
    })

    // Example Slack message format:
    // {
    //   "text": `🚨 ${alert.severity.toUpperCase()}: ${alert.title}`,
    //   "blocks": [
    //     {
    //       "type": "section",
    //       "text": {
    //         "type": "mrkdwn",
    //         "text": alert.message
    //       }
    //     }
    //   ]
    // }
  }

  /**
   * Check if alert should be rate limited
   */
  private shouldRateLimit(key: string, maxCount: number = 10, windowMs: number = 60000): boolean {
    const now = Date.now()
    const threshold = this.alertThresholds.get(key)

    if (!threshold || now - threshold.lastReset > windowMs) {
      // Reset window
      this.alertThresholds.set(key, { count: 1, lastReset: now })
      return false
    }

    if (threshold.count >= maxCount) {
      return true
    }

    threshold.count++
    return false
  }

  /**
   * Alert for database connection failure
   */
  async alertDatabaseFailure(error: Error, context?: Record<string, any>): Promise<void> {
    const key = 'database-failure'
    
    if (this.shouldRateLimit(key, 5, 300000)) { // Max 5 alerts per 5 minutes
      return
    }

    await this.sendAlert(
      AlertSeverity.CRITICAL,
      'Database Connection Failure',
      `Database connection failed: ${error.message}`,
      {
        errorName: error.name,
        errorStack: error.stack,
        ...context
      }
    )
  }

  /**
   * Alert for build pipeline failure
   */
  async alertBuildPipelineFailure(buildId: string, appId: string, error: Error): Promise<void> {
    const key = `build-failure-${appId}`
    
    if (this.shouldRateLimit(key, 3, 600000)) { // Max 3 alerts per 10 minutes per app
      return
    }

    await this.sendAlert(
      AlertSeverity.HIGH,
      'Build Pipeline Failure',
      `Build ${buildId} failed for app ${appId}: ${error.message}`,
      {
        buildId,
        appId,
        errorName: error.name,
        errorStack: error.stack
      }
    )
  }

  /**
   * Alert for payment processing failure
   */
  async alertPaymentFailure(userId: string, error: Error, context?: Record<string, any>): Promise<void> {
    await this.sendAlert(
      AlertSeverity.HIGH,
      'Payment Processing Failure',
      `Payment processing failed for user ${userId}: ${error.message}`,
      {
        userId,
        errorName: error.name,
        ...context
      }
    )
  }

  /**
   * Alert for publication failure
   */
  async alertPublicationFailure(appId: string, error: Error): Promise<void> {
    await this.sendAlert(
      AlertSeverity.MEDIUM,
      'Publication Failure',
      `Failed to publish app ${appId}: ${error.message}`,
      {
        appId,
        errorName: error.name,
        errorStack: error.stack
      }
    )
  }

  /**
   * Alert for AI service failure
   */
  async alertAIServiceFailure(operation: string, error: Error): Promise<void> {
    const key = 'ai-service-failure'
    
    if (this.shouldRateLimit(key, 10, 300000)) { // Max 10 alerts per 5 minutes
      return
    }

    await this.sendAlert(
      AlertSeverity.LOW,
      'AI Service Degradation',
      `AI service operation '${operation}' failed: ${error.message}. Using fallback content.`,
      {
        operation,
        errorName: error.name
      }
    )
  }

  /**
   * Alert for system resource exhaustion
   */
  async alertResourceExhaustion(resource: string, usage: number, threshold: number): Promise<void> {
    const key = `resource-exhaustion-${resource}`
    
    if (this.shouldRateLimit(key, 5, 600000)) { // Max 5 alerts per 10 minutes
      return
    }

    await this.sendAlert(
      AlertSeverity.HIGH,
      'System Resource Exhaustion',
      `${resource} usage at ${usage}% (threshold: ${threshold}%)`,
      {
        resource,
        usage,
        threshold
      }
    )
  }

  /**
   * Get recent alerts
   */
  getRecentAlerts(limit: number = 50): Alert[] {
    return Array.from(this.alerts.values())
      .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
      .slice(0, limit)
  }

  /**
   * Mark alert as resolved
   */
  resolveAlert(alertId: string): boolean {
    const alert = this.alerts.get(alertId)
    if (alert) {
      alert.resolved = true
      return true
    }
    return false
  }

  /**
   * Generate unique alert ID
   */
  private generateAlertId(): string {
    return `alert-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`
  }
}

// Export singleton instance
export const alertService = new AlertService()
