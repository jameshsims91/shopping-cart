import { isValidCartLineId } from '../cart/cartIdentity'
import { isValidOrderPublicId } from './orderStorage'

export const CHECKOUT_SNAPSHOT_PREFIX =
  'stack-supply-checkout-v1:'

function storageKey(publicId) {
  return `${CHECKOUT_SNAPSHOT_PREFIX}${publicId.toLowerCase()}`
}

function isValidSnapshot(snapshot) {
  if (!Array.isArray(snapshot) || snapshot.length === 0) {
    return false
  }

  const productIds = new Set()
  const cartLineIds = new Set()

  return snapshot.every((item) => {
    if (
      item === null ||
      typeof item !== 'object' ||
      !Number.isSafeInteger(item.productId) ||
      item.productId <= 0 ||
      !Number.isSafeInteger(item.quantity) ||
      item.quantity <= 0 ||
      !isValidCartLineId(item.cartLineId) ||
      productIds.has(item.productId) ||
      cartLineIds.has(item.cartLineId)
    ) {
      return false
    }

    productIds.add(item.productId)
    cartLineIds.add(item.cartLineId)

    return true
  })
}

function copySnapshot(snapshot) {
  return snapshot.map((item) => ({
    productId: item.productId,
    quantity: item.quantity,
    cartLineId: item.cartLineId,
  }))
}

export function createCheckoutSnapshot(cartItems) {
  if (!Array.isArray(cartItems)) {
    return null
  }

  const snapshot = cartItems.map((item) => ({
    productId: item?.id,
    quantity: item?.quantity,
    cartLineId: item?.cartLineId,
  }))

  return isValidSnapshot(snapshot)
    ? snapshot
    : null
}

export function saveCheckoutSnapshot(publicId, snapshot) {
  if (
    !isValidOrderPublicId(publicId) ||
    !isValidSnapshot(snapshot)
  ) {
    return false
  }

  try {
    sessionStorage.setItem(
      storageKey(publicId),
      JSON.stringify(copySnapshot(snapshot))
    )

    return true
  } catch {
    return false
  }
}

export function loadCheckoutSnapshot(publicId) {
  if (!isValidOrderPublicId(publicId)) {
    return null
  }

  try {
    const stored = sessionStorage.getItem(
      storageKey(publicId)
    )

    if (stored === null) {
      return null
    }

    const snapshot = JSON.parse(stored)

    return isValidSnapshot(snapshot)
      ? copySnapshot(snapshot)
      : null
  } catch {
    return null
  }
}

export function clearCheckoutSnapshot(publicId) {
  if (!isValidOrderPublicId(publicId)) {
    return false
  }

  try {
    sessionStorage.removeItem(
      storageKey(publicId)
    )

    return true
  } catch {
    return false
  }
}

export function removePurchasedCartItems(cartItems, snapshot) {
  if (!Array.isArray(cartItems) || !isValidSnapshot(snapshot)) {
    return cartItems
  }

  const remainingItems = cartItems.filter((item) => {
    const purchased = snapshot.some((entry) =>
      entry.productId === item.id &&
      entry.quantity === item.quantity &&
      entry.cartLineId === item.cartLineId
    )

    return !purchased
  })

  return remainingItems.length === cartItems.length
    ? cartItems
    : remainingItems
}