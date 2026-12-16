const CART_LINE_ID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export function isValidCartLineId(lineId) {
  return (
    typeof lineId === 'string' &&
    CART_LINE_ID_PATTERN.test(lineId)
  )
}

export function createCartLineId() {
  return globalThis.crypto?.randomUUID?.() ?? null
}

export function initializeCartIdentity(cartItems) {
  return cartItems.map((item) => {
    if (isValidCartLineId(item.cartLineId)) {
      return item
    }

    return {
      ...item,
      cartLineId: createCartLineId(),
    }
  })
}
