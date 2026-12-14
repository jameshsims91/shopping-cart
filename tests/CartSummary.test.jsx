import {
  render,
  screen,
  within,
} from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { describe, test, expect } from 'vitest'
import CartSummary from '../src/cart/CartSummary'

function renderCartSummary(
  cartCount = 3,
  cartTotal = 294.97
) {
  return render(
    <MemoryRouter>
      <CartSummary
        cartCount={cartCount}
        cartTotal={cartTotal}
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

  test('marks shipping as pending checkout', () => {
    renderCartSummary()

    expect(
      getSummaryValue('Shipping')
    ).toHaveTextContent('Calculated at checkout')
  })

  test('marks taxes as pending checkout', () => {
    renderCartSummary()

    expect(
      getSummaryValue('Taxes')
    ).toHaveTextContent('Calculated at checkout')
  })

  test('explains that the estimate excludes shipping and taxes', () => {
    renderCartSummary()

    expect(
      screen.getByText(
        'Shipping and taxes are not included in this estimate.'
      )
    ).toBeInTheDocument()
  })

  test('keeps checkout disabled', () => {
    renderCartSummary()

    expect(
      screen.getByRole('button', {
        name: 'Checkout — Coming Soon',
      })
    ).toBeDisabled()
  })

  test('displays the demonstration storefront notice', () => {
    renderCartSummary()

    expect(
      screen.getByText(
        'Demonstration storefront — no real purchases or payments.'
      )
    ).toBeInTheDocument()
  })

  test('associates the payment notice with checkout', () => {
    renderCartSummary()

    expect(
      screen.getByRole('button', {
        name: 'Checkout — Coming Soon',
      })
    ).toHaveAccessibleDescription(
      'Demonstration storefront — no real purchases or payments.'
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
})
