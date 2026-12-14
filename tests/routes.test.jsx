import { render, screen } from '@testing-library/react'
import { describe, test, expect } from 'vitest'
import { createMemoryRouter, RouterProvider, matchRoutes, } from 'react-router'
import routes from '../src/routes'
import ProductDetails from '../src/products/details/ProductDetails'
import CheckoutSuccess from '../src/checkout/CheckoutSuccess'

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
        name: "Page not found.",
      })
    ).toBeInTheDocument()
  })

  test('matches the dynamic product details route', () => {
    const matches = matchRoutes(
      routes.routes,
      '/shop/type-75-mechanical-keyboard',
    )

    const productRoute = matches?.at(-1)

    expect(productRoute).toBeDefined()

    expect(productRoute.route.path).toBe('shop/:slug')

    expect(productRoute.params.slug).toBe(
      'type-75-mechanical-keyboard',
    )

    expect(productRoute.route.element.type).toBe(
      ProductDetails,
    )
  })

  test('matches product details with the deployment basename', () => {
    const matches = matchRoutes(
      routes.routes,
      '/shopping-cart/shop/precision-wireless-mouse',
      '/shopping-cart/',
    )

    const productRoute = matches?.at(-1)

    expect(productRoute).toBeDefined()

    expect(productRoute.params.slug).toBe(
      'precision-wireless-mouse',
    )

    expect(productRoute.route.element.type).toBe(
      ProductDetails,
    )
  })

  test('renders the checkout return page', () => {
    renderRoute(
      '/checkout/success?session_id=cs_test_example'
    )

    expect(
      screen.getByRole('heading', {
        name: 'Checkout return received.',
        level: 1,
      })
    ).toBeInTheDocument()
  })

  test('sets the checkout return page title', () => {
    renderRoute(
      '/checkout/success?session_id=cs_test_example'
    )

    expect(document.title).toBe(
      'Checkout Return | STACK / SUPPLY'
    )
  })

  test('matches the checkout route with the deployment basename', () => {
    const matches = matchRoutes(
      routes.routes,
      '/shopping-cart/checkout/success',
      '/shopping-cart/'
    )

    const checkoutRoute = matches?.at(-1)

    expect(checkoutRoute).toBeDefined()

    expect(checkoutRoute.route.element.type).toBe(
      CheckoutSuccess
    )
  })

  test('renders the unavailable state without a session reference', () => {
    renderRoute('/checkout/success')

    expect(
      screen.getByRole('heading', {
        name: 'Checkout session unavailable.',
      })
    ).toBeInTheDocument()
  })
})
