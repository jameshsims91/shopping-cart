export const CART_STORAGE_KEY = 'stack-supply-cart-v1'

function isValidCartItem(item) {
  return (
    item !== null &&
    typeof item === 'object' &&
    !Array.isArray(item) &&
    Number.isSafeInteger(item.id) &&
    item.id > 0 &&
    typeof item.name === 'string' &&
    item.name.trim().length > 0 &&
    typeof item.slug === 'string' &&
    /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(item.slug) &&
    typeof item.image === 'string' &&
    item.image.trim().length > 0 &&
    Number.isFinite(item.price) &&
    item.price > 0 &&
    Number.isSafeInteger(item.quantity) &&
    item.quantity > 0 &&
    Number.isFinite(item.price * item.quantity)
  )
}

export function loadCart() {
  try {
    const storedCart = localStorage.getItem(CART_STORAGE_KEY)

    if (storedCart === null) {
      return []
    }

    const parsedCart = JSON.parse(storedCart)

    if (!Array.isArray(parsedCart)) {
      return []
    }

    const seenIds = new Set()

    return parsedCart.filter((item) => {
      if (!isValidCartItem(item) || seenIds.has(item.id)) {
        return false
      }

      seenIds.add(item.id)

      return true
    })
  } catch {
    return []
  }
}

export function saveCart(cartItems) {
  try {
    localStorage.setItem(
      CART_STORAGE_KEY,
      JSON.stringify(cartItems)
    )
  } catch {
    // Keep the in-memory cart functional if storage is unavailable.
  }
}
