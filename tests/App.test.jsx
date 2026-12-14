
import { render, screen, within } from '@testing-library/react'
import { describe, test, expect } from 'vitest'
import { MemoryRouter, Route, Routes } from 'react-router'
import App from '../src/App'
import { useCart } from '../src/useCart'

function TestPage() {
  return <h1>Test page content</h1>
}

function CartContextTestPage() {
  const { cartCount, addToCart } = useCart()

  return (
    <>
      <p>Cart count: {cartCount}</p>
      <button
        onClick={() =>
          addToCart({
            id: 999,
            name: 'Test Shirt',
            price: 20,
          })
        }
      >
        Add test product
      </button>
    </>
  )
}

function renderApp(initialEntry = '/') {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <Routes>
        <Route path="/" element={<App />}>
          <Route index element={<TestPage />} />
          <Route path="shop" element={<TestPage />} />
          <Route path="cart" element={<TestPage />} />
          <Route
            path="cart-test"
            element={<CartContextTestPage />}
          />
        </Route>
      </Routes>
    </MemoryRouter>
  )
}

describe('App', () => {
  test('renders the navigation bar', () => {
    renderApp()

    const navigation = screen.getByRole('navigation', {
      name: 'Main navigation'
    })

    expect(navigation).toBeInTheDocument()

    expect(
      within(navigation).getByRole('link', {
        name: 'Home',
      }),
    ).toBeInTheDocument()

    expect(
      within(navigation).getByRole('link', {
        name: 'Shop',
      }),
    ).toBeInTheDocument()
  })

  test('renders routed content inside the main element', () => {
    renderApp()

    const main = screen.getByRole('main')

    expect(main).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { name: 'Test page content' })
    ).toBeInTheDocument()
    expect(main).toContainElement(
      screen.getByRole('heading', { name: 'Test page content' })
    )
  })

  test('provides cart context to routed page components', async () => {
    const { default: userEvent } = await import('@testing-library/user-event')

    renderApp('/cart-test')

    expect(screen.getByText('Cart count: 0')).toBeInTheDocument()

    await userEvent.click(
      screen.getByRole('button', { name: 'Add test product' })
    )

    expect(screen.getByText('Cart count: 1')).toBeInTheDocument()
  })

  test('renders the shared footer', () => {
    renderApp()

    const footer = screen.getByRole('contentinfo')

    expect(footer).toBeInTheDocument()

    expect(
      within(footer).getByRole('link', {
        name: 'STACK / SUPPLY home',
      }),
    ).toBeInTheDocument()
  })

  test('renders the footer outside and after the main content', () => {
    renderApp()

    const main = screen.getByRole('main')
    const footer = screen.getByRole('contentinfo')

    expect(main).not.toContainElement(footer)

    expect(main.nextElementSibling).toBe(footer)
  })

  test('renders the shared footer on a nested route', () => {
    renderApp('/cart-test')

    expect(
      screen.getByText('Cart count: 0'),
    ).toBeInTheDocument()

    expect(
      screen.getByRole('contentinfo'),
    ).toBeInTheDocument()
  })

  test('sets the Home page title', () => {
    renderApp('/')

    expect(document.title).toBe(
      'STACK / SUPPLY — Upgrade Your Workspace'
    )
  })

  test('sets the Shop page title', () => {
    renderApp('/shop')

    expect(document.title).toBe(
      'Shop Collection | STACK / SUPPLY'
    )
  })

  test('preserves the Shop title with search parameters', () => {
    renderApp('/shop?category=Peripherals&q=keyboard')

    expect(document.title).toBe(
      'Shop Collection | STACK / SUPPLY'
    )
  })

  test('sets the Cart page title', () => {
    renderApp('/cart')

    expect(document.title).toBe(
      'Your Cart | STACK / SUPPLY'
    )
  })
})
