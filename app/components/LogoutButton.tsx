'use client'

import { signOut } from 'next-auth/react'
import { useSession } from '@/app/hooks/useSession'

interface LogoutButtonProps {
  className?: string
  children?: React.ReactNode
}

/**
 * Logout button component
 * Handles user logout and session invalidation
 */
export default function LogoutButton({ className, children }: LogoutButtonProps) {
  const { isAuthenticated, isLoading } = useSession()

  const handleLogout = async () => {
    // Sign out and redirect to login page
    await signOut({ 
      callbackUrl: '/login',
      redirect: true 
    })
  }

  // Don't render if not authenticated
  if (!isAuthenticated || isLoading) {
    return null
  }

  return (
    <button
      onClick={handleLogout}
      className={className || 'px-4 py-2 bg-red-600 text-white rounded hover:bg-red-700 transition-colors'}
      type="button"
    >
      {children || 'Cerrar sesión'}
    </button>
  )
}
