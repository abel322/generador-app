import { getServerSession } from 'next-auth'
import { authOptions } from '@/auth/config'
import type { Session } from 'next-auth'

/**
 * Session validation utilities
 * Provides server-side session validation and user data access
 */

/**
 * Get the current session on the server side
 * @returns Session object or null if not authenticated
 */
export async function getCurrentSession(): Promise<Session | null> {
  return await getServerSession(authOptions)
}

/**
 * Validate if a session exists and is valid
 * @returns true if session is valid, false otherwise
 */
export async function validateSession(): Promise<boolean> {
  const session = await getCurrentSession()
  return !!session && !!session.user
}

/**
 * Get the current user from session
 * @throws Error if no session exists
 */
export async function requireSession(): Promise<Session> {
  const session = await getCurrentSession()
  
  if (!session || !session.user) {
    throw new Error('Unauthorized: No valid session found')
  }
  
  return session
}

/**
 * Get user ID from current session
 * @returns User ID or null if not authenticated
 */
export async function getCurrentUserId(): Promise<string | null> {
  const session = await getCurrentSession()
  return session?.user?.id || null
}
