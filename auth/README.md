# Authentication Setup

This directory contains the NextAuth.js configuration for App Factory Pro.

## Overview

The authentication system uses NextAuth.js v4 with Google OAuth provider and JWT session strategy.

## Files

- `config.ts` - NextAuth configuration with Google OAuth and Prisma integration

## Configuration

### Environment Variables

Required environment variables (see `.env.example`):

```env
NEXTAUTH_URL="http://localhost:3000"
NEXTAUTH_SECRET="your-secret-key-here"
GOOGLE_CLIENT_ID="your-google-client-id"
GOOGLE_CLIENT_SECRET="your-google-client-secret"
```

### Google OAuth Setup

1. Go to [Google Cloud Console](https://console.cloud.google.com/)
2. Create a new project or select existing one
3. Enable Google+ API
4. Create OAuth 2.0 credentials
5. Add authorized redirect URI: `http://localhost:3000/api/auth/callback/google`
6. Copy Client ID and Client Secret to `.env`

## Features

### User Creation on First Login

When a user signs in with Google for the first time, the system automatically:
- Creates a User record in the database
- Stores Google ID, email, name, and avatar
- Sets default subscription plan to "free" with 3 app limit

### Session Management

- Uses JWT strategy for stateless sessions
- Session includes user ID, Google ID, subscription plan, and app limit
- Session data is refreshed from database on each request

### Callbacks

#### signIn Callback
- Validates Google OAuth account
- Creates user in database on first login
- Returns true to allow sign in

#### session Callback
- Fetches latest user data from database
- Enriches session with subscription info
- Returns updated session object

#### jwt Callback
- Stores Google provider account ID in token
- Maintains user identity across requests

## Usage

### In Server Components

```typescript
import { getServerSession } from 'next-auth'
import { authOptions } from '@/auth/config'

export default async function Page() {
  const session = await getServerSession(authOptions)
  
  if (!session) {
    redirect('/login')
  }
  
  return <div>Welcome {session.user.name}</div>
}
```

### In Client Components

```typescript
'use client'
import { useSession } from 'next-auth/react'

export default function Component() {
  const { data: session, status } = useSession()
  
  if (status === 'loading') return <div>Loading...</div>
  if (!session) return <div>Not authenticated</div>
  
  return <div>Welcome {session.user.name}</div>
}
```

### Sign In

```typescript
import { signIn } from 'next-auth/react'

// Redirect to Google OAuth
await signIn('google', { callbackUrl: '/' })
```

### Sign Out

```typescript
import { signOut } from 'next-auth/react'

// Sign out and redirect to home
await signOut({ callbackUrl: '/' })
```

## API Routes

- `GET /api/auth/signin` - Sign in page
- `GET /api/auth/callback/google` - Google OAuth callback
- `GET /api/auth/session` - Get current session
- `POST /api/auth/signout` - Sign out

## Security

- JWT tokens are signed with NEXTAUTH_SECRET
- Sessions expire after 30 days (default)
- Google OAuth tokens are not stored in database
- User passwords are never stored (OAuth only)

## Testing

Run authentication tests:

```bash
npm test -- __tests__/auth.test.ts
```

## Requirements Fulfilled

This implementation satisfies:
- **Requirement 1.1**: Google OAuth authentication
- **Requirement 1.2**: User account creation on first login
- **Requirement 1.3**: Secure session storage (JWT)
- **Requirement 1.4**: Session invalidation on logout
