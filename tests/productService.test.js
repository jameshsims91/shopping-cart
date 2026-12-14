import { beforeEach, afterEach, describe, expect, test, vi } from 'vitest'
import {
  getProducts,
  getFeaturedProducts,
  getProductBySlug,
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

describe('getProductBySlug', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn())
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  const apiProduct = {
    id: 1,
    name: 'Type 75 Mechanical Keyboard',
    slug: 'type-75-mechanical-keyboard',
    price_cents: 12999,
    description: 'A compact mechanical keyboard',
    category: 'Peripherals',
    image_url: '/images/products/type-75-keyboard.webp',
    featured: true,
  }

  test('retrieves a product using its slug', async () => {
    vi.mocked(fetch).mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => apiProduct,
    })

    await getProductBySlug(apiProduct.slug)

    expect(fetch).toHaveBeenCalledWith(
      expect.stringContaining(
        `/products/${apiProduct.slug}`,
      ),
    )
  })

  test('normalizes individual product data', async () => {
    vi.mocked(fetch).mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => apiProduct,
    })

    const product = await getProductBySlug(
      apiProduct.slug,
    )

    expect(product).toEqual({
      id: 1,
      name: apiProduct.name,
      slug: apiProduct.slug,
      price: 129.99,
      priceCents: 12999,
      description: apiProduct.description,
      category: apiProduct.category,
      image:
        `${import.meta.env.BASE_URL}images/products/type-75-keyboard.webp`,
      featured: true,
    })
  })

  test('returns null when a product does not exist', async () => {
    vi.mocked(fetch).mockResolvedValueOnce({
      ok: false,
      status: 404,
    })

    await expect(
      getProductBySlug('nonexistent-product'),
    ).resolves.toBeNull()
  })

  test('throws an error when the API fails', async () => {
    vi.mocked(fetch).mockResolvedValueOnce({
      ok: false,
      status: 500,
    })

    await expect(
      getProductBySlug(apiProduct.slug),
    ).rejects.toThrow('Failed to fetch product: 500')
  })

  test('rejects invalid product response data', async () => {
    vi.mocked(fetch).mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => [],
    })

    await expect(
      getProductBySlug(apiProduct.slug),
    ).rejects.toThrow(
      'Invalid product data: expected an object',
    )
  })

  test('encodes the product slug in the request URL', async () => {
    vi.mocked(fetch).mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => apiProduct,
    })

    await getProductBySlug('test/product')

    expect(fetch).toHaveBeenCalledWith(
      expect.stringContaining('/products/test%2Fproduct'),
    )
  })
})
