import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { describe, test, expect, vi, beforeEach, afterEach } from 'vitest'
import CheckoutSuccess from '../src/checkout/CheckoutSuccess'
import { getOrder } from '../src/api/orderService'
import { saveOrderCredentials } from '../src/orders/orderStorage'
import { CartProvider } from '../src/CartProvider'
import { loadCart, saveCart } from '../src/cart/cartStorage'
import { createCheckoutSnapshot, saveCheckoutSnapshot } from '../src/orders/checkoutSnapshot'

vi.mock('../src/api/orderService', () => ({
  getOrder: vi.fn(),
}))

const publicId = '11111111-1111-4111-8111-111111111111'
const accessToken = 'a'.repeat(64)

const orderPath =
  `/checkout/success?session_id=cs_test_example&order_id=${publicId}`

const savedOrder = {
  public_id: publicId,
  status: 'pending',
  total_cents: 29497,
  currency: 'usd',
  items: [
    {
      product_name: 'Type 75 Mechanical Keyboard',
      quantity: 2,
      unit_price_cents: 12999,
      subtotal_cents: 25998,
    },
    {
      product_name: 'Grid XL Desk Mat',
      quantity: 1,
      unit_price_cents: 3499,
      subtotal_cents: 3499,
    },
  ],
}

beforeEach(() => {
  vi.resetAllMocks()
  sessionStorage.clear()
})

function renderCheckoutSuccess(
  path = '/checkout/success?session_id=cs_test_example'
) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <CartProvider>
        <CheckoutSuccess />
      </CartProvider>
    </MemoryRouter>
  )
}

