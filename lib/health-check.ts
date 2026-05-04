// Health check system for monitoring critical components
// Provides status checks for database, external services, and system resources

import { prisma } from './prisma'
import { logger } from './logger'

export enum HealthStatus {
  HEALTHY = 'healthy',
  DEGRADED = 'degraded',
  UNHEALTHY = 'unhealthy'
}

export interface ComponentHealth {
  name: string
  status: HealthStatus
  message?: string
  responseTime?: number
  lastChecked: string
  metadata?: Record<string, any>
}

export interface SystemHealth {
  status: HealthStatus
  timestamp: string
  components: ComponentHealth[]
  uptime: number
}

class HealthCheckService {
  private startTime: number

  constructor() {
    this.startTime = Date.now()
  }

  /**
   * Check database connectivity and performance
   */
  async checkDatabase(): Promise<ComponentHealth> {
    const startTime = Date.now()
    
    try {
      // Simple query to check database connectivity
      await prisma.$queryRaw`SELECT 1`
      
      const responseTime = Date.now() - startTime
      
      // Consider degraded if response time > 1000ms
      const status = responseTime > 1000 ? HealthStatus.DEGRADED : HealthStatus.HEALTHY
      
      return {
        name: 'database',
        status,
        message: status === HealthStatus.HEALTHY ? 'Database connection healthy' : 'Database response slow',
        responseTime,
        lastChecked: new Date().toISOString()
      }
    } catch (error) {
      logger.error('Database health check failed', error as Error, { service: 'health-check' })
      
      return {
        name: 'database',
        status: HealthStatus.UNHEALTHY,
        message: `Database connection failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
        responseTime: Date.now() - startTime,
        lastChecked: new Date().toISOString()
      }
    }
  }

  /**
   * Check build pipeline queue status
   */
  async checkBuildPipeline(): Promise<ComponentHealth> {
    try {
      // Check for stuck builds (building for > 30 minutes)
      const stuckBuilds = await prisma.build.count({
        where: {
          status: 'building',
          createdAt: {
            lt: new Date(Date.now() - 30 * 60 * 1000) // 30 minutes ago
          }
        }
      })

      // Check queue size
      const queuedBuilds = await prisma.build.count({
        where: {
          status: 'queued'
        }
      })

      let status = HealthStatus.HEALTHY
      let message = 'Build pipeline operating normally'

      if (stuckBuilds > 0) {
        status = HealthStatus.DEGRADED
        message = `${stuckBuilds} builds appear stuck`
      }

      if (queuedBuilds > 50) {
        status = HealthStatus.DEGRADED
        message = `Build queue is large (${queuedBuilds} pending)`
      }

      return {
        name: 'build-pipeline',
        status,
        message,
        lastChecked: new Date().toISOString(),
        metadata: {
          queuedBuilds,
          stuckBuilds
        }
      }
    } catch (error) {
      logger.error('Build pipeline health check failed', error as Error, { service: 'health-check' })
      
      return {
        name: 'build-pipeline',
        status: HealthStatus.UNHEALTHY,
        message: `Health check failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
        lastChecked: new Date().toISOString()
      }
    }
  }

  /**
   * Check external API availability (OpenAI)
   */
  async checkAIService(): Promise<ComponentHealth> {
    const startTime = Date.now()
    
    try {
      // Check if OpenAI API key is configured
      const apiKey = process.env.OPENAI_API_KEY
      
      if (!apiKey) {
        return {
          name: 'ai-service',
          status: HealthStatus.DEGRADED,
          message: 'OpenAI API key not configured - using fallback content',
          lastChecked: new Date().toISOString()
        }
      }

      // In production, we could make a lightweight API call to verify connectivity
      // For now, just check configuration
      
      return {
        name: 'ai-service',
        status: HealthStatus.HEALTHY,
        message: 'AI service configured',
        responseTime: Date.now() - startTime,
        lastChecked: new Date().toISOString()
      }
    } catch (error) {
      logger.error('AI service health check failed', error as Error, { service: 'health-check' })
      
      return {
        name: 'ai-service',
        status: HealthStatus.DEGRADED,
        message: 'AI service unavailable - using fallback content',
        lastChecked: new Date().toISOString()
      }
    }
  }

  /**
   * Check Stripe payment service
   */
  async checkPaymentService(): Promise<ComponentHealth> {
    try {
      const stripeKey = process.env.STRIPE_SECRET_KEY
      
      if (!stripeKey) {
        return {
          name: 'payment-service',
          status: HealthStatus.UNHEALTHY,
          message: 'Stripe API key not configured',
          lastChecked: new Date().toISOString()
        }
      }

      // In production, we could verify Stripe connectivity
      // For now, just check configuration
      
      return {
        name: 'payment-service',
        status: HealthStatus.HEALTHY,
        message: 'Payment service configured',
        lastChecked: new Date().toISOString()
      }
    } catch (error) {
      logger.error('Payment service health check failed', error as Error, { service: 'health-check' })
      
      return {
        name: 'payment-service',
        status: HealthStatus.UNHEALTHY,
        message: `Payment service check failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
        lastChecked: new Date().toISOString()
      }
    }
  }

  /**
   * Check Google Play publication service
   */
  async checkPublicationService(): Promise<ComponentHealth> {
    try {
      // Check if Google service account credentials are configured
      const credentials = process.env.GOOGLE_SERVICE_ACCOUNT_KEY
      
      if (!credentials) {
        return {
          name: 'publication-service',
          status: HealthStatus.DEGRADED,
          message: 'Google Play credentials not configured - publication unavailable',
          lastChecked: new Date().toISOString()
        }
      }

      return {
        name: 'publication-service',
        status: HealthStatus.HEALTHY,
        message: 'Publication service configured',
        lastChecked: new Date().toISOString()
      }
    } catch (error) {
      logger.error('Publication service health check failed', error as Error, { service: 'health-check' })
      
      return {
        name: 'publication-service',
        status: HealthStatus.DEGRADED,
        message: 'Publication service unavailable',
        lastChecked: new Date().toISOString()
      }
    }
  }

  /**
   * Get overall system health
   */
  async getSystemHealth(): Promise<SystemHealth> {
    const components = await Promise.all([
      this.checkDatabase(),
      this.checkBuildPipeline(),
      this.checkAIService(),
      this.checkPaymentService(),
      this.checkPublicationService()
    ])

    // Determine overall status
    let overallStatus = HealthStatus.HEALTHY
    
    if (components.some(c => c.status === HealthStatus.UNHEALTHY)) {
      overallStatus = HealthStatus.UNHEALTHY
    } else if (components.some(c => c.status === HealthStatus.DEGRADED)) {
      overallStatus = HealthStatus.DEGRADED
    }

    // Log critical health issues
    const unhealthyComponents = components.filter(c => c.status === HealthStatus.UNHEALTHY)
    if (unhealthyComponents.length > 0) {
      logger.critical('System health check detected unhealthy components', undefined, {
        service: 'health-check',
        unhealthyComponents: unhealthyComponents.map(c => c.name)
      })
    }

    return {
      status: overallStatus,
      timestamp: new Date().toISOString(),
      components,
      uptime: Math.floor((Date.now() - this.startTime) / 1000) // uptime in seconds
    }
  }

  /**
   * Get uptime in seconds
   */
  getUptime(): number {
    return Math.floor((Date.now() - this.startTime) / 1000)
  }
}

// Export singleton instance
export const healthCheckService = new HealthCheckService()
