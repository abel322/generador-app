/**
 * Authentication configuration tests
 * Tests for NextAuth.js setup with Google OAuth
 */

import { authOptions } from '@/auth/config'

describe('Authentication Configuration', () => {
  it('should have Google provider configured', () => {
    expect(authOptions.providers).toHaveLength(1)
    expect(authOptions.providers[0].id).toBe('google')
  })

  it('should use JWT session strategy', () => {
    expect(authOptions.session?.strategy).toBe('jwt')
  })

  it('should have custom sign-in page configured', () => {
    expect(authOptions.pages?.signIn).toBe('/login')
  })

  it('should have required callbacks defined', () => {
    expect(authOptions.callbacks?.signIn).toBeDefined()
    expect(authOptions.callbacks?.session).toBeDefined()
    expect(authOptions.callbacks?.jwt).toBeDefined()
  })

  it('should have environment variables for Google OAuth', () => {
    // This test verifies the configuration expects these env vars
    const provider = authOptions.providers[0] as any
    expect(provider.options.clientId).toBeDefined()
    expect(provider.options.clientSecret).toBeDefined()
  })
})
