// Alerts API endpoint for viewing system alerts
// GET /api/alerts - Returns recent alerts

import { NextRequest, NextResponse } from 'next/server'
import { alertService } from '@/lib/alert-service'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/auth/config'

export async function GET(request: NextRequest) {
  try {
    // Check authentication (only admins should access alerts)
    const session = await getServerSession(authOptions)
    
    if (!session) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      )
    }

    // In production, check if user is admin
    // For now, allow all authenticated users

    const searchParams = request.nextUrl.searchParams
    const limit = parseInt(searchParams.get('limit') || '50', 10)

    const alerts = alertService.getRecentAlerts(limit)

    return NextResponse.json({
      alerts,
      count: alerts.length
    })
  } catch (error) {
    console.error('Error fetching alerts:', error)
    
    return NextResponse.json(
      { error: 'Failed to fetch alerts' },
      { status: 500 }
    )
  }
}
