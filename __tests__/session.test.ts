/**
 * Session management tests
 * Tests for session validation, user access, and logout functionality
 * 
 * **Validates: Requirements 1.3, 1.4**
 */

import { getCurrentSession, validateSession, requireSession, getCurrentUserId } from '@/lib/session'
import { getServerSession } from 'next-auth'
import type { Session } from 'next-auth'

// Mock next-auth
jest.mock('next-auth', () => ({
  getServerSession: jest.fn(),
}))

const mockGetServerSession = getServerSession as jest.MockedFunction<typeof getServerSession>

describe('Session Management', () => {
  const mockSession: Session = {
    user: {
      id: 'user-123',
      googleId: 'google-123',
      email: 'test@example.com',
      name: 'Test User',
      subscriptionPlan: 'free',
      appLimit: 3,
    },
    expires: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
  }

  beforeEach(() => {
    jest.clearAllMocks()
  })

  describe('getCurrentSession', () => {
    it('should return session when user is authenticated', async () => {
      mockGetServerSession.mockResolvedValue(mockSession)

      const session = await getCurrentSession()

      expect(session).toEqual(mockSession)
      expect(mockGetServerSession).toHaveBeenCalledTimes(1)
    })

    it('should return null when user is not authenticated', async () => {
      mockGetServerSession.mockResolvedValue(null)

      const session = await getCurrentSession()

      expect(session).toBeNull()
    })
  })

  describe('validateSession - Requirement 1.3: Store session data securely', () => {
    it('should return true for valid session', async () => {
      mockGetServerSession.mockResolvedValue(mockSession)

      const isValid = await validateSession()

      expect(isValid).toBe(true)
    })

    it('should return false when session is null', async () => {
      mockGetServerSession.mockResolvedValue(null)

      const isValid = await validateSession()

      expect(isValid).toBe(false)
    })

    it('should return false when session has no user', async () => {
      mockGetServerSession.mockResolvedValue({ 
        expires: mockSession.expires 
      } as Session)

      const isValid = await validateSession()

      expect(isValid).toBe(false)
    })
  })

  describe('requireSession', () => {
    it('should return session when authenticated', async () => {
      mockGetServerSession.mockResolvedValue(mockSession)

      const session = await requireSession()

      expect(session).toEqual(mockSession)
    })

    it('should throw error when not authenticated', async () => {
      mockGetServerSession.mockResolvedValue(null)

      await expect(requireSession()).rejects.toThrow('Unauthorized: No valid session found')
    })

    it('should throw error when session has no user', async () => {
      mockGetServerSession.mockResolvedValue({ 
        expires: mockSession.expires 
      } as Session)

      await expect(requireSession()).rejects.toThrow('Unauthorized: No valid session found')
    })
  })

  describe('getCurrentUserId', () => {
    it('should return user ID when authenticated', async () => {
      mockGetServerSession.mockResolvedValue(mockSession)

      const userId = await getCurrentUserId()

      expect(userId).toBe('user-123')
    })

    it('should return null when not authenticated', async () => {
      mockGetServerSession.mockResolvedValue(null)

      const userId = await getCurrentUserId()

      expect(userId).toBeNull()
    })

    it('should return null when session has no user', async () => {
      mockGetServerSession.mockResolvedValue({ 
        expires: mockSession.expires 
      } as Session)

      const userId = await getCurrentUserId()

      expect(userId).toBeNull()
    })
  })

  describe('Session lifecycle - Requirement 1.4: Invalidate session on logout', () => {
    it('should handle session creation and validation', async () => {
      // Simulate session creation
      mockGetServerSession.mockResolvedValue(mockSession)
      
      const isValid = await validateSession()
      expect(isValid).toBe(true)

      const session = await getCurrentSession()
      expect(session?.user.id).toBe('user-123')
    })

    it('should handle session invalidation', async () => {
      // Simulate session exists
      mockGetServerSession.mockResolvedValue(mockSession)
      let isValid = await validateSession()
      expect(isValid).toBe(true)

      // Simulate logout - session is invalidated
      mockGetServerSession.mockResolvedValue(null)
      isValid = await validateSession()
      expect(isValid).toBe(false)

      const session = await getCurrentSession()
      expect(session).toBeNull()
    })
  })
})