describe('CheckoutSuccess', () => {
  test('renders the sandbox checkout badge', () => {
    renderCheckoutSuccess()

    expect(
      screen.getByText('SANDBOX / CHECKOUT')
    ).toBeInTheDocument()
  })

  test('renders the return state for a sandbox reference', () => {
    renderCheckoutSuccess()

    expect(
      screen.getByRole('heading', {
        level: 1,
        name: 'Checkout return received.',
      })
    ).toBeInTheDocument()
  })

  test('explains that the customer returned from Stripe', () => {
    renderCheckoutSuccess()

    expect(
      screen.getByText(
        'A sandbox checkout reference was received.'
      )
    ).toBeInTheDocument()
  })

  test('displays an unavailable notice without an order reference', () => {
    renderCheckoutSuccess()

    expect(screen.getByRole('status')).toHaveTextContent(
      'Payment verification unavailable'
    )
  })

  test('explains that no real charges were made', () => {
    renderCheckoutSuccess()

    expect(screen.getByRole('status')).toHaveTextContent(
      'No real charges have been made.'
    )
  })

  test('explains that the cart has been preserved', () => {
    renderCheckoutSuccess()

    expect(screen.getByRole('status')).toHaveTextContent(
      'Your cart has been preserved.'
    )
  })

  test('does not claim that payment has been verified', () => {
    renderCheckoutSuccess()

    expect(screen.getByRole('status')).toHaveTextContent(
      'Payment and order confirmation are not yet available.'
    )
  })

  test('handles a missing session reference', () => {
    renderCheckoutSuccess('/checkout/success')

    expect(
      screen.getByRole('heading', {
        name: 'Checkout session unavailable.',
      })
    ).toBeInTheDocument()
  })

  test.each([
    '',
    'invalid',
    'cs_test_',
    'cs_live_example',
    'cs_test_invalid-reference',
  ])('rejects an invalid session reference: %s', (id) => {
    renderCheckoutSuccess(
      `/checkout/success?session_id=${encodeURIComponent(id)}`
    )

    expect(
      screen.getByRole('heading', {
        name: 'Checkout session unavailable.',
      })
    ).toBeInTheDocument()

    expect(
      screen.queryByRole('heading', {
        name: 'Checkout return received.',
      })
    ).not.toBeInTheDocument()
  })

  test('explains why the checkout reference is unavailable', () => {
    renderCheckoutSuccess('/checkout/success')

    expect(
      screen.getByText(
        'A valid sandbox checkout reference was not provided.'
      )
    ).toBeInTheDocument()
  })

  test('links Continue Shopping to the Shop page', () => {
    renderCheckoutSuccess()

    expect(
      screen.getByRole('link', {
        name: 'Continue Shopping',
      })
    ).toHaveAttribute('href', '/shop')
  })

  test('links Return to Cart to the Cart page', () => {
    renderCheckoutSuccess()

    expect(
      screen.getByRole('link', {
        name: 'Return to Cart',
      })
    ).toHaveAttribute('href', '/cart')
  })

  test('retrieves an order using saved guest credentials', async () => {
    saveOrderCredentials(publicId, accessToken)

    vi.mocked(getOrder).mockResolvedValue(savedOrder)

    renderCheckoutSuccess(orderPath)

    expect(
      await screen.findByRole('heading', {
        name: 'Order details',
      })
    ).toBeInTheDocument()

    expect(getOrder).toHaveBeenCalledWith(
      publicId,
      accessToken
    )
  })

  test('displays retrieved order information', async () => {
    saveOrderCredentials(publicId, accessToken)

    vi.mocked(getOrder).mockResolvedValue(savedOrder)

    renderCheckoutSuccess(orderPath)

    expect(
      await screen.findByText('$294.97')
    ).toBeInTheDocument()

    expect(
      screen.getByText('Type 75 Mechanical Keyboard')
    ).toBeInTheDocument()

    expect(
      screen.getByText('Grid XL Desk Mat')
    ).toBeInTheDocument()
  })

  test('displays a loading message during retrieval', () => {
    saveOrderCredentials(publicId, accessToken)

    vi.mocked(getOrder).mockReturnValue(
      new Promise(() => {})
    )

    renderCheckoutSuccess(orderPath)

    expect(
      screen.getByText('Retrieving your order...')
    ).toBeInTheDocument()
  })

  test('handles missing browser credentials', async () => {
    renderCheckoutSuccess(orderPath)

    expect(
      await screen.findByRole('alert')
    ).toHaveTextContent(
      'Order access is unavailable in this browser tab.'
    )

    expect(getOrder).not.toHaveBeenCalled()
  })

  test('does not fetch an order with an invalid reference', () => {
    renderCheckoutSuccess(
      '/checkout/success?session_id=cs_test_example&order_id=invalid'
    )

    expect(
      screen.getByText(
        'A valid order reference was not provided.'
      )
    ).toBeInTheDocument()

    expect(getOrder).not.toHaveBeenCalled()
  })

  test('does not fetch an order with an invalid session reference', () => {
    saveOrderCredentials(publicId, accessToken)

    renderCheckoutSuccess(
      `/checkout/success?session_id=invalid&order_id=${publicId}`
    )

    expect(getOrder).not.toHaveBeenCalled()
  })

  test('displays order retrieval errors', async () => {
    saveOrderCredentials(publicId, accessToken)

    vi.mocked(getOrder).mockRejectedValue(
      new Error('Unable to retrieve your order.')
    )

    renderCheckoutSuccess(orderPath)

    expect(
      await screen.findByRole('alert')
    ).toHaveTextContent(
      'Unable to retrieve your order.'
    )

    expect(
      screen.getByRole('button', { name: 'Retry' })
    ).toBeInTheDocument()
  })

  test('allows retrying a failed order request', async () => {
    const user = userEvent.setup()

    saveOrderCredentials(publicId, accessToken)

    vi.mocked(getOrder)
      .mockRejectedValueOnce(
        new Error('Unable to retrieve your order.')
      )
      .mockResolvedValueOnce(savedOrder)

    renderCheckoutSuccess(orderPath)

    await user.click(
      await screen.findByRole('button', {
        name: 'Retry',
      })
    )

    expect(
      await screen.findByRole('heading', {
        name: 'Order details',
      })
    ).toBeInTheDocument()

    expect(getOrder).toHaveBeenCalledTimes(2)
    expect(screen.queryByRole('alert'))
      .not.toBeInTheDocument()
  })

  test('keeps payment verification pending after order retrieval', async () => {
    saveOrderCredentials(publicId, accessToken)

    vi.mocked(getOrder).mockResolvedValue(savedOrder)

    renderCheckoutSuccess(orderPath)

    await screen.findByRole('heading', {
      name: 'Order details',
    })

    expect(
      screen.getByRole('status', {
        name: 'Payment verification',
      })
    ).toHaveTextContent(
      'Payment verification pending'
    )
  })

  test('does not display the secret access token', async () => {
    saveOrderCredentials(publicId, accessToken)

    vi.mocked(getOrder).mockResolvedValue(savedOrder)

    const { container } = renderCheckoutSuccess(orderPath)

    await waitFor(() => {
      expect(
        screen.getByText('$294.97')
      ).toBeInTheDocument()
    })

    expect(container.textContent)
      .not.toContain(accessToken)
  })

  test('confirms payment when Rails returns a paid order', async () => {
    saveOrderCredentials(publicId, accessToken)

    vi.mocked(getOrder).mockResolvedValue({
      ...savedOrder,
      status: 'paid',
    })

    renderCheckoutSuccess(orderPath)

    expect(
      await screen.findByText('Sandbox payment confirmed')
    ).toBeInTheDocument()

    expect(
      screen.getByText('Paid', { exact: true })
    ).toBeInTheDocument()

    expect(
      screen.queryByText('Payment verification pending')
    ).not.toBeInTheDocument()
  })

  test.each([
    ['failed', 'Payment unsuccessful'],
    ['expired', 'Checkout session expired'],
  ])('displays the %s payment state', async (status, message) => {
    saveOrderCredentials(publicId, accessToken)

    vi.mocked(getOrder).mockResolvedValue({
      ...savedOrder,
      status,
    })

    renderCheckoutSuccess(orderPath)

    expect(
      await screen.findByText(message)
    ).toBeInTheDocument()

    expect(
      screen.queryByText('Sandbox payment confirmed')
    ).not.toBeInTheDocument()
  })

  test('allows checking a pending payment status', async () => {
    const user = userEvent.setup()

    saveOrderCredentials(publicId, accessToken)

    vi.mocked(getOrder)
      .mockResolvedValueOnce(savedOrder)
      .mockResolvedValueOnce({
        ...savedOrder,
        status: 'paid',
      })

    renderCheckoutSuccess(orderPath)

    await user.click(
      await screen.findByRole('button', {
        name: 'Check payment status',
      })
    )

    expect(
      await screen.findByText('Sandbox payment confirmed')
    ).toBeInTheDocument()

    expect(getOrder).toHaveBeenCalledTimes(2)
  })

  test('preserves the pending state when payment is not verified', async () => {
    const user = userEvent.setup()

    saveOrderCredentials(publicId, accessToken)

    vi.mocked(getOrder).mockResolvedValue(savedOrder)

    renderCheckoutSuccess(orderPath)

    await user.click(
      await screen.findByRole('button', {
        name: 'Check payment status',
      })
    )

    expect(
      await screen.findByText('Payment verification pending')
    ).toBeInTheDocument()

    expect(getOrder).toHaveBeenCalledTimes(2)

    expect(
      screen.queryByText('Sandbox payment confirmed')
    ).not.toBeInTheDocument()
  })

  test('does not display the payment status button for a paid order', async () => {
    saveOrderCredentials(publicId, accessToken)

    vi.mocked(getOrder).mockResolvedValue({
      ...savedOrder,
      status: 'paid',
    })

    renderCheckoutSuccess(orderPath)

    await screen.findByText('Sandbox payment confirmed')

    expect(
      screen.queryByRole('button', {
        name: 'Check payment status',
      })
    ).not.toBeInTheDocument()
  })
})

