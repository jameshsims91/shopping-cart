import { describe, test, expect } from 'vitest'
import {
  createCartLineId,
  isValidCartLineId,
  initializeCartIdentity,
} from '../src/cart/cartIdentity'

const lineId = '11111111-1111-4111-8111-111111111111'

describe('cartIdentity', () => {
  test('generates a valid cart line identifier', () => {
    expect(
      isValidCartLineId(createCartLineId())
    ).toBe(true)
  })

  test('generates distinct cart line identifiers', () => {
    expect(createCartLineId())
      .not.toBe(createCartLineId())
  })

  test('accepts a valid identifier', () => {
    expect(isValidCartLineId(lineId)).toBe(true)
  })

  test.each([
    null,
    undefined,
    '',
    'invalid',
    123,
  ])('rejects invalid identifiers: %s', (value) => {
    expect(isValidCartLineId(value)).toBe(false)
  })

  test('assigns an identifier to legacy cart items', () => {
    const items = [
      { id: 1, quantity: 2 },
    ]

    const result = initializeCartIdentity(items)

    expect(
      isValidCartLineId(result[0].cartLineId)
    ).toBe(true)
  })

  test('preserves existing valid identifiers', () => {
    const items = [
      {
        id: 1,
        quantity: 2,
        cartLineId: lineId,
      },
    ]

    expect(initializeCartIdentity(items))
      .toEqual(items)
  })

  test('replaces invalid identifiers', () => {
    const items = [
      {
        id: 1,
        quantity: 2,
        cartLineId: 'invalid',
      },
    ]

    const result = initializeCartIdentity(items)

    expect(
      isValidCartLineId(result[0].cartLineId)
    ).toBe(true)
  })

  test('does not mutate the original cart items', () => {
    const items = [
      { id: 1, quantity: 2 },
    ]

    initializeCartIdentity(items)

    expect(items).toEqual([
      { id: 1, quantity: 2 },
    ])
  })

  test('handles an empty cart', () => {
    expect(initializeCartIdentity([])).toEqual([])
  })
})
