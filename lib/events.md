# Real-Time Events System

This document explains how to use the real-time events system for App Factory Pro.

## Overview

The system uses Server-Sent Events (SSE) to push real-time updates from the server to connected clients. This allows the dashboard to update automatically when app statuses change.

## Architecture

```
Service (Backend) -> Event Emitter -> SSE Endpoint -> Client Hook -> UI Update
```

## Event Types

The system supports the following event types:

- `app:created` - New app was created
- `build:started` - Build process started
- `build:completed` - Build finished successfully
- `build:failed` - Build failed
- `publication:started` - Publication process started
- `publication:completed` - App published successfully

## Backend Usage

### Emitting Events

To emit an event from any service, import and use the `emitAppEvent` function:

```typescript
import { emitAppEvent } from '@/lib/events'

// Example: Emit build started event
emitAppEvent('build:started', appId, userId, {
  buildId: build.id,
  startedAt: new Date().toISOString()
})

// Example: Emit build completed event
emitAppEvent('build:completed', appId, userId, {
  buildId: build.id,
  apkUrl: build.apkUrl,
  completedAt: new Date().toISOString()
})
```

### Integration Example

Here's how to integrate events into a service:

```typescript
import { emitAppEvent } from '@/lib/events'
import { prisma } from '@/lib/prisma'

export async function buildApp(appId: string) {
  const app = await prisma.app.findUnique({ where: { id: appId } })
  
  if (!app) throw new Error('App not found')

  // Emit build started event
  emitAppEvent('build:started', appId, app.userId)

  try {
    // Perform build...
    const result = await performBuild(app)

    // Update database
    await prisma.app.update({
      where: { id: appId },
      data: { status: 'ready' }
    })

    // Emit build completed event
    emitAppEvent('build:completed', appId, app.userId, {
      apkUrl: result.apkUrl
    })
  } catch (error) {
    // Update database
    await prisma.app.update({
      where: { id: appId },
      data: { status: 'build_failed' }
    })

    // Emit build failed event
    emitAppEvent('build:failed', appId, app.userId, {
      error: error.message
    })
  }
}
```

## Frontend Usage

### Using the Hook

The `useRealtimeUpdates` hook automatically connects to the SSE endpoint and handles reconnection:

```typescript
import { useRealtimeUpdates } from '@/app/hooks/useRealtimeUpdates'

function MyComponent() {
  const { isConnected, lastEvent } = useRealtimeUpdates({
    onBuildCompleted: (event) => {
      console.log('Build completed:', event.appId)
      // Update UI, refetch data, etc.
    },
    onBuildFailed: (event) => {
      console.log('Build failed:', event.appId, event.data.error)
      // Show error notification
    }
  })

  return (
    <div>
      {isConnected ? 'Connected' : 'Disconnected'}
    </div>
  )
}
```

### Available Callbacks

- `onAppCreated` - Called when a new app is created
- `onBuildStarted` - Called when build starts
- `onBuildCompleted` - Called when build completes
- `onBuildFailed` - Called when build fails
- `onPublicationStarted` - Called when publication starts
- `onPublicationCompleted` - Called when publication completes
- `onEvent` - Called for all events (generic handler)

## Connection Management

The hook automatically handles:

- Initial connection
- Reconnection with exponential backoff
- Heartbeat messages to keep connection alive
- Cleanup on component unmount

## Testing

To test the real-time system:

1. Open the dashboard in a browser
2. Open browser DevTools -> Network tab
3. Look for the `/api/events` request with type "eventsource"
4. Trigger an event from the backend (e.g., create an app)
5. Watch the event appear in the Network tab and the UI update

## Performance Considerations

- Each user has their own event stream
- Events are only sent to the user who owns the app
- Heartbeat messages are sent every 30 seconds
- Automatic cleanup when connections close
- Exponential backoff prevents connection storms

## Future Enhancements

Potential improvements:

- Add Redis pub/sub for multi-server deployments
- Implement event history/replay
- Add event filtering on the client side
- Support for WebSocket as an alternative transport
