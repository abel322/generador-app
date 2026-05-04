import { SubscriptionPlan } from '@prisma/client'
import 'next-auth'

declare module 'next-auth' {
  interface Session {
    user: {
      id: string
      googleId: string
      email: string
      name: string
      image?: string
      subscriptionPlan: SubscriptionPlan
      appLimit: number
    }
  }

  interface User {
    id: string
    googleId: string
    email: string
    name: string
    image?: string
    subscriptionPlan: SubscriptionPlan
    appLimit: number
  }
}

declare module 'next-auth/jwt' {
  interface JWT {
    sub: string
  }
}
