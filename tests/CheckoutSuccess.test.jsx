import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { describe, test, expect, vi, beforeEach } from 'vitest'
import CheckoutSuccess from '../src/checkout/CheckoutSuccess'
import { getOrder } from '../src/api/orderService'
import { saveOrderCredentials } from '../src/orders/orderStorage'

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
      <CheckoutSuccess />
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

  test('displays the payment verification pending notice', () => {
    renderCheckoutSuccess()

    expect(screen.getByRole('status')).toHaveTextContent(
      'Payment verification pending'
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
})