import { describe, test, expect } from 'vitest'

import {
  SORT_OPTIONS,
  normalizeSortOption,
  sortProducts,
} from '../src/products/sorting/sortProducts'

const products = [
  {
    id: 1,
    name: 'Keyboard',
    priceCents: 12999,
    featured: true,
  },
  {
    id: 2,
    name: 'Mouse',
    priceCents: 6999,
    featured: false,
  },
  {
    id: 3,
    name: 'Headphones',
    priceCents: 14999,
    featured: true,
  },
  {
    id: 4,
    name: 'Desk Mat',
    priceCents: 3499,
    featured: false,
  },
]

describe('normalizeSortOption', () => {
  test('provides five sorting options', () => {
    expect(SORT_OPTIONS).toHaveLength(5)
  })

  test.each([
    'featured',
    'price-asc',
    'price-desc',
    'name-asc',
    'name-desc',
  ])('accepts the valid option %s', (option) => {
    expect(normalizeSortOption(option)).toBe(option)
  })

  test.each([
    null,
    undefined,
    '',
    'invalid',
  ])('defaults to featured for %s', (option) => {
    expect(normalizeSortOption(option)).toBe(
      'featured',
    )
  })
})

describe('sortProducts', () => {
  test('places featured products first', () => {
    const result = sortProducts(
      products,
      'featured',
    )

    expect(result.map((product) => product.id))
      .toEqual([1, 3, 2, 4])
  })

  test('sorts prices from low to high', () => {
    const result = sortProducts(
      products,
      'price-asc',
    )

    expect(result.map((product) => product.id))
      .toEqual([4, 2, 1, 3])
  })

  test('sorts prices from high to low', () => {
    const result = sortProducts(
      products,
      'price-desc',
    )

    expect(result.map((product) => product.id))
      .toEqual([3, 1, 2, 4])
  })

  test('sorts product names from A to Z', () => {
    const result = sortProducts(
      products,
      'name-asc',
    )

    expect(result.map((product) => product.id))
      .toEqual([4, 3, 1, 2])
  })

  test('sorts product names from Z to A', () => {
    const result = sortProducts(
      products,
      'name-desc',
    )

    expect(result.map((product) => product.id))
      .toEqual([2, 1, 3, 4])
  })

  test('defaults to featured for an invalid option', () => {
    expect(sortProducts(products, 'invalid'))
      .toEqual(sortProducts(products, 'featured'))
  })

  test('handles an empty product catalog', () => {
    expect(sortProducts([], 'price-asc'))
      .toEqual([])
  })

  test('handles a single product', () => {
    expect(sortProducts([products[0]], 'name-asc'))
      .toEqual([products[0]])
  })

  test('does not mutate the original catalog', () => {
    const original = structuredClone(products)

    sortProducts(products, 'price-asc')
    sortProducts(products, 'name-desc')
    sortProducts(products, 'featured')

    expect(products).toEqual(original)
  })

  test('returns a new product array', () => {
    const result = sortProducts(
      products,
      'featured',
    )

    expect(result).not.toBe(products)
  })

  test('preserves the original order for equal prices', () => {
    const equalPriceProducts = [
      { id: 3, priceCents: 2500 },
      { id: 1, priceCents: 2500 },
      { id: 2, priceCents: 2500 },
    ]

    const result = sortProducts(
      equalPriceProducts,
      'price-asc',
    )

    expect(result.map((product) => product.id))
      .toEqual([3, 1, 2])
  })

  test('compares prices using integer cents', () => {
    const closePrices = [
      { id: 1, priceCents: 1001 },
      { id: 2, priceCents: 999 },
      { id: 3, priceCents: 1000 },
    ]

    const result = sortProducts(
      closePrices,
      'price-asc',
    )

    expect(result.map((product) => product.id))
      .toEqual([2, 3, 1])
  })
})
