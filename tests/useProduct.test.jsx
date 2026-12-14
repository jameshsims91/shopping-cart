import { act, renderHook, waitFor } from '@testing-library/react'
import {
  beforeEach,
  describe,
  expect,
  test,
  vi,
} from 'vitest'

import { useProduct } from '../src/useProduct'
import { getProductBySlug } from '../src/api/productService'

vi.mock('../src/api/productService', () => ({
  getProductBySlug: vi.fn(),
}))

const mockKeyboard = {
  id: 1,
  name: 'Type 75 Mechanical Keyboard',
  slug: 'type-75-mechanical-keyboard',
  price: 129.99,
  priceCents: 12999,
  category: 'Peripherals',
  description: 'A compact mechanical keyboard',
  image: '/images/products/type-75-keyboard.webp',
  featured: true,
}

const mockMouse = {
  id: 2,
  name: 'Precision Wireless Mouse',
  slug: 'precision-wireless-mouse',
  price: 69.99,
  priceCents: 6999,
  category: 'Peripherals',
  description: 'A precision wireless mouse',
  image: '/images/products/precision-wireless-mouse.webp',
  featured: false,
}

describe('useProduct', () => {
  beforeEach(() => {
    vi.resetAllMocks()

    vi.mocked(getProductBySlug)
      .mockResolvedValue(mockKeyboard)
  })

  test('starts in a loading state', async () => {
    const { result } = renderHook(() =>
      useProduct(mockKeyboard.slug),
    )

    expect(result.current.loading).toBe(true)
    expect(result.current.product).toBeNull()
    expect(result.current.error).toBeNull()
    expect(result.current.notFound).toBe(false)

    await waitFor(() => {
      expect(result.current.loading).toBe(false)
    })
  })

  test('retrieves the requested product', async () => {
    const { result } = renderHook(() =>
      useProduct(mockKeyboard.slug),
    )

    await waitFor(() => {
      expect(result.current.product).toEqual(mockKeyboard)
    })

    expect(getProductBySlug).toHaveBeenCalledExactlyOnceWith(
      mockKeyboard.slug,
    )

    expect(result.current.loading).toBe(false)
    expect(result.current.error).toBeNull()
    expect(result.current.notFound).toBe(false)
  })

  test('handles a missing product', async () => {
    vi.mocked(getProductBySlug).mockResolvedValueOnce(null)

    const { result } = renderHook(() =>
      useProduct('nonexistent-product'),
    )

    await waitFor(() => {
      expect(result.current.notFound).toBe(true)
    })

    expect(result.current.product).toBeNull()
    expect(result.current.error).toBeNull()
    expect(result.current.loading).toBe(false)
  })

  test('handles an API error', async () => {
    const apiError = new Error('API unavailable')

    vi.mocked(getProductBySlug)
      .mockRejectedValueOnce(apiError)

    const { result } = renderHook(() =>
      useProduct(mockKeyboard.slug),
    )

    await waitFor(() => {
      expect(result.current.error).toBe(apiError)
    })

    expect(result.current.product).toBeNull()
    expect(result.current.loading).toBe(false)
    expect(result.current.notFound).toBe(false)
  })

  test('recovers after retrying a failed request', async () => {
    vi.mocked(getProductBySlug)
      .mockRejectedValueOnce(new Error('API unavailable'))
      .mockResolvedValueOnce(mockKeyboard)

    const { result } = renderHook(() =>
      useProduct(mockKeyboard.slug),
    )

    await waitFor(() => {
      expect(result.current.error).toBeTruthy()
    })

    act(() => {
      result.current.retry()
    })

    expect(result.current.loading).toBe(true)
    expect(result.current.error).toBeNull()

    await waitFor(() => {
      expect(result.current.product).toEqual(mockKeyboard)
    })

    expect(result.current.loading).toBe(false)
    expect(result.current.error).toBeNull()
    expect(getProductBySlug).toHaveBeenCalledTimes(2)
  })

  test('retrieves another product when the slug changes', async () => {
    vi.mocked(getProductBySlug)
      .mockResolvedValueOnce(mockKeyboard)
      .mockResolvedValueOnce(mockMouse)

    const { result, rerender } = renderHook(
      ({ slug }) => useProduct(slug),
      {
        initialProps: {
          slug: mockKeyboard.slug,
        },
      },
    )

    await waitFor(() => {
      expect(result.current.product).toEqual(mockKeyboard)
    })

    rerender({ slug: mockMouse.slug })

    expect(result.current.loading).toBe(true)
    expect(result.current.product).toBeNull()

    await waitFor(() => {
      expect(result.current.product).toEqual(mockMouse)
    })

    expect(getProductBySlug).toHaveBeenCalledTimes(2)
    expect(getProductBySlug).toHaveBeenLastCalledWith(
      mockMouse.slug,
    )
  })

  test('ignores an outdated product response', async () => {
    let resolveKeyboard

    const pendingKeyboard = new Promise((resolve) => {
      resolveKeyboard = resolve
    })

    vi.mocked(getProductBySlug)
      .mockReturnValueOnce(pendingKeyboard)
      .mockResolvedValueOnce(mockMouse)

    const { result, rerender } = renderHook(
      ({ slug }) => useProduct(slug),
      {
        initialProps: {
          slug: mockKeyboard.slug,
        },
      },
    )

    expect(result.current.loading).toBe(true)

    rerender({ slug: mockMouse.slug })

    await waitFor(() => {
      expect(result.current.product).toEqual(mockMouse)
    })

    await act(async () => {
      resolveKeyboard(mockKeyboard)
      await pendingKeyboard
    })

    expect(result.current.product).toEqual(mockMouse)
    expect(result.current.loading).toBe(false)
    expect(result.current.error).toBeNull()
  })

  test('does not request a product without a slug', () => {
    const { result } = renderHook(() =>
      useProduct(undefined),
    )

    expect(getProductBySlug).not.toHaveBeenCalled()
    expect(result.current.loading).toBe(false)
    expect(result.current.product).toBeNull()
    expect(result.current.notFound).toBe(true)
  })
})
