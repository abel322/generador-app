# Session Management Documentation

## Overview

This module provides secure session management utilities for App Factory Pro, implementing requirements 1.3 (secure session storage) and 1.4 (session invalidation on logout).

## Components

### 1. Middleware (`middleware.ts`)

Next.js middleware that protects authenticated routes automatically.

**Features:**
- Redirects unauthenticated users to `/login`
- Validates JWT tokens on every request
- Protects all routes except public ones (login, API auth routes, static files)

**Configuration:**
```typescript
export const config = {
  matcher: [
    '/((?!login|api/auth|_next|favicon.ico|robots.txt).*)',
  ],
}
```

### 2. Session Utilities (`lib/session.ts`)

Server-side session validation and user data access.

**Functions:**

#### `getCurrentSession()`
Returns the current session or null if not authenticated.
```typescript
const session = await getCurrentSession()
```

#### `validateSession()`
Validates if a session exists and is valid.
```typescript
const isValid = await validateSession()
```

#### `requireSession()`
Gets the current session or throws an error if not authenticated.
```typescript
try {
  const session = await requireSession()
} catch (error) {
  // Handle unauthorized access
}
```

#### `getCurrentUserId()`
Returns the current user ID or null.
```typescript
const userId = await getCurrentUserId()
```

### 3. Custom Hook (`app/hooks/useSession.ts`)

Client-side hook for accessing session data in React components.

**Usage:**
```typescript
'use client'

import { useSession } from '@/app/hooks/useSession'

function MyComponent() {
  const { session, user, isAuthenticated, isLoading } = useSession()
  
  if (isLoading) return <div>Loading...</div>
  if (!isAuthenticated) return <div>Please login</div>
  
  return <div>Welcome {user.name}!</div>
}
```

**Return Values:**
- `session`: Full session object or null
- `user`: User data or null
- `isAuthenticated`: Boolean indicating if user is logged in
- `isLoading`: Boolean indicating if session is being loaded
- `isUnauthenticated`: Boolean indicating if user is not logged in

### 4. Logout Button (`app/components/LogoutButton.tsx`)

Pre-built component for user logout functionality.

**Usage:**
```typescript
import LogoutButton from '@/app/components/LogoutButton'

function Header() {
  return (
    <header>
      <LogoutButton />
    </header>
  )
}
```

**Props:**
- `className`: Optional CSS classes
- `children`: Optional custom button text (default: "Cerrar sesión")

**Features:**
- Automatically hidden when user is not authenticated
- Handles logout and redirects to login page
- Invalidates session on logout (Requirement 1.4)

## Security Features

### 1. Secure Session Storage (Requirement 1.3)

- **JWT Strategy**: Sessions stored as encrypted JWT tokens
- **Server-side Validation**: All session checks happen on the server
- **Automatic Expiration**: Sessions expire based on NextAuth configuration
- **No Client-side Storage**: Sensitive data never stored in localStorage/cookies directly

### 2. Session Invalidation (Requirement 1.4)

- **Complete Logout**: `signOut()` invalidates JWT token
- **Redirect After Logout**: Users redirected to login page
- **Server-side Cleanup**: Session data removed from server state

## Usage Examples

### Protecting API Routes

```typescript
// app/api/apps/route.ts
import { requireSession } from '@/lib/session'

export async function GET() {
  try {
    const session = await requireSession()
    const userId = session.user.id
    
    // Fetch user's apps
    const apps = await prisma.app.findMany({
      where: { userId }
    })
    
    return Response.json(apps)
  } catch (error) {
    return Response.json(
      { error: 'Unauthorized' },
      { status: 401 }
    )
  }
}
```

### Protecting Server Components

```typescript
// app/dashboard/page.tsx
import { requireSession } from '@/lib/session'

export default async function DashboardPage() {
  const session = await requireSession()
  
  return (
    <div>
      <h1>Welcome {session.user.name}</h1>
      <p>Plan: {session.user.subscriptionPlan}</p>
    </div>
  )
}
```

### Client Component with Session

```typescript
'use client'

import { useSession } from '@/app/hooks/useSession'
import LogoutButton from '@/app/components/LogoutButton'

export default function UserProfile() {
  const { user, isLoading, isAuthenticated } = useSession()
  
  if (isLoading) return <div>Loading...</div>
  if (!isAuthenticated) return <div>Not logged in</div>
  
  return (
    <div>
      <h2>{user.name}</h2>
      <p>{user.email}</p>
      <p>Apps remaining: {user.appLimit}</p>
      <LogoutButton />
    </div>
  )
}
```

## Testing

Comprehensive tests are available in `__tests__/session.test.ts`:

- Session creation and validation
- Session invalidation on logout
- User data access
- Error handling for unauthorized access

Run tests:
```bash
npm test -- __tests__/session.test.ts
```

## Requirements Validation

✅ **Requirement 1.3**: Store user session data securely
- JWT tokens encrypted and validated server-side
- No sensitive data in client storage
- Automatic session expiration

✅ **Requirement 1.4**: Invalidate session on logout
- `signOut()` completely invalidates JWT
- Server-side session cleanup
- Redirect to login after logout
