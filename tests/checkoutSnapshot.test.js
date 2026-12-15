import {
  describe,
  test,
  expect,
  vi,
  beforeEach,
} from 'vitest'

import {
  CHECKOUT_SNAPSHOT_PREFIX,
  createCheckoutSnapshot,
  saveCheckoutSnapshot,
  loadCheckoutSnapshot,
  clearCheckoutSnapshot,
  removePurchasedCartItems,
} from '../src/orders/checkoutSnapshot'

const publicId =
  '11111111-1111-4111-8111-111111111111'

const secondPublicId =
  '22222222-2222-4222-8222-222222222222'

const keyboard = {
  id: 1,
  quantity: 2,
  cartLineId: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  name: 'Keyboard',
  price: 129.99,
}

const deskMat = {
  id: 2,
  quantity: 1,
  cartLineId: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
  name: 'Desk Mat',
  price: 34.99,
}

const snapshot = createCheckoutSnapshot([
  keyboard,
  deskMat,
])

describe('checkoutSnapshot', () => {
  beforeEach(() => {
    sessionStorage.clear()
  })

  test('creates a snapshot containing only required fields', () => {
    expect(snapshot).toEqual([
      {
        productId: keyboard.id,
        quantity: keyboard.quantity,
        cartLineId: keyboard.cartLineId,
      },
      {
        productId: deskMat.id,
        quantity: deskMat.quantity,
        cartLineId: deskMat.cartLineId,
      },
    ])
  })

  test('preserves the snapshot when the source cart changes', () => {
    const source = [{ ...keyboard }]

    const captured = createCheckoutSnapshot(source)

    source[0].quantity = 5

    expect(captured[0].quantity).toBe(2)
  })

  test('rejects an empty cart', () => {
    expect(createCheckoutSnapshot([])).toBeNull()
  })

  test('rejects a missing cart line identifier', () => {
    expect(
      createCheckoutSnapshot([
        { ...keyboard, cartLineId: null },
      ])
    ).toBeNull()
  })

  test('rejects duplicate product identifiers', () => {
    expect(
      createCheckoutSnapshot([
        keyboard,
        { ...deskMat, id: keyboard.id },
      ])
    ).toBeNull()
  })

  test('rejects duplicate cart line identifiers', () => {
    expect(
      createCheckoutSnapshot([
        keyboard,
        { ...deskMat, cartLineId: keyboard.cartLineId },
      ])
    ).toBeNull()
  })

  test('saves and restores an order snapshot', () => {
    expect(
      saveCheckoutSnapshot(publicId, snapshot)
    ).toBe(true)

    expect(
      loadCheckoutSnapshot(publicId)
    ).toEqual(snapshot)
  })

  test('keeps snapshots separate for different orders', () => {
    saveCheckoutSnapshot(publicId, snapshot)

    const secondSnapshot = createCheckoutSnapshot([
      deskMat,
    ])

    saveCheckoutSnapshot(
      secondPublicId,
      secondSnapshot
    )

    expect(
      loadCheckoutSnapshot(publicId)
    ).toEqual(snapshot)

    expect(
      loadCheckoutSnapshot(secondPublicId)
    ).toEqual(secondSnapshot)
  })

  test('rejects an invalid public order identifier', () => {
    expect(
      saveCheckoutSnapshot('invalid', snapshot)
    ).toBe(false)

    expect(
      loadCheckoutSnapshot('invalid')
    ).toBeNull()
  })

  test('returns null when no snapshot exists', () => {
    expect(
      loadCheckoutSnapshot(publicId)
    ).toBeNull()
  })

  test('handles corrupted snapshot JSON', () => {
    sessionStorage.setItem(
      `${CHECKOUT_SNAPSHOT_PREFIX}${publicId}`,
      'invalid-json'
    )

    expect(
      loadCheckoutSnapshot(publicId)
    ).toBeNull()
  })

  test('rejects invalid stored snapshot contents', () => {
    sessionStorage.setItem(
      `${CHECKOUT_SNAPSHOT_PREFIX}${publicId}`,
      JSON.stringify([
        { ...snapshot[0], quantity: -1 },
      ])
    )

    expect(
      loadCheckoutSnapshot(publicId)
    ).toBeNull()
  })

  test('handles snapshot storage failures safely', () => {
    const spy = vi.spyOn(
      Storage.prototype,
      'setItem'
    ).mockImplementation(() => {
      throw new Error('Storage unavailable')
    })

    try {
      expect(
        saveCheckoutSnapshot(publicId, snapshot)
      ).toBe(false)
    } finally {
      spy.mockRestore()
    }
  })

  test('handles snapshot retrieval failures safely', () => {
    const spy = vi.spyOn(
      Storage.prototype,
      'getItem'
    ).mockImplementation(() => {
      throw new Error('Storage unavailable')
    })

    try {
      expect(
        loadCheckoutSnapshot(publicId)
      ).toBeNull()
    } finally {
      spy.mockRestore()
    }
  })

  test('clears only the specified order snapshot', () => {
    saveCheckoutSnapshot(publicId, snapshot)
    saveCheckoutSnapshot(secondPublicId, snapshot)

    expect(clearCheckoutSnapshot(publicId)).toBe(true)

    expect(
      loadCheckoutSnapshot(publicId)
    ).toBeNull()

    expect(
      loadCheckoutSnapshot(secondPublicId)
    ).toEqual(snapshot)
  })

  test('removes all matching purchased cart lines', () => {
    expect(
      removePurchasedCartItems(
        [keyboard, deskMat],
        snapshot
      )
    ).toEqual([])
  })

  test('preserves unrelated products', () => {
    const mouse = {
      id: 3,
      quantity: 1,
      cartLineId: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
    }

    expect(
      removePurchasedCartItems(
        [keyboard, deskMat, mouse],
        snapshot
      )
    ).toEqual([mouse])
  })

  test('preserves a product with a changed quantity', () => {
    const modified = {
      ...keyboard,
      quantity: 3,
    }

    expect(
      removePurchasedCartItems(
        [modified, deskMat],
        snapshot
      )
    ).toEqual([modified])
  })

  test('preserves a product with a new cart line identifier', () => {
    const readded = {
      ...keyboard,
      cartLineId: 'dddddddd-dddd-4ddd-8ddd-dddddddddddd',
    }

    expect(
      removePurchasedCartItems(
        [readded, deskMat],
        snapshot
      )
    ).toEqual([readded])
  })

  test('preserves the cart when the snapshot is unavailable', () => {
    const cart = [keyboard, deskMat]

    expect(
      removePurchasedCartItems(cart, null)
    ).toBe(cart)
  })

  test('repeated reconciliation does not remove additional products', () => {
    const remaining = removePurchasedCartItems(
      [keyboard, deskMat],
      snapshot
    )

    expect(
      removePurchasedCartItems(remaining, snapshot)
    ).toBe(remaining)
  })
})
