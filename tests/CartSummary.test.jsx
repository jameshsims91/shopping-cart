import {
  render,
  screen,
  within,
} from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { describe, test, expect, vi } from 'vitest'
import userEvent from '@testing-library/user-event'
import CartSummary from '../src/cart/CartSummary'

function renderCartSummary(
  cartCount = 3,
  cartTotal = 294.97,
  props = {}
) {
  return render(
    <MemoryRouter>
      <CartSummary
        cartCount={cartCount}
        cartTotal={cartTotal}
        {...props}
      />
    </MemoryRouter>
  )
}

function getSummaryValue(label) {
  const summary = screen.getByRole('complementary', {
    name: 'Order Summary',
  })

  return within(summary).getByText(label, {
    exact: true,
  }).nextElementSibling
}

describe('CartSummary', () => {
  test('renders the named order summary', () => {
    renderCartSummary()

    expect(
      screen.getByRole('complementary', {
        name: 'Order Summary',
      })
    ).toBeInTheDocument()
  })

  test('displays the total item count', () => {
    renderCartSummary()

    expect(
      getSummaryValue('Total items:')
    ).toHaveTextContent(/^3$/)
  })

  test('displays the subtotal', () => {
    renderCartSummary()

    expect(
      getSummaryValue('Subtotal')
    ).toHaveTextContent('$294.97')
  })

  test('displays the estimated total', () => {
    renderCartSummary()

    expect(
      getSummaryValue('Estimated total')
    ).toHaveTextContent('$294.97')
  })

  test('marks shipping as not charged in demo', () => {
    renderCartSummary()

    expect(
      getSummaryValue('Shipping')
    ).toHaveTextContent('Not charged in demo')
  })

  test('marks taxes as not charged in demo', () => {
    renderCartSummary()

    expect(
      getSummaryValue('Taxes')
    ).toHaveTextContent('Not charged in demo')
  })

  test('explains pricing verifiction and demo charges', () => {
    renderCartSummary()

    expect(
      screen.getByText(
        'Prices and availability are verified at checkout. No shipping or taxes are charged in this demo.'
      )
    ).toBeInTheDocument()
  })

  test('enables checkout for a populated cart', () => {
    renderCartSummary()

    expect(
      screen.getByRole('button', {
        name: 'Proceed to Checkout',
      })
    ).toBeEnabled()
  })

  test('displays the sandbox checkout notice', () => {
    renderCartSummary()

    expect(
      screen.getByText(
        'Secure Stripe sandbox checkout. Test payments only — no real charges.'
      )
    ).toBeInTheDocument()
  })

  test('associates the payment notice with checkout', () => {
    renderCartSummary()

    expect(
      screen.getByRole('button', {
        name: 'Proceed to Checkout',
      })
    ).toHaveAccessibleDescription(
      'Secure Stripe sandbox checkout. Test payments only — no real charges.'
    )
  })

  test('links Continue Shopping to the Shop page', () => {
    renderCartSummary()

    expect(
      screen.getByRole('link', {
        name: 'Continue Shopping',
      })
    ).toHaveAttribute('href', '/shop')
  })

  test('announces summary updates through a live region', () => {
    renderCartSummary()

    const liveRegion =
      getSummaryValue('Total items:').closest('dl')

    expect(liveRegion).toHaveAttribute(
      'aria-live',
      'polite'
    )

    expect(liveRegion).toHaveAttribute(
      'aria-atomic',
      'true'
    )
  })

  test('updates the displayed values when props change', () => {
    const { rerender } = renderCartSummary()

    rerender(
      <MemoryRouter>
        <CartSummary
          cartCount={4}
          cartTotal={424.96}
        />
      </MemoryRouter>
    )

    expect(
      getSummaryValue('Total items:')
    ).toHaveTextContent(/^4$/)

    expect(
      getSummaryValue('Subtotal')
    ).toHaveTextContent('$424.96')

    expect(
      getSummaryValue('Estimated total')
    ).toHaveTextContent('$424.96')
  })

  test('formats whole dollar amounts with two decimals', () => {
    renderCartSummary(1, 40)

    expect(
      getSummaryValue('Subtotal')
    ).toHaveTextContent('$40.00')

    expect(
      getSummaryValue('Estimated total')
    ).toHaveTextContent('$40.00')
  })

  test('calls the checkout handler when clicked', async () => {
    const user = userEvent.setup()
    const onCheckout = vi.fn()

    renderCartSummary(3, 294.97, { onCheckout })

    await user.click(
      screen.getByRole('button', {
        name: 'Proceed to Checkout',
      })
    )

    expect(onCheckout).toHaveBeenCalledTimes(1)
  })

  test('disables checkout for zero items', () => {
    renderCartSummary(0, 0)

    expect(
      screen.getByRole('button', {
        name: 'Proceed to Checkout',
      })
    ).toBeDisabled()
  })

  test('displays an accessible checkout loading state', () => {
    renderCartSummary(3, 294.97, {
      checkoutLoading: true,
    })

    const button = screen.getByRole('button', {
      name: 'Preparing Checkout...',
    })

    expect(button).toBeDisabled()
    expect(button).toHaveAttribute('aria-busy', 'true')

    expect(screen.getByRole('status')).toHaveTextContent(
      'Connecting to secure Stripe Checkout.'
    )
  })

  test('displays checkout errors and allows retrying', () => {
    renderCartSummary(3, 294.97, {
      checkoutError: 'Unable to connect to the checkout service.',
    })

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Unable to connect to the checkout service.'
    )

    expect(
      screen.getByRole('button', {
        name: 'Proceed to Checkout',
      })
    ).toBeEnabled()
  })
})
