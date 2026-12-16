import {
  describe,
  it,
  expect,
  beforeEach,
  afterEach,
  vi,
} from 'vitest'

import {
  createSubscriptionCheckout,
  getSubscription,
} from '../src/api/subscriptionService'

const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL ||
  'http://localhost:3000/api'
).replace(/\/+$/, '')

const publicId =
  '11111111-1111-4111-8111-111111111111'

const accessToken = 'a'.repeat(64)

const checkoutUrl =
  'https://checkout.stripe.com/example'

const validCheckoutResponse = {
  checkout_url: checkoutUrl,
  subscription_public_id: publicId,
  access_token: accessToken,
}

const validSubscription = {
  public_id: publicId,
  checkout_status: 'pending',
  stripe_status: null,
  amount_cents: 999,
  currency: 'usd',
  billing_interval: 'month',
  interval_count: 1,
  current_period_start: null,
  current_period_end: null,
  cancel_at_period_end: false,
}

const activeSubscription = {
  ...validSubscription,
  checkout_status: 'completed',
  stripe_status: 'active',
  current_period_start: '2026-12-15T12:00:00Z',
  current_period_end: '2027-01-15T12:00:00Z',
}

function mockResponse(body, status = 200) {
  fetch.mockResolvedValue({
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  })
}

