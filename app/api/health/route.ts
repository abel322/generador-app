// Health check endpoint for monitoring system status
// GET /api/health - Returns overall system health
// GET /api/health?detailed=true - Returns detailed component health

import { NextRequest, NextResponse } from 'next/server'
import { healthCheckService, HealthStatus } from '@/lib/health-check'
import { appOrchestrator } from '@/services/app-orchestrator'
import { logger } from '@/lib/logger'

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams
    const detailed = searchParams.get('detailed') === 'true'

    // Get health from both sources
    const [systemHealth, orchestratorHealth] = await Promise.all([
      healthCheckService.getSystemHealth(),
      appOrchestrator.getSystemHealth()
    ])

    // Merge health statuses
    const combinedHealth = {
      ...systemHealth,
      orchestrator: orchestratorHealth
    }

    // Determine overall status (most severe wins)
    let overallStatus = systemHealth.status
    if (orchestratorHealth.status === 'unhealthy' || systemHealth.status === HealthStatus.UNHEALTHY) {
      overallStatus = HealthStatus.UNHEALTHY
    } else if (orchestratorHealth.status === 'degraded' || systemHealth.status === HealthStatus.DEGRADED) {
      overallStatus = HealthStatus.DEGRADED
    }

    // Return appropriate HTTP status code based on health
    let statusCode = 200
    if (overallStatus === HealthStatus.DEGRADED) {
      statusCode = 200 // Still operational but degraded
    } else if (overallStatus === HealthStatus.UNHEALTHY) {
      statusCode = 503 // Service unavailable
    }

    // Return simplified response if not detailed
    if (!detailed) {
      return NextResponse.json(
        {
          status: overallStatus,
          timestamp: systemHealth.timestamp,
          uptime: systemHealth.uptime,
          orchestratorStatus: orchestratorHealth.status
        },
        { status: statusCode }
      )
    }

    // Return full health report
    return NextResponse.json(combinedHealth, { status: statusCode })
  } catch (error) {
    logger.critical('Health check endpoint failed', error as Error, {
      service: 'health-check-api'
    })

    return NextResponse.json(
      {
        status: HealthStatus.UNHEALTHY,
        timestamp: new Date().toISOString(),
        error: 'Health check failed'
      },
      { status: 503 }
    )
  }
}
