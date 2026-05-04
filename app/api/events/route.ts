import { NextRequest } from 'next/server'
import { getCurrentSession } from '@/lib/session'
import { eventEmitter } from '@/lib/events'
import { prisma } from '@/lib/prisma'

export const dynamic = 'force-dynamic'

export async function GET(request: NextRequest) {
  // Check authentication
  const session = await getCurrentSession()
  
  if (!session?.user?.email) {
    return new Response('Unauthorized', { status: 401 })
  }

  // Get user from database
  const user = await prisma.user.findUnique({
    where: { email: session.user.email },
  })

  if (!user) {
    return new Response('User not found', { status: 404 })
  }

  // Create SSE stream
  const encoder = new TextEncoder()
  
  const stream = new ReadableStream({
    start(controller) {
      // Send initial connection message
      const initialMessage = `data: ${JSON.stringify({ type: 'connected', timestamp: Date.now() })}\n\n`
      controller.enqueue(encoder.encode(initialMessage))

      // Subscribe to events for this user
      const unsubscribe = eventEmitter.subscribe(user.id, (event) => {
        const message = `data: ${JSON.stringify(event)}\n\n`
        try {
          controller.enqueue(encoder.encode(message))
        } catch (error) {
          console.error('Error sending SSE message:', error)
        }
      })

      // Send heartbeat every 30 seconds to keep connection alive
      const heartbeatInterval = setInterval(() => {
        try {
          const heartbeat = `data: ${JSON.stringify({ type: 'heartbeat', timestamp: Date.now() })}\n\n`
          controller.enqueue(encoder.encode(heartbeat))
        } catch (error) {
          console.error('Error sending heartbeat:', error)
          clearInterval(heartbeatInterval)
        }
      }, 30000)

      // Cleanup on connection close
      request.signal.addEventListener('abort', () => {
        clearInterval(heartbeatInterval)
        unsubscribe()
        controller.close()
      })
    },
  })

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      'Connection': 'keep-alive',
    },
  })
}
