import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import {
  beforeEach,
  afterEach,
  describe,
  test,
  expect,
  vi,
} from 'vitest'

import { CartProvider } from '../src/CartProvider'
import { useCart } from '../src/useCart'
import { useProducts } from '../src/useProducts'
import Home from '../src/products/home/Home'

vi.mock('../src/useProducts', () => ({
  useProducts: vi.fn(),
}))

const mockFeaturedProducts = [
  {
    id: 1,
    name: 'Type 75 Mechanical Keyboard',
    slug: 'type-75-mechanical-keyboard',
    price: 129.99,
    priceCents: 12999,
    image: '/images/products/type-75-keyboard.webp',
    category: 'Peripherals',
    featured: true,
  },
  {
    id: 3,
    name: 'Studio Wireless Headphones',
    slug: 'studio-wireless-headphones',
    price: 149.99,
    priceCents: 14999,
    image: '/images/products/studio-wireless-headphones.webp',
    category: 'Peripherals',
    featured: true,
  },
  {
    id: 5,
    name: 'Elevate Monitor Stand',
    slug: 'elevate-monitor-stand',
    price: 89.99,
    priceCents: 8999,
    image: '/images/products/elevate-monitor-stand.webp',
    category: 'Workspace',
    featured: true,
  },
]

function HomeTestWrapper() {
  const { cartItems, cartCount, cartTotal } = useCart()

  return (
    <>
      <Home />
      <output data-testid="cart-count">
        {cartCount}
      </output>
      <output data-testid="cart-total">
        {cartTotal.toFixed(2)}
      </output>
      <output data-testid="cart-items">
        {JSON.stringify(cartItems)}
      </output>
    </>
  )
}

function renderHome() {
  return render(
    <CartProvider>
      <HomeTestWrapper />
    </CartProvider>
  )
}

describe('Home', () => {
  beforeEach(() => {
    vi.mocked(useProducts).mockReturnValue({
      products: mockFeaturedProducts,
      loading: false,
      error: null,
    })
  })

  afterEach(() => {
    vi.resetAllMocks()
  })

  test('renders the page heading', () => {
    renderHome()

    expect(
      screen.getByRole('heading', {
        name: 'Checkout the Merch!',
      }),
    ).toBeInTheDocument()
  })

  test('requests featured products from the custom hook', () => {
    renderHome()

    expect(useProducts).toHaveBeenCalledWith({
      featured: true,
    })
  })

  test('displays the three designated featured products', () => {
    renderHome()

    const cards = screen.getAllByRole('article')

    expect(cards).toHaveLength(3)

    const names = cards.map(
      (card) => within(card).getByRole('heading').textContent,
    )

    expect(new Set(names).size).toBe(3)

    expect(names).toEqual(
      mockFeaturedProducts.map((product) => product.name),
    )
  })

  test('displays product images and formatted prices', () => {
    renderHome()

    const cards = screen.getAllByRole('article')

    cards.forEach((card) => {
      const name = within(card).getByRole('heading').textContent

      const product = mockFeaturedProducts.find(
        (item) => item.name === name,
      )

      expect(
        within(card).getByRole('img', { name }),
      ).toHaveAttribute('src', product.image)

      expect(
        within(card).getByText(`$${product.price.toFixed(2)}`),
      ).toBeInTheDocument()
    })
  })

  test('starts each product at quantity one', () => {
    renderHome()

    const quantities = screen.getAllByRole('spinbutton')

    expect(quantities).toHaveLength(3)

    quantities.forEach((input) => {
      expect(input).toHaveValue(1)
      expect(input).toHaveAttribute('min', '1')
    })

    screen.getAllByRole('button', {
      name: 'Add to Cart',
    }).forEach((button) => {
      expect(button).toBeEnabled()
    })

    screen.getAllByRole('button', {
      name: /decrease .* quantity/i,
    }).forEach((button) => {
      expect(button).toBeDisabled()
    })
  })

  test('keeps the cart empty when featured products render', () => {
    renderHome()

    expect(
      screen.getByTestId('cart-count').textContent,
    ).toBe('0')

    expect(
      screen.getByTestId('cart-total').textContent,
    ).toBe('0.00')

    expect(
      JSON.parse(screen.getByTestId('cart-items').textContent),
    ).toEqual([])
  })

  test('increases quantity, adds to cart, and resets to one', async () => {
    const user = userEvent.setup()

    renderHome()

    const firstCard = screen.getAllByRole('article')[0]

    const name = within(firstCard)
      .getByRole('heading')
      .textContent

    const product = mockFeaturedProducts.find(
      (item) => item.name === name,
    )

    const input = within(firstCard).getByRole('spinbutton')

    const increaseButton = within(firstCard).getByRole('button', {
      name: `Increase ${name} quantity`,
    })

    const addButton = within(firstCard).getByRole('button', {
      name: 'Add to Cart',
    })

    expect(input).toHaveValue(1)
    expect(addButton).toBeEnabled()

    await user.click(increaseButton)
    await user.click(increaseButton)

    expect(input).toHaveValue(3)
    expect(addButton).toBeEnabled()

    expect(
      screen.getByTestId('cart-count').textContent,
    ).toBe('0')

    expect(
      screen.getByTestId('cart-total').textContent,
    ).toBe('0.00')

    await user.click(addButton)

    expect(
      screen.getByTestId('cart-count').textContent,
    ).toBe('3')

    expect(
      screen.getByTestId('cart-total').textContent,
    ).toBe((product.price * 3).toFixed(2))

    expect(input).toHaveValue(1)
    expect(addButton).toBeEnabled()
  })

  test('displays loading state', () => {
    vi.mocked(useProducts).mockReturnValue({
      products: [],
      loading: true,
      error: null,
    })

    renderHome()

    const loadingMessage = screen.getByText(
      'Loading featured products...',
    )

    expect(loadingMessage).toBeInTheDocument()
    expect(loadingMessage).toHaveAttribute('role', 'status')

    expect(screen.queryAllByRole('article')).toHaveLength(0)
  })

  test('displays error state', () => {
    vi.mocked(useProducts).mockReturnValue({
      products: [],
      loading: false,
      error: new Error('Network error'),
    })

    renderHome()

    expect(
      screen.getByRole('alert'),
    ).toHaveTextContent('Unable to load featured products')

    expect(screen.queryAllByRole('article')).toHaveLength(0)
  })

  test('displays empty state', () => {
    vi.mocked(useProducts).mockReturnValue({
      products: [],
      loading: false,
      error: null,
    })

    renderHome()

    expect(
      screen.getByText(/no featured products available/i),
    ).toBeInTheDocument()

    expect(screen.queryAllByRole('article')).toHaveLength(0)
  })

  test('keeps the same featured products when quantity changes', async () => {
    const user = userEvent.setup()

    renderHome()

    const getProductNames = () =>
      screen.getAllByRole('article').map(
        (card) =>
          within(card).getByRole('heading').textContent,
      )

    const namesBefore = getProductNames()

    const firstCard = screen.getAllByRole('article')[0]

    const increaseButton = within(firstCard).getByRole('button', {
      name: /increase .* quantity/i,
    })

    await user.click(increaseButton)

    expect(getProductNames()).toEqual(namesBefore)

    expect(
      within(firstCard).getByRole('spinbutton'),
    ).toHaveValue(2)

    expect(
      screen.getByTestId('cart-count').textContent,
    ).toBe('0')
  })
})
