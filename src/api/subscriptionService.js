import {
  isValidSubscriptionPublicId,
  isValidSubscriptionAccessToken,
} from '../subscriptions/subscriptionCredentials'

const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL ||
  'http://localhost:3000/api'
).replace(/\/+$/, '')

const CHECKOUT_STATUSES = [
  'pending',
  'completed',
  'failed',
  'expired',
]

const STRIPE_STATUSES = [
  'incomplete',
  'incomplete_expired',
  'trialing',
  'active',
  'past_due',
  'canceled',
  'unpaid',
  'paused',
]

function isValidBillingPeriod(start, end) {
  if (start === null && end === null) {
    return true
  }

  if (
    typeof start !== 'string' ||
    typeof end !== 'string'
  ) {
    return false
  }

  const startTime = Date.parse(start)
  const endTime = Date.parse(end)

  return (
    Number.isFinite(startTime) &&
    Number.isFinite(endTime) &&
    endTime > startTime
  )
}

function isValidSubscription(subscription, publicId) {
  return (
    subscription !== null &&
    typeof subscription === 'object' &&
    isValidSubscriptionPublicId(subscription.public_id) &&
    subscription.public_id.toLowerCase() ===
      publicId.toLowerCase() &&
    CHECKOUT_STATUSES.includes(
      subscription.checkout_status
    ) &&
    (
      subscription.stripe_status === null ||
      STRIPE_STATUSES.includes(
        subscription.stripe_status
      )
    ) &&
    (
      subscription.checkout_status !== 'completed' ||
      subscription.stripe_status !== null
    ) &&
    subscription.amount_cents === 999 &&
    subscription.currency === 'usd' &&
    subscription.billing_interval === 'month' &&
    subscription.interval_count === 1 &&
    typeof subscription.cancel_at_period_end === 'boolean' &&
    isValidBillingPeriod(
      subscription.current_period_start,
      subscription.current_period_end
    )
  )
}

export async function createSubscriptionCheckout() {
  let response

  try {
    response = await fetch(
      `${API_BASE_URL}/subscriptions/checkout`,
      {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({}),
        cache: 'no-store',
        redirect: 'error',
      }
    )
  } catch {
    throw new Error(
      'Unable to connect to the subscription service. Please try again.'
    )
  }

  if (!response.ok) {
    throw new Error(
      'Unable to start membership checkout. Please try again.'
    )
  }

  const data = await response.json().catch(() => null)

  if (typeof data?.checkout_url !== 'string') {
    throw new Error('Invalid subscription checkout response.')
  }

  let checkoutUrl

  try {
    checkoutUrl = new URL(data.checkout_url)
  } catch {
    throw new Error('Invalid subscription checkout URL.')
  }

  if (
    checkoutUrl.origin !== 'https://checkout.stripe.com' ||
    checkoutUrl.username ||
    checkoutUrl.password
  ) {
    throw new Error('Invalid subscription checkout URL.')
  }

  if (
    !isValidSubscriptionPublicId(
      data.subscription_public_id
    ) ||
    !isValidSubscriptionAccessToken(data.access_token)
  ) {
    throw new Error(
      'Invalid subscription access credentials.'
    )
  }

  return {
    checkoutUrl: checkoutUrl.href,
    publicId: data.subscription_public_id,
    accessToken: data.access_token,
  }
}

export async function getSubscription(publicId, accessToken) {
  if (
    !isValidSubscriptionPublicId(publicId) ||
    !isValidSubscriptionAccessToken(accessToken)
  ) {
    throw new Error(
      'Subscription access credentials are unavailable.'
    )
  }

  let response

  try {
    response = await fetch(
      `${API_BASE_URL}/subscriptions/${encodeURIComponent(publicId)}`,
      {
        method: 'GET',
        headers: {
          Accept: 'application/json',
          Authorization: `Bearer ${accessToken}`,
        },
        cache: 'no-store',
        redirect: 'error',
      }
    )
  } catch {
    throw new Error(
      'Unable to connect to the subscription service. Please try again.'
    )
  }

  if (response.status === 404) {
    throw new Error(
      'Subscription not found or access unavailable.'
    )
  }

  if (!response.ok) {
    throw new Error(
      'Unable to retrieve your subscription. Please try again.'
    )
  }

  const subscription = await response.json().catch(() => null)

  if (!isValidSubscription(subscription, publicId)) {
    throw new Error('Invalid subscription response.')
  }

  return {
    public_id: subscription.public_id,
    checkout_status: subscription.checkout_status,
    stripe_status: subscription.stripe_status,
    amount_cents: subscription.amount_cents,
    currency: subscription.currency,
    billing_interval: subscription.billing_interval,
    interval_count: subscription.interval_count,
    current_period_start: subscription.current_period_start,
    current_period_end: subscription.current_period_end,
    cancel_at_period_end: subscription.cancel_at_period_end,
  }
}

export async function createSubscriptionPortal(publicId, accessToken) {
  if (
    !isValidSubscriptionPublicId(publicId) ||
    !isValidSubscriptionAccessToken(accessToken)
  ) {
    throw new Error('Subscription access is unavailable.')
  }

  let response

  try {
    response = await fetch(
      `${API_BASE_URL}/subscriptions/${encodeURIComponent(publicId)}/portal`,
      {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          Authorization: `Bearer ${accessToken}`,
        },
        cache: 'no-store',
        redirect: 'error',
      },
    )
  } catch {
    throw new Error(
      'Unable to connect to the subscription service. Please try again.',
    )
  }

  if (response.status === 404) {
    throw new Error('Subscription access is unavailable.')
  }

  if (response.status === 422) {
    throw new Error(
      'This subscription is not eligible for membership management.',
    )
  }

  if (response.status === 503) {
    throw new Error(
      'The subscription portal is currently unavailable.',
    )
  }

  if (!response.ok || response.status !== 201) {
    throw new Error(
      'Unable to open the subscription portal. Please try again.',
    )
  }

  let body

  try {
    body = await response.json()
  } catch {
    throw new Error('Invalid subscription portal response.')
  }

  if (
    typeof body?.portal_url !== 'string' ||
    !body.portal_url.trim()
  ) {
    throw new Error('Invalid subscription portal response.')
  }

  let portalUrl

  try {
    portalUrl = new URL(body.portal_url)
  } catch {
    throw new Error('Invalid subscription portal URL.')
  }

  if (
    portalUrl.origin !== 'https://billing.stripe.com' ||
    portalUrl.username ||
    portalUrl.password
  ) {
    throw new Error('Invalid subscription portal URL.')
  }

  return portalUrl.href
}