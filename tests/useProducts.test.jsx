import { renderHook, waitFor, act } from '@testing-library/react'
import { afterEach, describe, expect, test, vi } from 'vitest'
import {
  getProducts,
  getFeaturedProducts,
} from '../src/api/productService'
import { useProducts } from '../src/useProducts'

vi.mock('../src/api/productService', () => ({
  getProducts: vi.fn(),
  getFeaturedProducts: vi.fn(),
}))

afterEach(() => {
  vi.resetAllMocks()
})

const mockProducts = [
  {
    id: 1,
    name: 'Type 75 Mechanical Keyboard',
    slug: 'type-75-mechanical-keyboard',
    price: 129.99,
    priceCents: 12999,
    image: '/images/products/type-75-keyboard.webp',
    featured: true,
  },
  {
    id: 2,
    name: 'Precision Wireless Mouse',
    slug: 'precision-wireless-mouse',
    price: 69.99,
    priceCents: 6999,
    image: '/images/products/precision-wireless-mouse.webp',
    featured: false,
  },
]

const mockFeaturedProducts = mockProducts.filter(
  (product) => product.featured,
)

describe('useProducts', () => {
  test('starts in the loading state', () => {
    getProducts.mockReturnValue(new Promise(() => {}))

    const { result } = renderHook(() => useProducts())

    expect(result.current.products).toEqual([])
    expect(result.current.loading).toBe(true)
    expect(result.current.error).toBeNull()
  })

  test('loads and returns products successfully', async () => {
    getProducts.mockResolvedValue(mockProducts)

    const { result } = renderHook(() => useProducts())

    await waitFor(() => {
      expect(result.current.loading).toBe(false)
    })

    expect(result.current.products).toEqual(mockProducts)
    expect(result.current.error).toBeNull()
  })

  test('handles an empty product list', async () => {
    getProducts.mockResolvedValue([])

    const { result } = renderHook(() => useProducts())

    await waitFor(() => {
      expect(result.current.loading).toBe(false)
    })

    expect(result.current.products).toEqual([])
    expect(result.current.error).toBeNull()
  })

  test('handles a failed request', async () => {
    getProducts.mockRejectedValue(new Error('Network unavailable'))

    const { result } = renderHook(() => useProducts())

    await waitFor(() => {
      expect(result.current.loading).toBe(false)
    })

    expect(result.current.products).toEqual([])
    expect(result.current.error).toBeInstanceOf(Error)
    expect(result.current.error.message).toBe('Network unavailable')
  })

  test('calls getProducts when the hook mounts', async () => {
    getProducts.mockResolvedValue(mockProducts)

    const { result } = renderHook(() => useProducts())

    await waitFor(() => {
      expect(result.current.loading).toBe(false)
    })

    expect(getProducts).toHaveBeenCalledTimes(1)
    expect(getFeaturedProducts).not.toHaveBeenCalled()
  })

  test('loads featured products when requested', async () => {
    getFeaturedProducts.mockResolvedValue(mockFeaturedProducts)

    const { result } = renderHook(() =>
      useProducts({ featured: true }),
    )

    await waitFor(() => {
      expect(result.current.loading).toBe(false)
    })

    expect(result.current.products).toEqual(mockFeaturedProducts)
    expect(result.current.error).toBeNull()
    expect(getFeaturedProducts).toHaveBeenCalledTimes(1)
    expect(getProducts).not.toHaveBeenCalled()
  })

  test('handles an empty featured product list', async () => {
    getFeaturedProducts.mockResolvedValue([])

    const { result } = renderHook(() =>
      useProducts({ featured: true }),
    )

    await waitFor(() => {
      expect(result.current.loading).toBe(false)
    })

    expect(result.current.products).toEqual([])
    expect(result.current.error).toBeNull()
  })

  test('handles a failed featured product request', async () => {
    getFeaturedProducts.mockRejectedValue(
      new Error('Featured products unavailable'),
    )

    const { result } = renderHook(() =>
      useProducts({ featured: true }),
    )

    await waitFor(() => {
      expect(result.current.loading).toBe(false)
    })

    expect(result.current.products).toEqual([])
    expect(result.current.error).toBeInstanceOf(Error)
    expect(result.current.error.message).toBe(
      'Featured products unavailable',
    )
  })

  test('reloads products when the featured option changes', async () => {
    getProducts.mockResolvedValue(mockProducts)
    getFeaturedProducts.mockResolvedValue(mockFeaturedProducts)

    const { result, rerender } = renderHook(
      ({ featured }) => useProducts({ featured }),
      {
        initialProps: { featured: false },
      },
    )

    await waitFor(() => {
      expect(result.current.loading).toBe(false)
      expect(result.current.products).toEqual(mockProducts)
    })

    rerender({ featured: true })

    await waitFor(() => {
      expect(result.current.loading).toBe(false)
      expect(result.current.products).toEqual(mockFeaturedProducts)
    })

    expect(getProducts).toHaveBeenCalledTimes(1)
    expect(getFeaturedProducts).toHaveBeenCalledTimes(1)
  })

  test('recovers from an API failure after retrying', async () => {
    const recoveredProducts = [
      {
        id: 1,
        name: 'Type 75 Mechanical Keyboard',
        priceCents: 12999,
      },
    ]

    vi.mocked(getProducts)
      .mockRejectedValueOnce(new Error('API unavailable'))
      .mockResolvedValueOnce(recoveredProducts)

    const { result } = renderHook(() => useProducts())

    await waitFor(() => {
      expect(result.current.loading).toBe(false)
      expect(result.current.error).toBeTruthy()
    })

    act(() => {
      result.current.retry()
    })

    await waitFor(() => {
      expect(result.current.loading).toBe(false)
      expect(result.current.error).toBeNull()
      expect(result.current.products).toEqual(
        recoveredProducts
      )
    })

    expect(getProducts).toHaveBeenCalledTimes(2)
  })
})
