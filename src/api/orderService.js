import {
  isValidOrderPublicId,
  isValidOrderAccessToken,
} from '../orders/orderStorage'

const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL ||
  'http://localhost:3000/api'
).replace(/\/+$/, '')

const ORDER_STATUSES = [
  'pending',
  'paid',
  'failed',
  'expired',
]

function isValidOrderItem(item) {
  return (
    item !== null &&
    typeof item === 'object' &&
    typeof item.product_name === 'string' &&
    item.product_name.trim().length > 0 &&
    Number.isSafeInteger(item.quantity) &&
    item.quantity >= 1 &&
    item.quantity <= 99 &&
    Number.isSafeInteger(item.unit_price_cents) &&
    item.unit_price_cents > 0 &&
    Number.isSafeInteger(item.subtotal_cents) &&
    item.subtotal_cents ===
      item.quantity * item.unit_price_cents
  )
}

function isValidOrder(order, publicId) {
  return (
    order !== null &&
    typeof order === 'object' &&
    isValidOrderPublicId(order.public_id) &&
    order.public_id.toLowerCase() === publicId.toLowerCase() &&
    ORDER_STATUSES.includes(order.status) &&
    order.currency === 'usd' &&
    Number.isSafeInteger(order.total_cents) &&
    order.total_cents > 0 &&
    Array.isArray(order.items) &&
    order.items.length > 0 &&
    order.items.every(isValidOrderItem) &&
    order.items.reduce(
      (total, item) => total + item.subtotal_cents,
      0
    ) === order.total_cents
  )
}

export async function getOrder(publicId, accessToken) {
  if (
    !isValidOrderPublicId(publicId) ||
    !isValidOrderAccessToken(accessToken)
  ) {
    throw new Error('Order access credentials are unavailable.')
  }

  let response

  try {
    response = await fetch(
      `${API_BASE_URL}/orders/${encodeURIComponent(publicId)}`,
      {
        method: 'GET',
        headers: {
          Accept: 'application/json',
          Authorization: `Bearer ${accessToken}`,
        },
        cache: 'no-store',
      }
    )
  } catch {
    throw new Error(
      'Unable to connect to the order service. Please try again.'
    )
  }

  if (response.status === 404) {
    throw new Error('Order not found or access unavailable.')
  }

  if (!response.ok) {
    throw new Error(
      'Unable to retrieve your order. Please try again.'
    )
  }

  const order = await response.json().catch(() => null)

  if (!isValidOrder(order, publicId)) {
    throw new Error('Invalid order response.')
  }

  return order
}
