// Structured logging system for App Factory Pro
// Provides detailed logging with levels, context, and structured data

export enum LogLevel {
  DEBUG = 'debug',
  INFO = 'info',
  WARN = 'warn',
  ERROR = 'error',
  CRITICAL = 'critical'
}

export interface LogContext {
  userId?: string
  appId?: string
  buildId?: string
  subscriptionId?: string
  service?: string
  operation?: string
  [key: string]: any
}

export interface LogEntry {
  timestamp: string
  level: LogLevel
  message: string
  context?: LogContext
  error?: {
    name: string
    message: string
    stack?: string
  }
  metadata?: Record<string, any>
}

class Logger {
  private serviceName: string

  constructor(serviceName: string = 'app-factory-pro') {
    this.serviceName = serviceName
  }

  private formatLog(level: LogLevel, message: string, context?: LogContext, error?: Error, metadata?: Record<string, any>): LogEntry {
    const entry: LogEntry = {
      timestamp: new Date().toISOString(),
      level,
      message,
      context: {
        ...context,
        service: context?.service || this.serviceName
      }
    }

    if (error) {
      entry.error = {
        name: error.name,
        message: error.message,
        stack: error.stack
      }
    }

    if (metadata) {
      entry.metadata = metadata
    }

    return entry
  }

  private writeLog(entry: LogEntry): void {
    const logString = JSON.stringify(entry, null, 2)

    // Write to console with appropriate method
    switch (entry.level) {
      case LogLevel.DEBUG:
      case LogLevel.INFO:
        console.log(logString)
        break
      case LogLevel.WARN:
        console.warn(logString)
        break
      case LogLevel.ERROR:
      case LogLevel.CRITICAL:
        console.error(logString)
        break
    }

    // In production, this would also:
    // - Send to centralized logging service (e.g., CloudWatch, Datadog)
    // - Store in database for audit trail
    // - Trigger alerts for critical errors
  }

  debug(message: string, context?: LogContext, metadata?: Record<string, any>): void {
    const entry = this.formatLog(LogLevel.DEBUG, message, context, undefined, metadata)
    this.writeLog(entry)
  }

  info(message: string, context?: LogContext, metadata?: Record<string, any>): void {
    const entry = this.formatLog(LogLevel.INFO, message, context, undefined, metadata)
    this.writeLog(entry)
  }

  warn(message: string, context?: LogContext, metadata?: Record<string, any>): void {
    const entry = this.formatLog(LogLevel.WARN, message, context, undefined, metadata)
    this.writeLog(entry)
  }

  error(message: string, error?: Error, context?: LogContext, metadata?: Record<string, any>): void {
    const entry = this.formatLog(LogLevel.ERROR, message, context, error, metadata)
    this.writeLog(entry)
  }

  critical(message: string, error?: Error, context?: LogContext, metadata?: Record<string, any>): void {
    const entry = this.formatLog(LogLevel.CRITICAL, message, context, error, metadata)
    this.writeLog(entry)
    
    // Trigger alert for critical errors
    this.triggerAlert(entry)
  }

  private triggerAlert(entry: LogEntry): void {
    // In production, this would:
    // - Send email/SMS to administrators
    // - Create incident in PagerDuty/OpsGenie
    // - Post to Slack/Teams channel
    // - Trigger automated recovery procedures
    
    console.error('[CRITICAL ALERT]', JSON.stringify(entry, null, 2))
  }
}

// Export singleton instances for different services
export const logger = new Logger('app-factory-pro')
export const buildLogger = new Logger('build-pipeline')
export const publicationLogger = new Logger('publication-service')
export const subscriptionLogger = new Logger('subscription-manager')
export const aiLogger = new Logger('ai-content-engine')

// Export factory function for custom loggers
export function createLogger(serviceName: string): Logger {
  return new Logger(serviceName)
}
