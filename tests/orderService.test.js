import {
  describe,
  it,
  expect,
  beforeEach,
  afterEach,
  vi,
} from 'vitest'
import { getOrder } from '../src/api/orderService'

const publicId = '11111111-1111-4111-8111-111111111111'
const accessToken = 'a'.repeat(64)

const validOrder = {
  public_id: publicId,
  status: 'pending',
  total_cents: 29497,
  currency: 'usd',
  items: [
    {
      product_name: 'Type 75 Mechanical Keyboard',
      quantity: 2,
      unit_price_cents: 12999,
      subtotal_cents: 25998,
    },
    {
      product_name: 'Grid XL Desk Mat',
      quantity: 1,
      unit_price_cents: 3499,
      subtotal_cents: 3499,
    },
  ],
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

describe('getOrder', () => {
  it('returns authorized order information', async () => {
    mockResponse(validOrder)

    await expect(
      getOrder(publicId, accessToken)
    ).resolves.toEqual(validOrder)
  })

  it('sends an authorized GET request', async () => {
    mockResponse(validOrder)

    await getOrder(publicId, accessToken)

    expect(fetch).toHaveBeenCalledWith(
      expect.stringMatching(
        new RegExp(`/orders/${publicId}$`)
      ),
      {
        method: 'GET',
        headers: {
          Accept: 'application/json',
          Authorization: `Bearer ${accessToken}`,
        },
        cache: 'no-store',
      }
    )
  })

  it('rejects invalid public identifiers', async () => {
    await expect(
      getOrder('invalid', accessToken)
    ).rejects.toThrow(
      'Order access credentials are unavailable.'
    )

    expect(fetch).not.toHaveBeenCalled()
  })

  it('rejects invalid access tokens', async () => {
    await expect(
      getOrder(publicId, 'invalid')
    ).rejects.toThrow(
      'Order access credentials are unavailable.'
    )

    expect(fetch).not.toHaveBeenCalled()
  })

  it('handles inaccessible or nonexistent orders', async () => {
    mockResponse({ error: 'Order not found' }, 404)

    await expect(
      getOrder(publicId, accessToken)
    ).rejects.toThrow(
      'Order not found or access unavailable.'
    )
  })

  it('handles server errors', async () => {
    mockResponse({}, 500)

    await expect(
      getOrder(publicId, accessToken)
    ).rejects.toThrow(
      'Unable to retrieve your order. Please try again.'
    )
  })

  it('handles network failures', async () => {
    fetch.mockRejectedValue(
      new Error('Network error')
    )

    await expect(
      getOrder(publicId, accessToken)
    ).rejects.toThrow(
      'Unable to connect to the order service. Please try again.'
    )
  })

  it('rejects a malformed order response', async () => {
    mockResponse(null)

    await expect(
      getOrder(publicId, accessToken)
    ).rejects.toThrow('Invalid order response.')
  })

  it('rejects an unexpected order identifier', async () => {
    mockResponse({
      ...validOrder,
      public_id: '22222222-2222-4222-8222-222222222222',
    })

    await expect(
      getOrder(publicId, accessToken)
    ).rejects.toThrow('Invalid order response.')
  })

  it('rejects an unsupported order status', async () => {
    mockResponse({
      ...validOrder,
      status: 'unknown',
    })

    await expect(
      getOrder(publicId, accessToken)
    ).rejects.toThrow('Invalid order response.')
  })

  it('rejects an unsupported currency', async () => {
    mockResponse({
      ...validOrder,
      currency: 'eur',
    })

    await expect(
      getOrder(publicId, accessToken)
    ).rejects.toThrow('Invalid order response.')
  })

  it('rejects invalid order totals', async () => {
    mockResponse({
      ...validOrder,
      total_cents: -100,
    })

    await expect(
      getOrder(publicId, accessToken)
    ).rejects.toThrow('Invalid order response.')
  })

  it('rejects an invalid order item collection', async () => {
    mockResponse({
      ...validOrder,
      items: null,
    })

    await expect(
      getOrder(publicId, accessToken)
    ).rejects.toThrow('Invalid order response.')
  })

  it('rejects inconsistent order item subtotals', async () => {
    mockResponse({
      ...validOrder,
      items: [
        {
          ...validOrder.items[0],
          subtotal_cents: 100,
        },
      ],
    })

    await expect(
      getOrder(publicId, accessToken)
    ).rejects.toThrow('Invalid order response.')
  })

  it('rejects an inconsistent aggregate order total', async () => {
    mockResponse({
      ...validOrder,
      total_cents: 100,
    })

    await expect(
      getOrder(publicId, accessToken)
    ).rejects.toThrow('Invalid order response.')
  })

  it('handles invalid JSON responses', async () => {
    fetch.mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => {
        throw new SyntaxError('Invalid JSON')
      },
    })

    await expect(
      getOrder(publicId, accessToken)
    ).rejects.toThrow('Invalid order response.')
  })
})
