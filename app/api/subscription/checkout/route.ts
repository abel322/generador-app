import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/auth/config'
import { createCheckoutSession, getOrCreateCustomer } from '@/payments/stripe'
import { prisma } from '@/lib/prisma'

/**
 * POST /api/subscription/checkout
 * Create a Stripe checkout session for subscription upgrade
 * Validates: Requirements 2.3, 11.1, 11.2
 */
export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)

    if (!session?.user?.id || !session?.user?.email) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      )
    }

    const body = await request.json()
    const { planId } = body

    // Validate plan
    if (!planId || !['pro', 'premium'].includes(planId)) {
      return NextResponse.json(
        { error: 'Invalid plan ID. Must be "pro" or "premium"' },
        { status: 400 }
      )
    }

    // Get user from database
    const user = await prisma.user.findUnique({
      where: { id: session.user.id }
    })

    if (!user) {
      return NextResponse.json(
        { error: 'User not found' },
        { status: 404 }
      )
    }

    // Create or get Stripe customer
    const customer = await getOrCreateCustomer(
      user.id,
      user.email,
      user.name
    )

    // Update user with Stripe customer ID if not already set
    if (!user.stripeCustomerId) {
      await prisma.user.update({
        where: { id: user.id },
        data: { stripeCustomerId: customer.id }
      })
    }

    // Create checkout session
    const baseUrl = process.env.NEXTAUTH_URL || 'http://localhost:3000'
    const checkoutSession = await createCheckoutSession(
      user.id,
      user.email,
      planId,
      `${baseUrl}/dashboard?success=true`,
      `${baseUrl}/dashboard?canceled=true`
    )

    return NextResponse.json({
      sessionId: checkoutSession.id,
      url: checkoutSession.url
    })
  } catch (error) {
    console.error('Error creating checkout session:', error)
    return NextResponse.json(
      { error: 'Failed to create checkout session' },
      { status: 500 }
    )
  }
}
