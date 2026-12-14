import {
  describe,
  test,
  expect,
  vi,
} from 'vitest'

import {
  CART_STORAGE_KEY,
  loadCart,
  saveCart,
} from '../src/cart/cartStorage'

const keyboard = {
  id: 1,
  name: 'Type 75 Mechanical Keyboard',
  slug: 'type-75-mechanical-keyboard',
  category: 'Peripherals',
  price: 129.99,
  priceCents: 12999,
  image: '/images/products/type-75-keyboard.webp',
  quantity: 2,
}

const deskMat = {
  id: 2,
  name: 'Grid XL Desk Mat',
  slug: 'grid-xl-desk-mat',
  category: 'Workspace',
  price: 34.99,
  priceCents: 3499,
  image: '/images/products/grid-xl-desk-mat.webp',
  quantity: 1,
}

describe('cartStorage', () => {
  test('returns an empty cart when no data is stored', () => {
    expect(loadCart()).toEqual([])
  })

  test('saves cart items to localStorage', () => {
    saveCart([keyboard])

    expect(
      JSON.parse(
        localStorage.getItem(CART_STORAGE_KEY)
      )
    ).toEqual([keyboard])
  })

  test('restores multiple saved products', () => {
    saveCart([keyboard, deskMat])

    expect(loadCart()).toEqual([keyboard, deskMat])
  })

  test('preserves updated quantities', () => {
    saveCart([keyboard])

    const updatedKeyboard = {
      ...keyboard,
      quantity: 4,
    }

    saveCart([updatedKeyboard])

    expect(loadCart()).toEqual([updatedKeyboard])
  })

  test('persists product removal', () => {
    saveCart([keyboard, deskMat])
    saveCart([deskMat])

    expect(loadCart()).toEqual([deskMat])
  })

  test('persists an empty cart', () => {
    saveCart([keyboard])
    saveCart([])

    expect(loadCart()).toEqual([])
    expect(
      localStorage.getItem(CART_STORAGE_KEY)
    ).toBe('[]')
  })

  test('handles corrupted JSON safely', () => {
    localStorage.setItem(
      CART_STORAGE_KEY,
      'invalid-json'
    )

    expect(loadCart()).toEqual([])
  })

  test('rejects stored data that is not an array', () => {
    localStorage.setItem(
      CART_STORAGE_KEY,
      JSON.stringify(keyboard)
    )

    expect(loadCart()).toEqual([])
  })

  test('rejects invalid product entries', () => {
    saveCart([null, {}, 'invalid-product'])

    expect(loadCart()).toEqual([])
  })

  test.each([0, -1, 1.5, '2'])(
    'rejects an invalid quantity: %s',
    (quantity) => {
      saveCart([{ ...keyboard, quantity }])

      expect(loadCart()).toEqual([])
    }
  )

  test.each([0, -10, '129.99'])(
    'rejects an invalid price: %s',
    (price) => {
      saveCart([{ ...keyboard, price }])

      expect(loadCart()).toEqual([])
    }
  )

  test('rejects products without a valid slug', () => {
    saveCart([{ ...keyboard, slug: '' }])

    expect(loadCart()).toEqual([])
  })

  test('rejects products without an image', () => {
    saveCart([{ ...keyboard, image: '' }])

    expect(loadCart()).toEqual([])
  })

  test('preserves valid products alongside invalid entries', () => {
    saveCart([
      keyboard,
      null,
      { ...deskMat, quantity: -1 },
    ])

    expect(loadCart()).toEqual([keyboard])
  })

  test('filters duplicate product IDs', () => {
    saveCart([
      keyboard,
      { ...keyboard, quantity: 5 },
    ])

    expect(loadCart()).toEqual([keyboard])
  })

  test('handles storage read failures safely', () => {
    const spy = vi.spyOn(
      Storage.prototype,
      'getItem'
    ).mockImplementation(() => {
      throw new Error('Storage unavailable')
    })

    try {
      expect(loadCart()).toEqual([])
    } finally {
      spy.mockRestore()
    }
  })

  test('handles storage write failures safely', () => {
    const spy = vi.spyOn(
      Storage.prototype,
      'setItem'
    ).mockImplementation(() => {
      throw new Error('Storage unavailable')
    })

    try {
      expect(() => saveCart([keyboard])).not.toThrow()
    } finally {
      spy.mockRestore()
    }
  })
})
