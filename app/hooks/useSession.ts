'use client'

import { useSession as useNextAuthSession } from 'next-auth/react'
import type { Session } from 'next-auth'

/**
 * Custom hook for accessing session data on the client side
 * Wraps next-auth's useSession with typed return values
 */
export function useSession() {
  const { data: session, status } = useNextAuthSession()
  
  return {
    session: session as Session | null,
    user: session?.user || null,
    isAuthenticated: status === 'authenticated',
    isLoading: status === 'loading',
    isUnauthenticated: status === 'unauthenticated',
  }
}
