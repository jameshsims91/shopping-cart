import { afterEach, describe, expect, test, vi } from 'vitest'
import {
  getProducts,
  getFeaturedProducts,
} from '../src/api/productService'

const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL ||
  'http://localhost:3000/api'
).replace(/\/+$/, '')

const mockProduct = {
  id: 1,
  name: 'Type 75 Mechanical Keyboard',
  slug: 'type-75-mechanical-keyboard',
  price_cents: 12999,
  description: 'A compact mechanical keyboard',
  category: 'Peripherals',
  image_url: '/images/products/type-75-keyboard.webp',
  featured: true,
}

const normalizedProduct = {
  id: 1,
  name: 'Type 75 Mechanical Keyboard',
  slug: 'type-75-mechanical-keyboard',
  price: 129.99,
  priceCents: 12999,
  description: 'A compact mechanical keyboard',
  category: 'Peripherals',
  image: `${import.meta.env.BASE_URL}images/products/type-75-keyboard.webp`,
  featured: true,
}

afterEach(() => {
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
})

describe('getProducts', () => {
  test('fetches and normalizes Rails products', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => [mockProduct],
    })

    vi.stubGlobal('fetch', fetchMock)

    await expect(getProducts()).resolves.toEqual([
      normalizedProduct,
    ])

    expect(fetchMock).toHaveBeenCalledWith(
      `${API_BASE_URL}/products`,
    )
  })

  test('returns an empty array when the API has no products', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => [],
      }),
    )

    await expect(getProducts()).resolves.toEqual([])
  })

  test('throws when the server responds with an HTTP error', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: false,
        status: 500,
      }),
    )

    await expect(getProducts()).rejects.toThrow(
      'Failed to fetch products: 500',
    )
  })

  test('throws when the network request fails', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockRejectedValue(new Error('Network unavailable')),
    )

    await expect(getProducts()).rejects.toThrow(
      'Network unavailable',
    )
  })

  test('throws when the response is not an array', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ product: mockProduct }),
      }),
    )

    await expect(getProducts()).rejects.toThrow(
      'Invalid product data: expected an array',
    )
  })

  test('preserves a false featured flag', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => [
          { ...mockProduct, featured: false },
        ],
      }),
    )

    const products = await getProducts()

    expect(products[0].featured).toBe(false)
  })

  test.each([
    ['/', '/images/products/type-75-keyboard.webp'],
    [
      '/shopping-cart/',
      '/shopping-cart/images/products/type-75-keyboard.webp',
    ],
  ])('resolves image paths using base URL %s', async (base, expected) => {
    vi.stubEnv('BASE_URL', base)

    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => [mockProduct],
      }),
    )

    const products = await getProducts()

    expect(products[0].image).toBe(expected)
  })
})

describe('getFeaturedProducts', () => {
  test('fetches and normalizes featured Rails products', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => [mockProduct],
    })

    vi.stubGlobal('fetch', fetchMock)

    await expect(getFeaturedProducts()).resolves.toEqual([
      normalizedProduct,
    ])

    expect(fetchMock).toHaveBeenCalledWith(
      `${API_BASE_URL}/products/featured`,
    )
  })

  test('returns an empty array when no featured products exist', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => [],
      }),
    )

    await expect(getFeaturedProducts()).resolves.toEqual([])
  })

  test('handles a failed featured product request', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: false,
        status: 503,
      }),
    )

    await expect(getFeaturedProducts()).rejects.toThrow(
      'Failed to fetch products: 503',
    )
  })
})
