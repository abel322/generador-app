import { NextRequest, NextResponse } from 'next/server'
import { BuildPipelineService } from '@/services/build-pipeline'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/auth/config'
import { prisma } from '@/lib/prisma'

const buildService = new BuildPipelineService()

/**
 * GET /api/builds/[buildId]
 * Get build status
 */
export async function GET(
  request: NextRequest,
  { params }: { params: { buildId: string } }
) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.email) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const buildId = params.buildId

    // Get build details
    const build = await prisma.build.findUnique({
      where: { id: buildId },
      include: {
        app: {
          include: {
            user: true
          }
        }
      }
    })

    if (!build) {
      return NextResponse.json({ error: 'Build not found' }, { status: 404 })
    }

    // Verify user owns this build
    if (build.app.user.email !== session.user.email) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    return NextResponse.json({
      id: build.id,
      appId: build.appId,
      status: build.status,
      buildLog: build.buildLog,
      apkUrl: build.apkUrl,
      apkSize: build.apkSize,
      buildDuration: build.buildDuration,
      errorMessage: build.errorMessage,
      createdAt: build.createdAt,
      completedAt: build.completedAt,
    })
  } catch (error) {
    console.error('Error fetching build:', error)
    return NextResponse.json(
      { error: 'Failed to fetch build' },
      { status: 500 }
    )
  }
}
