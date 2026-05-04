import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/auth/config'
import { prisma } from '@/lib/prisma'
import { promises as fs } from 'fs'
import path from 'path'

/**
 * GET /api/builds/[buildId]/download
 * Download APK file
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

    // Check if APK is available
    if (build.status !== 'completed' || !build.apkUrl) {
      return NextResponse.json(
        { error: 'APK not available yet' },
        { status: 404 }
      )
    }

    // Read APK file
    const apkPath = path.join(
      process.cwd(),
      'generatedApps',
      build.appId,
      'apk',
      `${build.appId}.apk`
    )

    const apkBuffer = await fs.readFile(apkPath)

    // Return APK file
    return new NextResponse(apkBuffer, {
      headers: {
        'Content-Type': 'application/vnd.android.package-archive',
        'Content-Disposition': `attachment; filename="${build.app.name}.apk"`,
        'Content-Length': apkBuffer.length.toString(),
      },
    })
  } catch (error) {
    console.error('Error downloading APK:', error)
    return NextResponse.json(
      { error: 'Failed to download APK' },
      { status: 500 }
    )
  }
}
