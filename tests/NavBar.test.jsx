import { useCart } from '../src/useCart'
import userEvent from '@testing-library/user-event'
import { render, screen } from '@testing-library/react'
import { describe, test, expect } from 'vitest'
import { MemoryRouter, useLocation } from 'react-router'
import { CartProvider } from '../src/CartProvider'
import NavBar from '../src/nav-bar/NavBar'

const mockProduct = {
  id: 1,
  name: 'Type 75 Mechanical Keyboard',
  price: 129.99,
  priceCents: 12999,
  image: '/images/products/type-75-keyboard.webp',
  category: 'Peripherals',
  featured: true,
}

function LocationDisplay() {
  const location = useLocation()

  return (
    <output data-testid="current-route">
      {location.pathname}
    </output>
  )
}

function CartTestControls() {
  const { addToCart, removeFromCart } = useCart()

  return (
    <>
      <button
        type="button"
        onClick={() => addToCart(mockProduct, 1)}
      >
        Add one product
      </button>

      <button
        type="button"
        onClick={() => addToCart(mockProduct, 2)}
      >
        Add two products
      </button>

      <button
        type="button"
        onClick={() => removeFromCart(mockProduct.id)}
      >
        Remove product
      </button>
    </>
  )
}

function renderNavBar(initialRoute = '/') {
  return render(
    <MemoryRouter initialEntries={[initialRoute]}>
      <CartProvider>
        <NavBar />
        <LocationDisplay />
        <CartTestControls />
      </CartProvider>
    </MemoryRouter>
  )
}