beforeEach(() => {
  vi.stubGlobal('fetch', vi.fn())
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('createSubscriptionCheckout', () => {
  it('sends a POST request without customer pricing', async () => {
    mockResponse(validCheckoutResponse, 201)

    await createSubscriptionCheckout()

    expect(fetch).toHaveBeenCalledWith(
      `${API_BASE_URL}/subscriptions/checkout`,
      {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
        },
        body: '{}',
        cache: 'no-store',
        redirect: 'error',
      }
    )
  })

  it('returns checkout and subscription credentials', async () => {
    mockResponse(validCheckoutResponse, 201)

    await expect(
      createSubscriptionCheckout()
    ).resolves.toEqual({
      checkoutUrl,
      publicId,
      accessToken,
    })
  })

  it('handles network failures', async () => {
    fetch.mockRejectedValue(
      new Error('Network error')
    )

    await expect(
      createSubscriptionCheckout()
    ).rejects.toThrow(
      'Unable to connect to the subscription service.'
    )
  })

  it('handles HTTP failures', async () => {
    mockResponse({}, 503)

    await expect(
      createSubscriptionCheckout()
    ).rejects.toThrow(
      'Unable to start membership checkout.'
    )
  })

  it('rejects invalid JSON', async () => {
    fetch.mockResolvedValue({
      ok: true,
      status: 201,
      json: async () => {
        throw new SyntaxError('Invalid JSON')
      },
    })

    await expect(
      createSubscriptionCheckout()
    ).rejects.toThrow(
      'Invalid subscription checkout response.'
    )
  })

  it('rejects a missing checkout URL', async () => {
    mockResponse({
      ...validCheckoutResponse,
      checkout_url: undefined,
    })

    await expect(
      createSubscriptionCheckout()
    ).rejects.toThrow(
      'Invalid subscription checkout response.'
    )
  })

  it.each([
    'invalid-url',
    'https://example.com/checkout',
    'http://checkout.stripe.com/example',
    'https://checkout.stripe.com.example.com/',
    'https://user:password@checkout.stripe.com/',
    'javascript:alert(1)',
  ])('rejects an unsafe checkout URL: %s', async (url) => {
    mockResponse({
      ...validCheckoutResponse,
      checkout_url: url,
    })

    await expect(
      createSubscriptionCheckout()
    ).rejects.toThrow(
      'Invalid subscription checkout URL.'
    )
  })

  it('rejects an invalid subscription public identifier', async () => {
    mockResponse({
      ...validCheckoutResponse,
      subscription_public_id: 'invalid',
    })

    await expect(
      createSubscriptionCheckout()
    ).rejects.toThrow(
      'Invalid subscription access credentials.'
    )
  })

  it('rejects an invalid subscription access token', async () => {
    mockResponse({
      ...validCheckoutResponse,
      access_token: 'invalid',
    })

    await expect(
      createSubscriptionCheckout()
    ).rejects.toThrow(
      'Invalid subscription access credentials.'
    )
  })
})

describe('getSubscription', () => {
  it('returns a pending subscription', async () => {
    mockResponse(validSubscription)

    await expect(
      getSubscription(publicId, accessToken)
    ).resolves.toEqual(validSubscription)
  })

  it('returns an active subscription with billing periods', async () => {
    mockResponse(activeSubscription)

    await expect(
      getSubscription(publicId, accessToken)
    ).resolves.toEqual(activeSubscription)
  })

  it('sends an authorized GET request', async () => {
    mockResponse(validSubscription)

    await getSubscription(publicId, accessToken)

    expect(fetch).toHaveBeenCalledWith(
      `${API_BASE_URL}/subscriptions/${publicId}`,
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
  })

  it('rejects invalid public identifiers without making a request', async () => {
    await expect(
      getSubscription('invalid', accessToken)
    ).rejects.toThrow(
      'Subscription access credentials are unavailable.'
    )

    expect(fetch).not.toHaveBeenCalled()
  })

  it('rejects invalid access tokens without making a request', async () => {
    await expect(
      getSubscription(publicId, 'invalid')
    ).rejects.toThrow(
      'Subscription access credentials are unavailable.'
    )

    expect(fetch).not.toHaveBeenCalled()
  })

  it('handles missing or inaccessible subscriptions', async () => {
    mockResponse({}, 404)

    await expect(
      getSubscription(publicId, accessToken)
    ).rejects.toThrow(
      'Subscription not found or access unavailable.'
    )
  })

  it('handles server errors', async () => {
    mockResponse({}, 500)

    await expect(
      getSubscription(publicId, accessToken)
    ).rejects.toThrow(
      'Unable to retrieve your subscription.'
    )
  })

  it('handles network failures', async () => {
    fetch.mockRejectedValue(
      new Error('Network error')
    )

    await expect(
      getSubscription(publicId, accessToken)
    ).rejects.toThrow(
      'Unable to connect to the subscription service.'
    )
  })

  it('handles invalid JSON', async () => {
    fetch.mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => {
        throw new SyntaxError('Invalid JSON')
      },
    })

    await expect(
      getSubscription(publicId, accessToken)
    ).rejects.toThrow(
      'Invalid subscription response.'
    )
  })

  it.each([
    ['null response', null],
    [
      'mismatched public identifier',
      {
        ...validSubscription,
        public_id:
          '22222222-2222-4222-8222-222222222222',
      },
    ],
    [
      'invalid checkout status',
      { ...validSubscription, checkout_status: 'unknown' },
    ],
    [
      'invalid Stripe status',
      { ...validSubscription, stripe_status: 'unknown' },
    ],
    [
      'completed checkout without Stripe status',
      { ...validSubscription, checkout_status: 'completed' },
    ],
    [
      'invalid membership amount',
      { ...validSubscription, amount_cents: 1 },
    ],
    [
      'invalid currency',
      { ...validSubscription, currency: 'eur' },
    ],
    [
      'invalid billing interval',
      { ...validSubscription, billing_interval: 'year' },
    ],
    [
      'invalid interval count',
      { ...validSubscription, interval_count: 2 },
    ],
    [
      'invalid cancellation flag',
      { ...validSubscription, cancel_at_period_end: 'true' },
    ],
    [
      'reversed billing period',
      {
        ...activeSubscription,
        current_period_end: '2025-01-15T12:00:00Z',
      },
    ],
    [
      'incomplete billing period',
      {
        ...activeSubscription,
        current_period_end: null,
      },
    ],
  ])('rejects %s', async (_, body) => {
    mockResponse(body)

    await expect(
      getSubscription(publicId, accessToken)
    ).rejects.toThrow(
      'Invalid subscription response.'
    )
  })
})
