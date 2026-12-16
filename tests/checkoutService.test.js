import {
  beforeEach,
  afterEach,
  describe,
  test,
  expect,
  vi,
} from 'vitest'

import {
  createCheckoutSession,
} from '../src/api/checkoutService'

const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL ||
  'http://localhost:3000/api'
).replace(/\/+$/, '')

const cartItems = [
  {
    id: 1,
    name: 'Type 75 Mechanical Keyboard',
    price: 129.99,
    priceCents: 12999,
    quantity: 2,
  },
  {
    id: 4,
    name: 'Grid XL Desk Mat',
    price: 34.99,
    priceCents: 3499,
    quantity: 1,
  },
]

const checkoutUrl =
  'https://checkout.stripe.com/example'

  const publicId =
    '11111111-1111-4111-8111-111111111111'

  const accessToken = 'a'.repeat(64)

  const validCheckoutResponse = {
    checkout_url: checkoutUrl,
    order_public_id: publicId,
    access_token: accessToken,
  }

describe('createCheckoutSession', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn())
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  function mockResponse(data, ok = true) {
    vi.mocked(fetch).mockResolvedValue({
      ok,
      json: async () => data,
    })
  }

  test('sends a POST request to the checkout endpoint', async () => {
    mockResponse(validCheckoutResponse)

    await createCheckoutSession(cartItems)

    expect(fetch).toHaveBeenCalledWith(
      `${API_BASE_URL}/checkout`,
      expect.objectContaining({
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
      })
    )
  })

  test('sends only product IDs and quantities', async () => {
    mockResponse(validCheckoutResponse)

    await createCheckoutSession(cartItems)

    const request = vi.mocked(fetch).mock.calls[0][1]

    expect(JSON.parse(request.body)).toEqual({
      items: [
        { product_id: 1, quantity: 2 },
        { product_id: 4, quantity: 1 },
      ],
    })
  })

  test('returns the checkout URL and order credentials', async () => {
    mockResponse(validCheckoutResponse)

    await expect(
      createCheckoutSession(cartItems)
    ).resolves.toEqual({
      checkoutUrl,
      publicId,
      accessToken,
    })
  })

  test('preserves cart data', async () => {
    mockResponse(validCheckoutResponse)

    const snapshot = JSON.stringify(cartItems)

    await createCheckoutSession(cartItems)

    expect(JSON.stringify(cartItems)).toBe(snapshot)
  })

  test('displays a validation error returned by Rails', async () => {
    mockResponse({
      error: 'Product is unavailable',
    }, false)

    await expect(
      createCheckoutSession(cartItems)
    ).rejects.toThrow('Product is unavailable')
  })

  test('handles HTTP errors without an error message', async () => {
    mockResponse({}, false)

    await expect(
      createCheckoutSession(cartItems)
    ).rejects.toThrow(
      'Unable to start checkout. Please try again.'
    )
  })

  test('handles non JSON HTTP error responses', async () => {
    vi.mocked(fetch).mockResolvedValue({
      ok: false,
      json: async () => {
        throw new SyntaxError('Invalid JSON')
      },
    })

    await expect(
      createCheckoutSession(cartItems)
    ).rejects.toThrow(
      'Unable to start checkout. Please try again.'
    )
  })

  test('provides a friendly network error', async () => {
    vi.mocked(fetch).mockRejectedValue(
      new TypeError('Failed to fetch')
    )

    await expect(
      createCheckoutSession(cartItems)
    ).rejects.toThrow(
      'Unable to connect to the checkout service. Please try again shortly.'
    )
  })

  test('rejects a missing checkout URL', async () => {
    mockResponse({})

    await expect(
      createCheckoutSession(cartItems)
    ).rejects.toThrow('Invalid checkout response.')
  })

  test('rejects a non string checkout URL', async () => {
    mockResponse({ checkout_url: 123 })

    await expect(
      createCheckoutSession(cartItems)
    ).rejects.toThrow('Invalid checkout response.')
  })

  test.each([
    'not-a-url',
    'https://example.com/checkout',
    'http://checkout.stripe.com/example',
    'https://checkout.stripe.com.example.com/',
    'https://user:password@checkout.stripe.com/',
    'javascript:alert(1)',
  ])('rejects an unsafe checkout URL: %s', async (url) => {
    mockResponse({ checkout_url: url })

    await expect(
      createCheckoutSession(cartItems)
    ).rejects.toThrow('Invalid checkout URL.')
  })

    test('rejects a missing public order identifier', async () => {
    mockResponse({
      ...validCheckoutResponse,
      order_public_id: undefined,
    })

    await expect(
      createCheckoutSession(cartItems)
    ).rejects.toThrow('Invalid order access credentials.')
  })

  test('rejects an invalid public order identifier', async () => {
    mockResponse({
      ...validCheckoutResponse,
      order_public_id: 'invalid',
    })

    await expect(
      createCheckoutSession(cartItems)
    ).rejects.toThrow('Invalid order access credentials.')
  })

  test('rejects a missing access token', async () => {
    mockResponse({
      ...validCheckoutResponse,
      access_token: undefined,
    })

    await expect(
      createCheckoutSession(cartItems)
    ).rejects.toThrow('Invalid order access credentials.')
  })

  test('rejects a malformed access token', async () => {
    mockResponse({
      ...validCheckoutResponse,
      access_token: 'invalid',
    })

    await expect(
      createCheckoutSession(cartItems)
    ).rejects.toThrow('Invalid order access credentials.')
  })

  test('handles invalid checkout JSON', async () => {
    vi.mocked(fetch).mockResolvedValue({
      ok: true,
      json: async () => {
        throw new SyntaxError('Invalid JSON')
      },
    })

    await expect(
      createCheckoutSession(cartItems)
    ).rejects.toThrow('Invalid checkout response.')
  })
})
