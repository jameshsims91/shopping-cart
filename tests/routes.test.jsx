import { render, screen } from '@testing-library/react'
import { describe, test, expect } from 'vitest'
import { createMemoryRouter, RouterProvider } from 'react-router'
import routes from '../src/routes'

function renderRoute(path) {
  // Reuse the application's route definitions while using
  // an in-memory router instead of a real browser URL.
  const router = createMemoryRouter(routes.routes, {
    initialEntries: [path],
  })

  return render(<RouterProvider router={router} />)
}

describe('Application routes', () => {
  test('renders the Home page at /', () => {
    renderRoute('/')

    expect(
      screen.getByRole('heading', {
        level: 1,
        name: 'Upgrade your workspace. Elevate your workflow.'
      })
    ).toBeInTheDocument()

    expect(
      screen.getByRole('main'),
    ).toHaveClass('main-content--full')
  })

  test('renders the Shop page at /shop', () => {
    renderRoute('/shop')

    expect(
      screen.getByRole('heading', {
        name: 'Shop Collection',
        level: 1,
      }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('main'),
    ).not.toHaveClass('main-content--full')
  })

  test('renders the Cart page at /cart', () => {
    renderRoute('/cart')

    expect(
      screen.getByRole('heading', { name: 'Your Cart' })
    ).toBeInTheDocument()
    expect(
      screen.getByRole('main'),
    ).not.toHaveClass('main-content--full')
  })

  test('uses the error page for an unknown route', () => {
    renderRoute('/this-page-does-not-exist')

    expect(
      screen.getByRole('heading', {
        name: "YOU'VE LEFT THE SHOP",
      })
    ).toBeInTheDocument()
  })
})
