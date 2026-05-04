/**
 * Example integrations showing how to emit events from services
 * These are reference implementations for integrating real-time events
 */

import { emitAppEvent } from './events'
import { prisma } from './prisma'

/**
 * Example: App Creation with Events
 */
export async function createAppWithEvents(userId: string, appData: any) {
  // Create the app in database
  const app = await prisma.app.create({
    data: {
      userId,
      name: appData.name,
      packageName: appData.packageName,
      category: appData.category,
      status: 'created',
      config: appData.config,
    },
  })

  // Emit app created event
  emitAppEvent('app:created', app.id, userId, {
    app: {
      id: app.id,
      name: app.name,
      category: app.category,
      status: app.status,
      createdAt: app.createdAt.toISOString(),
      estimatedRevenue: 0,
    },
  })

  return app
}

/**
 * Example: Build Process with Events
 */
export async function buildAppWithEvents(appId: string) {
  const app = await prisma.app.findUnique({ where: { id: appId } })
  
  if (!app) throw new Error('App not found')

  // Update status and emit build started event
  await prisma.app.update({
    where: { id: appId },
    data: { status: 'building' },
  })
  
  emitAppEvent('build:started', appId, app.userId, {
    startedAt: new Date().toISOString(),
  })

  try {
    // Simulate build process
    // In real implementation, this would call the build pipeline
    await new Promise(resolve => setTimeout(resolve, 1000))

    // Update status and emit build completed event
    await prisma.app.update({
      where: { id: appId },
      data: { status: 'ready' },
    })

    emitAppEvent('build:completed', appId, app.userId, {
      completedAt: new Date().toISOString(),
      apkUrl: `https://storage.example.com/${appId}.apk`,
    })
  } catch (error: any) {
    // Update status and emit build failed event
    await prisma.app.update({
      where: { id: appId },
      data: { status: 'build_failed' },
    })

    emitAppEvent('build:failed', appId, app.userId, {
      error: error.message,
      failedAt: new Date().toISOString(),
    })

    throw error
  }
}

/**
 * Example: Publication Process with Events
 */
export async function publishAppWithEvents(appId: string) {
  const app = await prisma.app.findUnique({ where: { id: appId } })
  
  if (!app) throw new Error('App not found')

  // Update status and emit publication started event
  await prisma.app.update({
    where: { id: appId },
    data: { 
      status: 'publishing',
      publicationStatus: 'publishing',
    },
  })
  
  emitAppEvent('publication:started', appId, app.userId, {
    startedAt: new Date().toISOString(),
  })

  try {
    // Simulate publication process
    // In real implementation, this would call the publication service
    await new Promise(resolve => setTimeout(resolve, 2000))

    const playStoreUrl = `https://play.google.com/store/apps/details?id=${app.packageName}`

    // Update status and emit publication completed event
    await prisma.app.update({
      where: { id: appId },
      data: { 
        status: 'published',
        publicationStatus: 'published',
        playStoreUrl,
      },
    })

    emitAppEvent('publication:completed', appId, app.userId, {
      completedAt: new Date().toISOString(),
      playStoreUrl,
    })
  } catch (error: any) {
    // Update status and emit publication failed event
    await prisma.app.update({
      where: { id: appId },
      data: { 
        status: 'publish_failed',
        publicationStatus: 'failed',
      },
    })

    // Note: We don't have a publication:failed event type defined yet
    // This would need to be added to the EventType union in events.ts
    
    throw error
  }
}

/**
 * Example: Batch App Creation with Events
 */
export async function createBatchAppsWithEvents(
  userId: string,
  batchConfig: { count: number; baseConfig: any }
) {
  const apps = []

  for (let i = 0; i < batchConfig.count; i++) {
    const appData = {
      ...batchConfig.baseConfig,
      name: `${batchConfig.baseConfig.name} ${i + 1}`,
      packageName: `${batchConfig.baseConfig.packageName}.${i + 1}`,
    }

    const app = await createAppWithEvents(userId, appData)
    apps.push(app)

    // Optional: Add delay between creations to avoid overwhelming the system
    await new Promise(resolve => setTimeout(resolve, 100))
  }

  return apps
}
