import type { NextAuthOptions } from 'next-auth'
import GoogleProvider from 'next-auth/providers/google'
import { prisma } from '@/lib/prisma'

export const authOptions: NextAuthOptions = {
  providers: [
    GoogleProvider({
      clientId: process.env.GOOGLE_CLIENT_ID || '',
      clientSecret: process.env.GOOGLE_CLIENT_SECRET || '',
    }),
  ],
  callbacks: {
    async signIn({ user, account, profile }) {
      if (!account || !profile) return false
      
      // Create or update user on first login
      if (account.provider === 'google') {
        const existingUser = await prisma.user.findUnique({
          where: { googleId: account.providerAccountId }
        })

        if (!existingUser) {
          await prisma.user.create({
            data: {
              googleId: account.providerAccountId,
              email: user.email!,
              name: user.name || '',
              avatarUrl: user.image,
            }
          })
        }
      }
      
      return true
    },
    async session({ session, token }) {
      if (token.sub) {
        // Fetch user from database to get latest subscription info
        const user = await prisma.user.findUnique({
          where: { googleId: token.sub }
        })
        
        if (user) {
          session.user = {
            ...session.user,
            id: user.id,
            googleId: user.googleId,
            subscriptionPlan: user.subscriptionPlan,
            appLimit: user.appLimit,
          }
        }
      }
      return session
    },
    async jwt({ token, account }) {
      if (account) {
        token.sub = account.providerAccountId
      }
      return token
    },
  },
  session: {
    strategy: 'jwt',
  },
  pages: {
    signIn: '/login',
  },
}
