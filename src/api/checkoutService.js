import { isValidOrderPublicId, isValidOrderAccessToken, } from '../orders/orderStorage'

const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL ||
  'http://localhost:3000/api'
).replace(/\/+$/, '')

export async function createCheckoutSession(cartItems) {
  let response

  try {
    response = await fetch(`${API_BASE_URL}/checkout`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        items: cartItems.map((item) => ({
          product_id: item.id,
          quantity: item.quantity,
        })),
      }),
    })
  } catch {
    throw new Error(
      'Unable to connect to the checkout service. Please try again shortly.'
    )
  }

  if (!response.ok) {
    const data = await response.json().catch(() => null)

    throw new Error(
      typeof data?.error === 'string'
        ? data.error
        : 'Unable to start checkout. Please try again.'
    )
  }

  const data = await response.json().catch(() => null)

  if (typeof data?.checkout_url !== 'string') {
    throw new Error('Invalid checkout response.')
  }

  let checkoutUrl

  try {
    checkoutUrl = new URL(data.checkout_url)
  } catch {
    throw new Error('Invalid checkout URL.')
  }

  if (
    checkoutUrl.origin !== 'https://checkout.stripe.com' ||
    checkoutUrl.username ||
    checkoutUrl.password
  ) {
    throw new Error('Invalid checkout URL.')
  }

  if (
    !isValidOrderPublicId(data.order_public_id) ||
    !isValidOrderAccessToken(data.access_token)
  ) {
    throw new Error('Invalid order access credentials.')
  }

  return {
    checkoutUrl: checkoutUrl.href,
    publicId: data.order_public_id,
    accessToken: data.access_token,
  }
}

export function redirectToCheckout(checkoutUrl) {
  window.location.assign(checkoutUrl)
}
