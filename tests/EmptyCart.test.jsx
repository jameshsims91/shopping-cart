import {
  render,
  screen,
} from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import {
  MemoryRouter,
  Routes,
  Route,
} from 'react-router'
import { describe, test, expect } from 'vitest'
import EmptyCart from '../src/cart/EmptyCart'

function renderEmptyCart() {
  return render(
    <MemoryRouter initialEntries={['/cart']}>
      <Routes>
        <Route path="/cart" element={<EmptyCart />} />

        <Route
          path="/shop"
          element={<h1>Shop Collection</h1>}
        />

        <Route
          path="/"
          element={<h1>Home Page</h1>}
        />
      </Routes>
    </MemoryRouter>
  )
}

describe('EmptyCart', () => {
  test('renders the empty cart heading', () => {
    renderEmptyCart()

    expect(
      screen.getByRole('heading', {
        level: 2,
        name: 'Your cart is empty.',
      })
    ).toBeInTheDocument()
  })

  test('displays the branded empty cart description', () => {
    renderEmptyCart()

    expect(
      screen.getByText(
        'Your next workspace upgrade is waiting. Explore our collection of thoughtfully selected essentials.'
      )
    ).toBeInTheDocument()
  })

  test('provides an accessible empty cart region', () => {
    renderEmptyCart()

    expect(
      screen.getByRole('region', {
        name: 'Your cart is empty.',
      })
    ).toBeInTheDocument()
  })

  test('provides an accessible status message', () => {
    renderEmptyCart()

    expect(
      screen.getByRole('status')
    ).toHaveTextContent('Your cart is empty.')
  })

  test('links Explore Collection to the Shop page', () => {
    renderEmptyCart()

    expect(
      screen.getByRole('link', {
        name: 'Explore Collection',
      })
    ).toHaveAttribute('href', '/shop')
  })

  test('links Back to Home to the homepage', () => {
    renderEmptyCart()

    expect(
      screen.getByRole('link', {
        name: 'Back to Home',
      })
    ).toHaveAttribute('href', '/')
  })

  test('navigates to Shop when Explore Collection is clicked', async () => {
    const user = userEvent.setup()
    renderEmptyCart()

    await user.click(
      screen.getByRole('link', {
        name: 'Explore Collection',
      })
    )

    expect(
      screen.getByRole('heading', {
        name: 'Shop Collection',
      })
    ).toBeInTheDocument()
  })

  test('navigates home when Back to Home is clicked', async () => {
    const user = userEvent.setup()
    renderEmptyCart()

    await user.click(
      screen.getByRole('link', {
        name: 'Back to Home',
      })
    )

    expect(
      screen.getByRole('heading', {
        name: 'Home Page',
      })
    ).toBeInTheDocument()
  })
})
