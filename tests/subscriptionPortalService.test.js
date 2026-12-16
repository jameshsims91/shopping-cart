import {
  afterEach,
  beforeEach,
  describe,
  expect,
  test,
  vi,
} from 'vitest'

const PUBLIC_ID = '123e4567-e89b-12d3-a456-426614174000'
const ACCESS_TOKEN = 'a'.repeat(64)

const API_BASE_URL = 'http://127.0.0.1:3000/api'

const PORTAL_URL =
  'https://billing.stripe.com/p/session/test_example'

describe('createSubscriptionPortal', () => {
  let fetchMock
  let createSubscriptionPortal

  beforeEach(async () => {
    vi.resetModules()

    vi.stubEnv('VITE_API_BASE_URL', API_BASE_URL)

    fetchMock = vi.fn()

    vi.stubGlobal('fetch', fetchMock)

    const service = await import(
      '../src/api/subscriptionService'
    )

    createSubscriptionPortal = service.createSubscriptionPortal
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    vi.unstubAllEnvs()
    vi.restoreAllMocks()
  })

  function mockResponse(status, body) {
    fetchMock.mockResolvedValue({
      ok: status >= 200 && status < 300,
      status,
      json: vi.fn().mockResolvedValue(body),
    })
  }

  test('creates an authorized subscription portal session', async () => {
    mockResponse(201, {
      portal_url: PORTAL_URL,
    })

    const result = await createSubscriptionPortal(
      PUBLIC_ID,
      ACCESS_TOKEN,
    )

    expect(result).toBe(PORTAL_URL)

    expect(fetchMock).toHaveBeenCalledExactlyOnceWith(
      `${API_BASE_URL}/subscriptions/${PUBLIC_ID}/portal`,
      {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          Authorization: `Bearer ${ACCESS_TOKEN}`,
        },
        cache: 'no-store',
        redirect: 'error',
      },
    )
  })

  test.each([
    ['missing public ID', '', ACCESS_TOKEN],
    ['invalid public ID', 'invalid', ACCESS_TOKEN],
    ['missing access token', PUBLIC_ID, ''],
    ['invalid access token', PUBLIC_ID, 'invalid'],
  ])('rejects credentials with %s', async (
    _description,
    publicId,
    accessToken,
  ) => {
    await expect(
      createSubscriptionPortal(publicId, accessToken),
    ).rejects.toThrow('Subscription access is unavailable.')

    expect(fetchMock).not.toHaveBeenCalled()
  })

  test.each([
    [404, 'Subscription access is unavailable.'],
    [
      422,
      'This subscription is not eligible for membership management.',
    ],
    [
      503,
      'The subscription portal is currently unavailable.',
    ],
    [
      502,
      'Unable to open the subscription portal. Please try again.',
    ],
    [
      500,
      'Unable to open the subscription portal. Please try again.',
    ],
  ])('handles HTTP status %i', async (status, message) => {
    mockResponse(status, {
      error: 'Internal server information',
    })

    await expect(
      createSubscriptionPortal(PUBLIC_ID, ACCESS_TOKEN),
    ).rejects.toThrow(message)
  })

  test('handles network failures', async () => {
    fetchMock.mockRejectedValue(
      new TypeError('Failed to fetch'),
    )

    await expect(
      createSubscriptionPortal(PUBLIC_ID, ACCESS_TOKEN),
    ).rejects.toThrow(
      'Unable to connect to the subscription service. Please try again.',
    )
  })

  test('rejects an unexpected successful HTTP status', async () => {
    mockResponse(200, {
      portal_url: PORTAL_URL,
    })

    await expect(
      createSubscriptionPortal(PUBLIC_ID, ACCESS_TOKEN),
    ).rejects.toThrow(
      'Unable to open the subscription portal. Please try again.',
    )
  })

  test('handles malformed JSON responses', async () => {
    fetchMock.mockResolvedValue({
      ok: true,
      status: 201,
      json: vi.fn().mockRejectedValue(
        new SyntaxError('Invalid JSON'),
      ),
    })

    await expect(
      createSubscriptionPortal(PUBLIC_ID, ACCESS_TOKEN),
    ).rejects.toThrow(
      'Invalid subscription portal response.',
    )
  })

  test.each([
    null,
    {},
    { portal_url: null },
    { portal_url: '' },
    { portal_url: 123 },
  ])('rejects an invalid response body: %j', async (body) => {
    mockResponse(201, body)

    await expect(
      createSubscriptionPortal(PUBLIC_ID, ACCESS_TOKEN),
    ).rejects.toThrow(
      'Invalid subscription portal response.',
    )
  })

  test.each([
    'not-a-url',
    '/portal',
    'http://billing.stripe.com/p/session/example',
    'https://example.com/portal',
    'https://checkout.stripe.com/portal',
    'https://billing.stripe.com.example.com/portal',
    'https://billing.stripe.com:8443/portal',
    'https://user:password@billing.stripe.com/portal',
    'javascript:alert(1)',
  ])('rejects an unsafe portal URL: %s', async (url) => {
    mockResponse(201, {
      portal_url: url,
    })

    await expect(
      createSubscriptionPortal(PUBLIC_ID, ACCESS_TOKEN),
    ).rejects.toThrow('Invalid subscription portal URL.')
  })

  test('returns only the validated portal URL', async () => {
    mockResponse(201, {
      portal_url: PORTAL_URL,
      customer_id: 'cus_example',
      subscription_id: 'sub_example',
    })

    const result = await createSubscriptionPortal(
      PUBLIC_ID,
      ACCESS_TOKEN,
    )

    expect(result).toBe(PORTAL_URL)
  })
})
