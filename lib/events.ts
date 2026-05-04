// Simple event emitter for real-time updates
type EventType = 
  | 'app:created'
  | 'build:started'
  | 'build:completed'
  | 'build:failed'
  | 'publication:started'
  | 'publication:completed'
  | 'publication:failed'

interface AppEvent {
  type: EventType
  appId: string
  userId: string
  data?: any
  timestamp: number
}

type EventListener = (event: AppEvent) => void

class EventEmitter {
  private listeners: Map<string, Set<EventListener>> = new Map()

  subscribe(userId: string, listener: EventListener): () => void {
    if (!this.listeners.has(userId)) {
      this.listeners.set(userId, new Set())
    }
    
    this.listeners.get(userId)!.add(listener)

    // Return unsubscribe function
    return () => {
      const userListeners = this.listeners.get(userId)
      if (userListeners) {
        userListeners.delete(listener)
        if (userListeners.size === 0) {
          this.listeners.delete(userId)
        }
      }
    }
  }

  emit(event: AppEvent): void {
    const userListeners = this.listeners.get(event.userId)
    if (userListeners) {
      userListeners.forEach(listener => {
        try {
          listener(event)
        } catch (error) {
          console.error('Error in event listener:', error)
        }
      })
    }
  }

  getListenerCount(userId: string): number {
    return this.listeners.get(userId)?.size || 0
  }
}

// Global event emitter instance
export const eventEmitter = new EventEmitter()

// Helper function to emit app events
export function emitAppEvent(
  type: EventType,
  appId: string,
  userId: string,
  data?: any
): void {
  eventEmitter.emit({
    type,
    appId,
    userId,
    data,
    timestamp: Date.now(),
  })
}

export type { EventType, AppEvent, EventListener }
