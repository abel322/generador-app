# Real-Time Updates Flow Diagram

## System Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                         Browser (Client)                         │
├─────────────────────────────────────────────────────────────────┤
│                                                                   │
│  ┌──────────────────────────────────────────────────────────┐  │
│  │           DashboardClient Component                       │  │
│  │  - Manages app state                                      │  │
│  │  - Updates UI on events                                   │  │
│  │  - Recalculates metrics                                   │  │
│  └────────────────────┬─────────────────────────────────────┘  │
│                       │                                          │
│                       │ uses                                     │
│                       ▼                                          │
│  ┌──────────────────────────────────────────────────────────┐  │
│  │        useRealtimeUpdates Hook                            │  │
│  │  - Establishes SSE connection                             │  │
│  │  - Handles reconnection                                   │  │
│  │  - Dispatches events to callbacks                         │  │
│  └────────────────────┬─────────────────────────────────────┘  │
│                       │                                          │
└───────────────────────┼──────────────────────────────────────────┘
                        │
                        │ EventSource
                        │ GET /api/events
                        │
┌───────────────────────▼──────────────────────────────────────────┐
│                    Next.js Server                                 │
├───────────────────────────────────────────────────────────────────┤
│                                                                   │
│  ┌──────────────────────────────────────────────────────────┐  │
│  │         /api/events Route Handler                         │  │
│  │  - Authenticates user                                     │  │
│  │  - Creates SSE stream                                     │  │
│  │  - Subscribes to events                                   │  │
│  │  - Sends heartbeats                                       │  │
│  └────────────────────┬─────────────────────────────────────┘  │
│                       │                                          │
│                       │ subscribes                               │
│                       ▼                                          │
│  ┌──────────────────────────────────────────────────────────┐  │
│  │           Event Emitter (lib/events.ts)                   │  │
│  │  - Manages subscriptions per user                         │  │
│  │  - Delivers events to subscribers                         │  │
│  │  - Handles cleanup                                        │  │
│  └────────────────────▲─────────────────────────────────────┘  │
│                       │                                          │
│                       │ emits events                             │
│                       │                                          │
│  ┌────────────────────┴─────────────────────────────────────┐  │
│  │                    Services                               │  │
│  │  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐   │  │
│  │  │ App Generator│  │Build Pipeline│  │ Publication  │   │  │
│  │  │   Service    │  │   Service    │  │   Service    │   │  │
│  │  └──────────────┘  └──────────────┘  └──────────────┘   │  │
│  └──────────────────────────────────────────────────────────┘  │
│                                                                   │
└───────────────────────────────────────────────────────────────────┘
```

## Event Flow Example: Build Process

```
1. User creates app
   │
   ├─> App Generator Service
   │   └─> emitAppEvent('app:created', appId, userId)
   │
   ├─> Event Emitter
   │   └─> Delivers to user's SSE connection
   │
   ├─> /api/events endpoint
   │   └─> Sends SSE message to browser
   │
   ├─> useRealtimeUpdates hook
   │   └─> Calls onAppCreated callback
   │
   └─> DashboardClient
       └─> Adds new app to list
       └─> Updates UI

2. Build starts
   │
   ├─> Build Pipeline Service
   │   └─> emitAppEvent('build:started', appId, userId)
   │
   ├─> Event Emitter → SSE → Hook → Component
   │
   └─> DashboardClient
       └─> Updates app status to 'building'
       └─> UI shows "Compilando..."

3. Build completes
   │
   ├─> Build Pipeline Service
   │   └─> emitAppEvent('build:completed', appId, userId, { apkUrl })
   │
   ├─> Event Emitter → SSE → Hook → Component
   │
   └─> DashboardClient
       └─> Updates app status to 'ready'
       └─> UI shows "Lista"
```

## Connection Lifecycle

```
┌─────────────────────────────────────────────────────────────┐
│                    Connection Lifecycle                      │
└─────────────────────────────────────────────────────────────┘

1. Component Mount
   │
   ├─> useRealtimeUpdates hook initializes
   │
   ├─> Creates EventSource('/api/events')
   │
   └─> Server authenticates and establishes SSE connection

2. Active Connection
   │
   ├─> Server sends heartbeat every 30s
   │   └─> data: {"type":"heartbeat","timestamp":...}
   │
   ├─> Services emit events
   │   └─> data: {"type":"build:completed","appId":"..."}
   │
   └─> Client receives and processes events

3. Connection Error
   │
   ├─> EventSource fires 'error' event
   │
   ├─> Hook closes connection
   │
   ├─> Waits with exponential backoff
   │   └─> Attempt 1: 1s
   │   └─> Attempt 2: 2s
   │   └─> Attempt 3: 4s
   │   └─> Attempt 4: 8s
   │   └─> Attempt 5+: 30s (max)
   │
   └─> Reconnects automatically

4. Component Unmount
   │
   ├─> Hook cleanup function runs
   │
   ├─> Closes EventSource
   │
   ├─> Clears reconnection timeout
   │
   └─> Server detects disconnect and cleans up subscription
```

## Data Flow

```
Service Layer
    │
    │ emitAppEvent(type, appId, userId, data)
    ▼
Event Emitter
    │
    │ Finds subscribers for userId
    ▼
SSE Endpoint
    │
    │ Formats as SSE message
    │ data: {"type":"...","appId":"...","userId":"...","data":{...}}
    ▼
Network (HTTP/1.1 or HTTP/2)
    │
    │ Persistent connection
    ▼
EventSource API (Browser)
    │
    │ Parses SSE message
    ▼
useRealtimeUpdates Hook
    │
    │ Routes to appropriate callback
    ▼
DashboardClient Component
    │
    │ Updates state
    ▼
React Re-render
    │
    │ Updates DOM
    ▼
User sees updated UI
```

## Security Model

```
┌─────────────────────────────────────────────────────────────┐
│                      Security Layers                         │
└─────────────────────────────────────────────────────────────┘

1. Authentication
   │
   ├─> SSE endpoint checks session
   │   └─> getCurrentSession()
   │
   └─> Rejects unauthenticated requests (401)

2. User Isolation
   │
   ├─> Events are scoped by userId
   │
   ├─> Event Emitter only delivers to matching userId
   │
   └─> Users only receive their own events

3. Data Validation
   │
   ├─> Services validate appId belongs to userId
   │
   └─> No cross-user data leakage

4. Connection Security
   │
   ├─> HTTPS in production
   │
   └─> Session-based authentication
```

## Performance Characteristics

```
┌─────────────────────────────────────────────────────────────┐
│                    Performance Metrics                       │
└─────────────────────────────────────────────────────────────┘

Connection Overhead:
  - Initial: ~1KB (HTTP headers + handshake)
  - Heartbeat: ~50 bytes every 30s
  - Event: ~100-500 bytes (depends on data)

Latency:
  - Event emission to UI update: <100ms
  - Includes: emit → deliver → network → parse → render

Memory Usage:
  - Server: ~1KB per active connection
  - Client: ~2KB (EventSource + hook state)

Scalability:
  - Single server: 1000+ concurrent connections
  - With Redis pub/sub: Unlimited (horizontal scaling)

Network:
  - Bandwidth: ~2KB/minute per connection (heartbeats)
  - Protocol: HTTP/1.1 or HTTP/2
  - Compression: Supported (gzip/brotli)
```
