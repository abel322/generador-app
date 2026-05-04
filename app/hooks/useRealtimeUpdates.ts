'use client'

import { useEffect, useCallback, useRef, useState } from 'react'

interface AppEvent {
  type: string
  appId: string
  userId: string
  data?: any
  timestamp: number
}

type EventHandler = (event: AppEvent) => void

interface UseRealtimeUpdatesOptions {
  onAppCreated?: EventHandler
  onBuildStarted?: EventHandler
  onBuildCompleted?: EventHandler
  onBuildFailed?: EventHandler
  onPublicationStarted?: EventHandler
  onPublicationCompleted?: EventHandler
  onEvent?: EventHandler
}

export function useRealtimeUpdates(options: UseRealtimeUpdatesOptions = {}) {
  const [isConnected, setIsConnected] = useState(false)
  const [lastEvent, setLastEvent] = useState<AppEvent | null>(null)
  const eventSourceRef = useRef<EventSource | null>(null)
  const reconnectTimeoutRef = useRef<NodeJS.Timeout | null>(null)
  const reconnectAttemptsRef = useRef(0)

  const connect = useCallback(() => {
    // Close existing connection
    if (eventSourceRef.current) {
      eventSourceRef.current.close()
    }

    try {
      const eventSource = new EventSource('/api/events')
      eventSourceRef.current = eventSource

      eventSource.onopen = () => {
        setIsConnected(true)
        reconnectAttemptsRef.current = 0
        console.log('SSE connection established')
      }

      eventSource.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data)
          
          // Skip heartbeat and connection messages
          if (data.type === 'heartbeat' || data.type === 'connected') {
            return
          }

          setLastEvent(data)

          // Call specific handlers
          switch (data.type) {
            case 'app:created':
              options.onAppCreated?.(data)
              break
            case 'build:started':
              options.onBuildStarted?.(data)
              break
            case 'build:completed':
              options.onBuildCompleted?.(data)
              break
            case 'build:failed':
              options.onBuildFailed?.(data)
              break
            case 'publication:started':
              options.onPublicationStarted?.(data)
              break
            case 'publication:completed':
              options.onPublicationCompleted?.(data)
              break
          }

          // Call general event handler
          options.onEvent?.(data)
        } catch (error) {
          console.error('Error parsing SSE message:', error)
        }
      }

      eventSource.onerror = () => {
        setIsConnected(false)
        eventSource.close()

        // Exponential backoff for reconnection
        const delay = Math.min(1000 * Math.pow(2, reconnectAttemptsRef.current), 30000)
        reconnectAttemptsRef.current++

        console.log(`SSE connection error. Reconnecting in ${delay}ms...`)

        reconnectTimeoutRef.current = setTimeout(() => {
          connect()
        }, delay)
      }
    } catch (error) {
      console.error('Error creating EventSource:', error)
      setIsConnected(false)
    }
  }, [options])

  useEffect(() => {
    connect()

    return () => {
      if (eventSourceRef.current) {
        eventSourceRef.current.close()
      }
      if (reconnectTimeoutRef.current) {
        clearTimeout(reconnectTimeoutRef.current)
      }
    }
  }, [connect])

  return {
    isConnected,
    lastEvent,
    reconnect: connect,
  }
}
