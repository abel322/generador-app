import Stripe from 'stripe'

export const stripe = new Stripe(process.env.STRIPE_SECRET_KEY || '', {
  apiVersion: '2023-10-16',
})

export const SUBSCRIPTION_PLANS = {
  free: {
    name: 'Free',
    price: 0,
    appLimit: 3,
    features: ['3 apps', 'Basic support'],
  },
  pro: {
    name: 'Pro',
    price: 10,
    priceId: process.env.STRIPE_PRICE_ID_PRO,
    appLimit: 20,
    features: ['20 apps', 'Batch generation', 'Priority support'],
  },
  premium: {
    name: 'Premium',
    price: 29,
    priceId: process.env.STRIPE_PRICE_ID_PREMIUM,
    appLimit: -1, // unlimited
    features: ['Unlimited apps', 'Batch generation', 'Premium support', 'Custom branding'],
  },
}

/**
 * Create a Stripe checkout session for subscription upgrade
 * Validates: Requirement 11.2
 */
export async function createCheckoutSession(
  userId: string,
  userEmail: string,
  planId: 'pro' | 'premium',
  successUrl: string,
  cancelUrl: string
): Promise<Stripe.Checkout.Session> {
  const plan = SUBSCRIPTION_PLANS[planId]
  
  if (!plan.priceId) {
    throw new Error(`Price ID not configured for plan: ${planId}`)
  }

  const session = await stripe.checkout.sessions.create({
    mode: 'subscription',
    payment_method_types: ['card'],
    line_items: [
      {
        price: plan.priceId,
        quantity: 1,
      },
    ],
    customer_email: userEmail,
    client_reference_id: userId,
    metadata: {
      userId,
      planId,
    },
    success_url: successUrl,
    cancel_url: cancelUrl,
    subscription_data: {
      metadata: {
        userId,
        planId,
      },
    },
  })

  return session
}

/**
 * Create or retrieve a Stripe customer
 * Validates: Requirement 11.1
 */
export async function getOrCreateCustomer(
  userId: string,
  email: string,
  name: string
): Promise<Stripe.Customer> {
  // Search for existing customer by email
  const existingCustomers = await stripe.customers.list({
    email,
    limit: 1,
  })

  if (existingCustomers.data.length > 0) {
    return existingCustomers.data[0]
  }

  // Create new customer
  const customer = await stripe.customers.create({
    email,
    name,
    metadata: {
      userId,
    },
  })

  return customer
}

/**
 * Cancel a subscription
 * Validates: Requirement 11.5
 */
export async function cancelSubscription(
  subscriptionId: string
): Promise<Stripe.Subscription> {
  const subscription = await stripe.subscriptions.cancel(subscriptionId)
  return subscription
}

/**
 * Retrieve subscription details
 */
export async function getSubscription(
  subscriptionId: string
): Promise<Stripe.Subscription> {
  const subscription = await stripe.subscriptions.retrieve(subscriptionId)
  return subscription
}

/**
 * Construct webhook event from request
 * Validates: Requirement 11.3
 */
export function constructWebhookEvent(
  payload: string | Buffer,
  signature: string
): Stripe.Event {
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET

  if (!webhookSecret) {
    throw new Error('STRIPE_WEBHOOK_SECRET is not configured')
  }

  try {
    const event = stripe.webhooks.constructEvent(
      payload,
      signature,
      webhookSecret
    )
    return event
  } catch (error) {
    throw new Error(`Webhook signature verification failed: ${error}`)
  }
}
