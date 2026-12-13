import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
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
    <MemoryRouter>
      <CartProvider>
        <HomeTestWrapper />
      </CartProvider>
    </MemoryRouter>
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
        level: 1,
        name: 'Upgrade your workspace. Elevate your workflow.',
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

  test('renders the hero supporting description', () => {
    renderHome()

    expect(
      screen.getByText(
        'Purposefully selected workspace essentials for developers, creators and modern professionals.',
      ),
    ).toBeInTheDocument()
  })

  test('displays the original keyboard hero image', () => {
    renderHome()

    const hero = screen.getByRole('region', {
      name: 'Upgrade your workspace. Elevate your workflow.',
    })

    const image = within(hero).getByRole('img', {
      name: 'Type 75 Mechanical Keyboard',
    })

    expect(image).toHaveAttribute(
      'src',
      `${import.meta.env.BASE_URL}images/products/type-75-keyboard.webp`,
    )

    expect(image).toHaveAttribute('width', '1200')
    expect(image).toHaveAttribute('height', '1200')
  })

  test('links Shop Collection to the shop page', () => {
    renderHome()

    expect(
      screen.getByRole('link', {
        name: 'Shop Collection',
      }),
    ).toHaveAttribute('href', '/shop')
  })

  test('links Explore Featured to the featured section', () => {
    renderHome()

    const link = screen.getByRole('link', {
      name: 'Explore Featured',
    })

    const section = screen.getByRole('region', {
      name: 'Featured Products',
    })

    expect(link).toHaveAttribute(
      'href',
      '#featured-products',
    )

    expect(section).toHaveAttribute(
      'id',
      'featured-products',
    )
  })

  test('renders the featured products section heading', () => {
    renderHome()

    expect(
      screen.getByRole('heading', {
        name: 'Featured Products',
        level: 2,
      }),
    ).toBeInTheDocument()
  })

  test('links View all products to the shop page', () => {
    renderHome()

    expect(
      screen.getByRole('link', {
        name: 'View all products',
      }),
    ).toHaveAttribute('href', '/shop')
  })

  test.each([
    {
      state: 'loading',
      loading: true,
      error: null,
      message: 'Loading featured products...',
    },
    {
      state: 'error',
      loading: false,
      error: new Error('API unavailable'),
      message:
        'Unable to load featured products. Please try again later.',
    },
    {
      state: 'empty',
      loading: false,
      error: null,
      message: 'No featured products available.',
    },
  ])('keeps the hero visible during the $state state', ({
    loading,
    error,
    message,
  }) => {
    useProducts.mockReturnValue({
      products: [],
      loading,
      error,
    })

    renderHome()

    const hero = screen.getByRole('region', {
      name: 'Upgrade your workspace. Elevate your workflow.',
    })

    expect(hero).toBeVisible()

    expect(
      within(hero).getByRole('img', {
        name: 'Type 75 Mechanical Keyboard',
      }),
    ).toBeVisible()

    expect(
      within(hero).getByRole('link', {
        name: 'Shop Collection',
      }),
    ).toBeInTheDocument()

    expect(screen.getByText(message)).toBeInTheDocument()

    expect(
      screen.queryAllByRole('article'),
    ).toHaveLength(0)
  })

  test('prioritizes loading the hero image', () => {
    renderHome()

    const hero = screen.getByRole('region', {
      name: 'Upgrade your workspace. Elevate your workflow.',
    })

    expect(
      within(hero).getByRole('img', {
        name: 'Type 75 Mechanical Keyboard',
      }),
    ).toHaveAttribute('fetchpriority', 'high')
  })

  test('renders the Shop by Category section', () => {
    renderHome()

    expect(
      screen.getByRole('heading', {
        name: 'Shop by Category',
        level: 2,
      }),
    ).toBeInTheDocument()

    expect(
      screen.getByText(
        'Everything you need to build a better workspace.',
      ),
    ).toBeInTheDocument()
  })

  test('displays all four category cards', () => {
    renderHome()

    const section = screen.getByRole('region', {
      name: 'Shop by Category',
    })

    expect(
      within(section).getAllByRole('link'),
    ).toHaveLength(4)

    for (const name of [
      'Peripherals',
      'Workspace',
      'Connectivity',
      'Essentials',
    ]) {
      expect(
        within(section).getByRole('link', {
          name: `Explore ${name}`,
        }),
      ).toBeInTheDocument()
    }
  })

  test('displays the correct category photographs', () => {
    renderHome()

    const section = screen.getByRole('region', {
      name: 'Shop by Category',
    })

    const expectedImages = [
      ['Peripherals', 'type-75-keyboard.webp'],
      ['Workspace', 'elevate-monitor-stand.webp'],
      ['Connectivity', 'connect-usb-c-hub.webp'],
      ['Essentials', 'focus-developer-notebook.webp'],
    ]

    for (const [name, filename] of expectedImages) {
      const card = within(section).getByRole('link', {
        name: `Explore ${name}`,
      })

      expect(
        within(card).getByAltText(''),
      ).toHaveAttribute(
        'src',
        `${import.meta.env.BASE_URL}images/products/${filename}`,
      )
    }
  })

  test.each([
    {
      state: 'loading',
      loading: true,
      error: null,
    },
    {
      state: 'error',
      loading: false,
      error: new Error('API unavailable'),
    },
    {
      state: 'empty',
      loading: false,
      error: null,
    },
  ])('keeps category navigation available during the $state state', ({
    loading,
    error,
  }) => {
    useProducts.mockReturnValue({
      products: [],
      loading,
      error,
    })

    renderHome()

    const section = screen.getByRole('region', {
      name: 'Shop by Category',
    })

    expect(section).toBeVisible()

    expect(
      within(section).getAllByRole('link'),
    ).toHaveLength(4)
  })
})