describe('Automatic payment status polling', () => {
  beforeEach(() => {
    vi.useFakeTimers()

    saveOrderCredentials(publicId, accessToken)
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  async function renderPollingCheckout() {
    let view

    await act(async () => {
      view = renderCheckoutSuccess(orderPath)
    })

    return view
  }

  async function advanceTime(milliseconds) {
    await act(async () => {
      await vi.advanceTimersByTimeAsync(milliseconds)
    })
  }

  test('automatically detects a confirmed payment', async () => {
    vi.mocked(getOrder)
      .mockResolvedValueOnce(savedOrder)
      .mockResolvedValueOnce({
        ...savedOrder,
        status: 'paid',
      })

    await renderPollingCheckout()

    expect(
      screen.getByText('Payment verification pending')
    ).toBeInTheDocument()

    await advanceTime(2000)

    expect(
      screen.getByText('Sandbox payment confirmed')
    ).toBeInTheDocument()

    expect(getOrder).toHaveBeenCalledTimes(2)
  })

  test.each(['paid', 'failed', 'expired'])(
    'does not poll an order with status %s',
    async (status) => {
      vi.mocked(getOrder).mockResolvedValue({
        ...savedOrder,
        status,
      })

      await renderPollingCheckout()

      await advanceTime(12000)

      expect(getOrder).toHaveBeenCalledTimes(1)
    }
  )

  test('stops after five automatic polling attempts', async () => {
    vi.mocked(getOrder).mockResolvedValue(savedOrder)

    await renderPollingCheckout()

    await advanceTime(12000)

    expect(getOrder).toHaveBeenCalledTimes(6)

    expect(
      screen.getByText(
        'Automatic checks have paused. You can check again.'
      )
    ).toBeInTheDocument()

    expect(
      screen.getByRole('button', {
        name: 'Check payment status',
      })
    ).toBeEnabled()
  })

  test('stops polling when the component unmounts', async () => {
    vi.mocked(getOrder).mockResolvedValue(savedOrder)

    const view = await renderPollingCheckout()

    view.unmount()

    await advanceTime(12000)

    expect(getOrder).toHaveBeenCalledTimes(1)
  })

  test('stops polling when order retrieval fails', async () => {
    vi.mocked(getOrder)
      .mockResolvedValueOnce(savedOrder)
      .mockRejectedValueOnce(
        new Error('Unable to retrieve your order.')
      )

    await renderPollingCheckout()

    await advanceTime(2000)

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Unable to retrieve your order.'
    )

    await advanceTime(12000)

    expect(getOrder).toHaveBeenCalledTimes(2)

    expect(
      screen.getByRole('button', { name: 'Retry' })
    ).toBeInTheDocument()
  })

  test('does not overlap automatic requests', async () => {
    let resolveRequest

    const pendingRequest = new Promise((resolve) => {
      resolveRequest = resolve
    })

    vi.mocked(getOrder)
      .mockResolvedValueOnce(savedOrder)
      .mockReturnValueOnce(pendingRequest)

    await renderPollingCheckout()

    await advanceTime(2000)
    await advanceTime(6000)

    expect(getOrder).toHaveBeenCalledTimes(2)

    expect(
      screen.getByRole('button', {
        name: 'Check payment status',
      })
    ).toBeDisabled()

    await act(async () => {
      resolveRequest({
        ...savedOrder,
        status: 'paid',
      })
    })

    expect(
      screen.getByText('Sandbox payment confirmed')
    ).toBeInTheDocument()
  })
})

describe('Verified payment cart reconciliation', () => {
  const keyboard = {
    id: 1,
    name: 'Type 75 Mechanical Keyboard',
    slug: 'type-75-mechanical-keyboard',
    price: 129.99,
    image: '/keyboard.webp',
    quantity: 2,
    cartLineId: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  }

  const deskMat = {
    id: 2,
    name: 'Grid XL Desk Mat',
    slug: 'grid-xl-desk-mat',
    price: 34.99,
    image: '/desk-mat.webp',
    quantity: 1,
    cartLineId: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
  }

  const mouse = {
    id: 3,
    name: 'Wireless Mouse',
    slug: 'wireless-mouse',
    price: 49.99,
    image: '/mouse.webp',
    quantity: 1,
    cartLineId: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
  }

  beforeEach(() => {
    saveOrderCredentials(publicId, accessToken)

    saveCart([keyboard, deskMat])

    saveCheckoutSnapshot(
      publicId,
      createCheckoutSnapshot([keyboard, deskMat])
    )
  })

  test('removes purchased products after verified payment', async () => {
    vi.mocked(getOrder).mockResolvedValue({
      ...savedOrder,
      status: 'paid',
    })

    renderCheckoutSuccess(orderPath)

    await screen.findByText('Sandbox payment confirmed')

    await waitFor(() => {
      expect(loadCart()).toEqual([])
    })
  })

  test('preserves products added after checkout', async () => {
    saveCart([keyboard, deskMat, mouse])

    vi.mocked(getOrder).mockResolvedValue({
      ...savedOrder,
      status: 'paid',
    })

    renderCheckoutSuccess(orderPath)

    await screen.findByText('Sandbox payment confirmed')

    await waitFor(() => {
      expect(loadCart()).toEqual([mouse])
    })
  })

  test('preserves modified cart lines', async () => {
    const modified = {
      ...keyboard,
      quantity: 3,
      cartLineId: 'dddddddd-dddd-4ddd-8ddd-dddddddddddd',
    }

    saveCart([modified, deskMat])

    vi.mocked(getOrder).mockResolvedValue({
      ...savedOrder,
      status: 'paid',
    })

    renderCheckoutSuccess(orderPath)

    await screen.findByText('Sandbox payment confirmed')

    await waitFor(() => {
      expect(loadCart()).toEqual([modified])
    })
  })

  test('preserves the cart while payment remains pending', async () => {
    vi.mocked(getOrder).mockResolvedValue(savedOrder)

    renderCheckoutSuccess(orderPath)

    await screen.findByText('Payment verification pending')

    expect(loadCart()).toEqual([keyboard, deskMat])
  })

  test('preserves the cart when no checkout snapshot exists', async () => {
    sessionStorage.clear()

    saveOrderCredentials(publicId, accessToken)

    vi.mocked(getOrder).mockResolvedValue({
      ...savedOrder,
      status: 'paid',
    })

    renderCheckoutSuccess(orderPath)

    await screen.findByText('Sandbox payment confirmed')

    expect(loadCart()).toEqual([keyboard, deskMat])
  })

  test('revisiting a paid order preserves re-added products', async () => {
    vi.mocked(getOrder).mockResolvedValue({
      ...savedOrder,
      status: 'paid',
    })

    const view = renderCheckoutSuccess(orderPath)

    await waitFor(() => {
      expect(loadCart()).toEqual([])
    })

    view.unmount()

    const readded = {
      ...keyboard,
      cartLineId: 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee',
    }

    saveCart([readded])

    renderCheckoutSuccess(orderPath)

    await screen.findByText('Sandbox payment confirmed')

    expect(loadCart()).toEqual([readded])
  })

  test.each(['failed', 'expired'])(
    'preserves the cart when the order status is %s',
    async (status) => {
      vi.mocked(getOrder).mockResolvedValue({
        ...savedOrder,
        status,
      })

      renderCheckoutSuccess(orderPath)

      await screen.findByRole('heading', {
        name: 'Order details',
      })

      expect(loadCart()).toEqual([keyboard, deskMat])
    }
  )

  test('reconciles the cart when polling confirms payment', async () => {
    vi.useFakeTimers()

    try {
      vi.mocked(getOrder)
        .mockResolvedValueOnce(savedOrder)
        .mockResolvedValueOnce({
          ...savedOrder,
          status: 'paid',
        })

      await act(async () => {
        renderCheckoutSuccess(orderPath)
      })

      expect(loadCart()).toEqual([keyboard, deskMat])

      await act(async () => {
        await vi.advanceTimersByTimeAsync(2000)
      })

      expect(
        screen.getByText('Sandbox payment confirmed')
      ).toBeInTheDocument()

      expect(loadCart()).toEqual([])
    } finally {
      vi.useRealTimers()
    }
  })

  test('preserves newer persisted cart contents', async () => {
    let resolveOrder

    vi.mocked(getOrder).mockReturnValue(
      new Promise((resolve) => {
        resolveOrder = resolve
      })
    )

    renderCheckoutSuccess(orderPath)

    saveCart([keyboard, deskMat, mouse])

    await act(async () => {
      resolveOrder({
        ...savedOrder,
        status: 'paid',
      })
    })

    expect(
      screen.getByText('Sandbox payment confirmed')
    ).toBeInTheDocument()

    expect(loadCart()).toEqual([
      keyboard,
      deskMat,
      mouse,
    ])
  })

  test('preserves the cart when order credentials are unavailable', async () => {
    sessionStorage.clear()

    saveCheckoutSnapshot(
      publicId,
      createCheckoutSnapshot([keyboard, deskMat])
    )

    renderCheckoutSuccess(orderPath)

    expect(
      await screen.findByRole('alert')
    ).toHaveTextContent(
      'Order access is unavailable in this browser tab.'
    )

    expect(getOrder).not.toHaveBeenCalled()

    expect(loadCart()).toEqual([
      keyboard,
      deskMat,
    ])
  })
})