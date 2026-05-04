import { eventEmitter, emitAppEvent } from '@/lib/events'

describe('Real-time Events System', () => {
  beforeEach(() => {
    // Clear all listeners before each test
    eventEmitter['listeners'].clear()
  })

  describe('Event Emitter', () => {
    it('should subscribe and receive events', () => {
      const userId = 'user-123'
      const appId = 'app-456'
      const events: any[] = []

      // Subscribe to events
      const unsubscribe = eventEmitter.subscribe(userId, (event) => {
        events.push(event)
      })

      // Emit an event
      emitAppEvent('build:started', appId, userId, { buildId: 'build-789' })

      // Verify event was received
      expect(events).toHaveLength(1)
      expect(events[0]).toMatchObject({
        type: 'build:started',
        appId,
        userId,
        data: { buildId: 'build-789' }
      })
      expect(events[0].timestamp).toBeDefined()

      unsubscribe()
    })

    it('should support multiple subscribers for the same user', () => {
      const userId = 'user-123'
      const appId = 'app-456'
      const events1: any[] = []
      const events2: any[] = []

      // Subscribe twice
      const unsubscribe1 = eventEmitter.subscribe(userId, (event) => {
        events1.push(event)
      })
      const unsubscribe2 = eventEmitter.subscribe(userId, (event) => {
        events2.push(event)
      })

      // Emit an event
      emitAppEvent('app:created', appId, userId)

      // Both subscribers should receive the event
      expect(events1).toHaveLength(1)
      expect(events2).toHaveLength(1)

      unsubscribe1()
      unsubscribe2()
    })

    it('should only send events to the correct user', () => {
      const user1 = 'user-123'
      const user2 = 'user-456'
      const appId = 'app-789'
      const events1: any[] = []
      const events2: any[] = []

      // Subscribe both users
      const unsubscribe1 = eventEmitter.subscribe(user1, (event) => {
        events1.push(event)
      })
      const unsubscribe2 = eventEmitter.subscribe(user2, (event) => {
        events2.push(event)
      })

      // Emit event for user1
      emitAppEvent('build:completed', appId, user1)

      // Only user1 should receive the event
      expect(events1).toHaveLength(1)
      expect(events2).toHaveLength(0)

      unsubscribe1()
      unsubscribe2()
    })

    it('should unsubscribe correctly', () => {
      const userId = 'user-123'
      const appId = 'app-456'
      const events: any[] = []

      // Subscribe
      const unsubscribe = eventEmitter.subscribe(userId, (event) => {
        events.push(event)
      })

      // Emit first event
      emitAppEvent('build:started', appId, userId)
      expect(events).toHaveLength(1)

      // Unsubscribe
      unsubscribe()

      // Emit second event
      emitAppEvent('build:completed', appId, userId)

      // Should not receive second event
      expect(events).toHaveLength(1)
    })

    it('should handle all event types', () => {
      const userId = 'user-123'
      const appId = 'app-456'
      const events: any[] = []

      const unsubscribe = eventEmitter.subscribe(userId, (event) => {
        events.push(event)
      })

      // Emit all event types
      emitAppEvent('app:created', appId, userId)
      emitAppEvent('build:started', appId, userId)
      emitAppEvent('build:completed', appId, userId)
      emitAppEvent('build:failed', appId, userId)
      emitAppEvent('publication:started', appId, userId)
      emitAppEvent('publication:completed', appId, userId)

      expect(events).toHaveLength(6)
      expect(events.map(e => e.type)).toEqual([
        'app:created',
        'build:started',
        'build:completed',
        'build:failed',
        'publication:started',
        'publication:completed'
      ])

      unsubscribe()
    })

    it('should include optional data in events', () => {
      const userId = 'user-123'
      const appId = 'app-456'
      const events: any[] = []

      const unsubscribe = eventEmitter.subscribe(userId, (event) => {
        events.push(event)
      })

      // Emit event with data
      emitAppEvent('build:completed', appId, userId, {
        apkUrl: 'https://example.com/app.apk',
        buildDuration: 120
      })

      expect(events[0].data).toEqual({
        apkUrl: 'https://example.com/app.apk',
        buildDuration: 120
      })

      unsubscribe()
    })

    it('should handle errors in listeners gracefully', () => {
      const userId = 'user-123'
      const appId = 'app-456'
      const events: any[] = []

      // Subscribe with a failing listener
      const unsubscribe1 = eventEmitter.subscribe(userId, () => {
        throw new Error('Listener error')
      })

      // Subscribe with a working listener
      const unsubscribe2 = eventEmitter.subscribe(userId, (event) => {
        events.push(event)
      })

      // Emit event - should not throw
      expect(() => {
        emitAppEvent('app:created', appId, userId)
      }).not.toThrow()

      // Working listener should still receive the event
      expect(events).toHaveLength(1)

      unsubscribe1()
      unsubscribe2()
    })

    it('should track listener count correctly', () => {
      const userId = 'user-123'

      expect(eventEmitter.getListenerCount(userId)).toBe(0)

      const unsubscribe1 = eventEmitter.subscribe(userId, () => {})
      expect(eventEmitter.getListenerCount(userId)).toBe(1)

      const unsubscribe2 = eventEmitter.subscribe(userId, () => {})
      expect(eventEmitter.getListenerCount(userId)).toBe(2)

      unsubscribe1()
      expect(eventEmitter.getListenerCount(userId)).toBe(1)

      unsubscribe2()
      expect(eventEmitter.getListenerCount(userId)).toBe(0)
    })
  })
})
