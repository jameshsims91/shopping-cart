import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { describe, test, expect } from 'vitest'
import CheckoutSuccess from '../src/checkout/CheckoutSuccess'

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
})