describe('NavBar', () => {
  test('renders the Home, Shop, and Cart links', () => {
    renderNavBar()

    expect(
      screen.getByRole('link', { name: 'Home' }),
    ).toBeInTheDocument()

    expect(
      screen.getByRole('link', { name: 'Shop' }),
    ).toBeInTheDocument()

    expect(
      screen.getByRole('link', { name: 'Cart(0)' }),
    ).toBeInTheDocument()
  })

  test('links point to the correct routes', () => {
    renderNavBar()

    expect(
      screen.getByRole('link', { name: 'Home' }),
    ).toHaveAttribute('href', '/')

    expect(
      screen.getByRole('link', { name: 'Shop' }),
    ).toHaveAttribute('href', '/shop')

    expect(
      screen.getByRole('link', { name: 'Cart(0)' }),
    ).toHaveAttribute('href', '/cart')
  })

  test('displays the initial cart item count', () => {
    renderNavBar()

    expect(
      screen.getByRole('link', { name: 'Cart(0)' }),
    ).toHaveTextContent('0')
  })

  test('updates the cart count when a product is added', async () => {
    const user = userEvent.setup()

    renderNavBar()

    await user.click(
      screen.getByRole('button', {
        name: 'Add one product',
      }),
    )

    expect(
      screen.getByRole('link', { name: 'Cart(1)' }),
    ).toHaveTextContent('1')
  })

  test('renders the brand link and navigates home', async () => {
    const user = userEvent.setup()

    renderNavBar('/shop')

    const brandLink = screen.getByRole('link', {
      name: 'STACK / SUPPLY',
    })

    expect(brandLink).toHaveAttribute('href', '/')

    await user.click(brandLink)

    expect(
      screen.getByTestId('current-route').textContent,
    ).toBe('/')
  })

  test('identifies Home as the active route', () => {
    renderNavBar('/')

    expect(
      screen.getByRole('link', { name: 'Home' }),
    ).toHaveAttribute('aria-current', 'page')

    expect(
      screen.getByRole('link', { name: 'Shop' }),
    ).not.toHaveAttribute('aria-current')
  })

  test('identifies Shop as the active route', () => {
    renderNavBar('/shop')

    expect(
      screen.getByRole('link', { name: 'Shop' }),
    ).toHaveAttribute('aria-current', 'page')

    expect(
      screen.getByRole('link', { name: 'Home' }),
    ).not.toHaveAttribute('aria-current')
  })

  test('identifies Cart as the active route', () => {
    renderNavBar('/cart')

    expect(
      screen.getByRole('link', { name: 'Cart(0)' }),
    ).toHaveAttribute('aria-current', 'page')

    expect(
      screen.getByRole('link', { name: 'Home' }),
    ).not.toHaveAttribute('aria-current')

    expect(
      screen.getByRole('link', { name: 'Shop' }),
    ).not.toHaveAttribute('aria-current')
  })

  test('toggles the mobile navigation menu', async () => {
    const user = userEvent.setup()

    renderNavBar()

    const menuButton = screen.getByRole('button', {
      name: 'Open menu',
    })

    expect(menuButton).toHaveAttribute(
      'aria-expanded',
      'false',
    )

    await user.click(menuButton)

    expect(
      screen.getByRole('button', { name: 'Close menu' }),
    ).toHaveAttribute('aria-expanded', 'true')

    await user.click(menuButton)

    expect(
      screen.getByRole('button', { name: 'Open menu' }),
    ).toHaveAttribute('aria-expanded', 'false')
  })

  test('connects the menu button to its navigation list', () => {
    renderNavBar()

    const menuButton = screen.getByRole('button', {
      name: 'Open menu',
    })

    const controlledId =
      menuButton.getAttribute('aria-controls')

    expect(controlledId).toBeTruthy()

    expect(
      screen.getByRole('list'),
    ).toHaveAttribute('id', controlledId)
  })

  test('closes the menu when a navigation link is selected', async () => {
    const user = userEvent.setup()

    renderNavBar()

    await user.click(
      screen.getByRole('button', { name: 'Open menu' }),
    )

    await user.click(
      screen.getByRole('link', { name: 'Shop' }),
    )

    expect(
      screen.getByTestId('current-route').textContent,
    ).toBe('/shop')

    expect(
      screen.getByRole('button', { name: 'Open menu' }),
    ).toHaveAttribute('aria-expanded', 'false')

    expect(
      screen.getByRole('link', { name: 'Shop' }),
    ).toHaveAttribute('aria-current', 'page')
  })

  test('closes the menu with Escape and restores focus', async () => {
    const user = userEvent.setup()

    renderNavBar()

    const menuButton = screen.getByRole('button', {
      name: 'Open menu',
    })

    await user.click(menuButton)

    screen.getByRole('link', { name: 'Shop' }).focus()

    await user.keyboard('{Escape}')

    expect(menuButton).toHaveAttribute(
      'aria-expanded',
      'false',
    )

    expect(menuButton).toHaveFocus()
  })

  test('displays the combined quantity of products in the cart', async () => {
    const user = userEvent.setup()

    renderNavBar()

    await user.click(
      screen.getByRole('button', {
        name: 'Add one product',
      }),
    )

    await user.click(
      screen.getByRole('button', {
        name: 'Add two products',
      }),
    )

    expect(
      screen.getByRole('link', { name: 'Cart(3)' }),
    ).toHaveTextContent('3')
  })

  test('updates the cart badge when a product is removed', async () => {
    const user = userEvent.setup()

    renderNavBar()

    await user.click(
      screen.getByRole('button', {
        name: 'Add two products',
      }),
    )

    expect(
      screen.getByRole('link', { name: 'Cart(2)' }),
    ).toHaveTextContent('2')

    await user.click(
      screen.getByRole('button', {
        name: 'Remove product',
      }),
    )

    expect(
      screen.getByRole('link', { name: 'Cart(0)' }),
    ).toHaveTextContent('0')
  })

  test('links Membership to the correct route', () => {
    renderNavBar()

    expect(
      screen.getByRole('link', {
        name: 'Membership',
      })
    ).toHaveAttribute('href', '/membership')
  })

  test('identifies Membership as the active route', () => {
    renderNavBar('/membership')

    expect(
      screen.getByRole('link', {
        name: 'Membership',
      })
    ).toHaveAttribute('aria-current', 'page')

    expect(
      screen.getByRole('link', {
        name: 'Home',
      })
    ).not.toHaveAttribute('aria-current')

    expect(
      screen.getByRole('link', {
        name: 'Shop',
      })
    ).not.toHaveAttribute('aria-current')
  })

  test('does not mark Membership active on the Shop page', () => {
    renderNavBar('/shop')

    expect(
      screen.getByRole('link', {
        name: 'Membership',
      })
    ).not.toHaveAttribute('aria-current')
  })

  test('navigates to Membership and closes the mobile menu', async () => {
    const user = userEvent.setup()

    renderNavBar()

    await user.click(
      screen.getByRole('button', {
        name: 'Open menu',
      })
    )

    await user.click(
      screen.getByRole('link', {
        name: 'Membership',
      })
    )

    expect(
      screen.getByTestId('current-route')
    ).toHaveTextContent('/membership')

    expect(
      screen.getByRole('button', {
        name: 'Open menu',
      })
    ).toHaveAttribute('aria-expanded', 'false')

    expect(
      screen.getByRole('link', {
        name: 'Membership',
      })
    ).toHaveAttribute('aria-current', 'page')
  })
})
