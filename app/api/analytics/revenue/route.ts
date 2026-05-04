import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/auth/config'
import { prisma } from '@/lib/prisma'
import { AdMobIntegrator } from '@/services/admob-integrator'

/**
 * GET /api/analytics/revenue
 * Get estimated AdMob revenue for user's apps
 * Validates: Requirement 8.5 - Display estimated AdMob revenue
 */
export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)

    if (!session?.user?.id) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      )
    }

    // Get all user's apps
    const apps = await prisma.app.findMany({
      where: {
        userId: session.user.id,
        status: {
          in: ['ready', 'published']
        }
      },
      select: {
        id: true,
        name: true,
        status: true,
        estimatedRevenue: true,
        createdAt: true
      }
    })

    const admobIntegrator = new AdMobIntegrator()

    // Calculate estimated revenue for each app
    // In a real implementation, these metrics would come from actual app analytics
    const appsWithRevenue = apps.map(app => {
      // Estimate based on app age and status
      const daysLive = Math.floor(
        (Date.now() - app.createdAt.getTime()) / (1000 * 60 * 60 * 24)
      )
      
      // Conservative estimates for new apps
      const estimatedDAU = Math.min(daysLive * 10, 1000) // Grows 10 users per day, max 1000
      const avgSessionsPerUser = 2
      const avgSessionDuration = 3 // minutes

      const monthlyRevenue = admobIntegrator.estimateRevenue(
        estimatedDAU,
        avgSessionsPerUser,
        avgSessionDuration
      )

      return {
        appId: app.id,
        appName: app.name,
        status: app.status,
        estimatedMonthlyRevenue: Math.round(monthlyRevenue * 100) / 100,
        estimatedDailyRevenue: Math.round((monthlyRevenue / 30) * 100) / 100,
        daysLive,
        estimatedDAU
      }
    })

    // Calculate totals
    const totalMonthlyRevenue = appsWithRevenue.reduce(
      (sum, app) => sum + app.estimatedMonthlyRevenue,
      0
    )

    const totalDailyRevenue = appsWithRevenue.reduce(
      (sum, app) => sum + app.estimatedDailyRevenue,
      0
    )

    return NextResponse.json({
      totalApps: apps.length,
      totalMonthlyRevenue: Math.round(totalMonthlyRevenue * 100) / 100,
      totalDailyRevenue: Math.round(totalDailyRevenue * 100) / 100,
      apps: appsWithRevenue
    })
  } catch (error) {
    console.error('Error fetching revenue analytics:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}
