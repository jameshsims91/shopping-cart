import {
  render,
  screen,
  within,
  fireEvent,
} from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import {
  beforeEach,
  afterEach,
  describe,
  test,
  expect,
  vi,
} from 'vitest'

import { MemoryRouter, useLocation, useNavigate } from 'react-router'

import { CartProvider } from '../src/CartProvider'
import { useCart } from '../src/useCart'
import Shop from '../src/products/shop/Shop'
import { useProducts } from '../src/useProducts'

vi.mock('../src/useProducts', () => ({
  useProducts: vi.fn(),
}))

const mockProducts = [
  {
    id: 1,
    name: 'Type 75 Mechanical Keyboard',
    slug: 'type-75-mechanical-keyboard',
    price: 129.99,
    priceCents: 12999,
    image: '/images/products/type-75-keyboard.webp',
    description: 'A compact mechanical keyboard',
    category: 'Peripherals',
    featured: true,
  },
  {
    id: 2,
    name: 'Precision Wireless Mouse',
    slug: 'precision-wireless-mouse',
    price: 69.99,
    priceCents: 6999,
    image: '/images/products/precision-wireless-mouse.webp',
    description: 'A precision wireless mouse',
    category: 'Peripherals',
    featured: false,
  },
]

const deskMat = {
  id: 103,
  name: 'Grid XL Desk Mat',
  slug: 'grid-xl-desk-mat',
  price: 34.99,
  priceCents: 3499,
  description: 'A spacious mat for your workspace.',
  category: 'Workspace',
  image: '/images/products/grid-xl-desk-mat.webp',
  featured: false,
}

const usbHub = {
  id: 104,
  name: 'Connect USB-C Hub',
  slug: 'connect-usb-c-hub',
  price: 59.99,
  priceCents: 5999,
  description: 'Expand connectivity in your workspace.',
  category: 'Connectivity',
  image: '/images/products/connect-usb-c-hub.webp',
  featured: false,
}

const notebook = {
  id: 105,
  name: 'Focus Developer Notebook',
  slug: 'focus-developer-notebook',
  price: 19.99,
  priceCents: 1999,
  description: 'Organize your ideas and daily tasks.',
  category: 'Essentials',
  image: '/images/products/focus-developer-notebook.webp',
  featured: false,
}

const categoryTestProducts = [
  ...mockProducts,
  deskMat,
  usbHub,
  notebook,
]

function renderCategoryShop(initialEntry = '/shop') {
  useProducts.mockReturnValue({
    products: categoryTestProducts,
    loading: false,
    error: null,
  })

  return renderShop(initialEntry)
}

const keyboard = mockProducts[0]
const mouse = mockProducts[1]

function ShopTestWrapper() {
  const { cartItems, cartCount, cartTotal } = useCart()

  return (
    <>
      <Shop />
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

function RouterTestControls() {
  const location = useLocation()
  const navigate = useNavigate()

  return (
    <>
      <output data-testid="current-url">
        {location.pathname}{location.search}
      </output>

      <button
        type="button"
        onClick={() => navigate(-1)}
      >
        Browser Back
      </button>

      <button
        type="button"
        onClick={() => navigate(1)}
      >
        Browser Forward
      </button>
    </>
  )
}

function renderShop(initialEntry = '/shop') {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <CartProvider>
        <ShopTestWrapper />
        <RouterTestControls />
      </CartProvider>
    </MemoryRouter>
  )
}

function getProductCard(productName) {
  const heading = screen.getByRole('heading', {
    name: productName,
  })

  return heading.closest('article')
}

function getCartItems() {
  return JSON.parse(
    screen.getByTestId('cart-items').textContent,
  )
}

function getCurrentSearchParams() {
  const currentUrl =
    screen.getByTestId('current-url').textContent

  return new URL(
    currentUrl,
    `http://localhost`,
  ).searchParams
}

function getDisplayedProductNames() {
  return screen.getAllByRole('article').map(
    (card) =>
      within(card).getByRole('heading').textContent
  )
}

describe('Shop', () => {
  beforeEach(() => {
    vi.mocked(useProducts).mockReturnValue({
      products: mockProducts,
      loading: false,
      error: null,
    })
  })

  afterEach(() => {
    vi.resetAllMocks()
  })

  test('renders the shop heading and description', () => {
    renderShop()

    expect(
      screen.getByRole('heading', {
        name: 'Shop Collection',
        level: 1,
      }),
    ).toBeInTheDocument()

    expect(
      screen.getByText('The Collection'),
    ).toBeInTheDocument()

    expect(
      screen.getByText(
        'Purposefully selected essentials for your ideal workspace.',
      ),
    ).toBeInTheDocument()
  })

  test('requests the full product catalog', () => {
    renderShop()

    expect(useProducts).toHaveBeenCalledWith()
  })

  test('renders every product in the catalog', () => {
    renderShop()

    const cards = screen.getAllByRole('article')

    expect(cards).toHaveLength(mockProducts.length)

    mockProducts.forEach((product) => {
      const card = getProductCard(product.name)

      expect(
        within(card).getByRole('heading', {
          name: product.name,
        }),
      ).toBeInTheDocument()

      expect(
        within(card).getByRole('img', {
          name: product.name,
        }),
      ).toHaveAttribute('src', product.image)

      expect(
        within(card).getByText(
          `$${product.price.toFixed(2)}`,
        ),
      ).toBeInTheDocument()
    })
  })

  test('starts each product at quantity one with decrement disabled and add enabled', () => {
    renderShop()

    mockProducts.forEach((product) => {
      const card = getProductCard(product.name)

      const quantity = within(card).getByRole('spinbutton', {
        name: `${product.name} quantity`,
      })

      expect(quantity).toHaveValue(1)
      expect(quantity).toHaveAttribute('min', '1')

      expect(
        within(card).getByRole('button', {
          name: `Decrease ${product.name} quantity`,
        }),
      ).toBeDisabled()

      expect(
        within(card).getByRole('button', {
          name: 'Add to Cart',
        }),
      ).toBeEnabled()
    })
  })

  test('increases and decreases the quantity', async () => {
    const user = userEvent.setup()

    renderShop()

    const card = getProductCard(keyboard.name)

    const quantity = within(card).getByRole('spinbutton')

    const increase = within(card).getByRole('button', {
      name: `Increase ${keyboard.name} quantity`,
    })

    const decrease = within(card).getByRole('button', {
      name: `Decrease ${keyboard.name} quantity`,
    })

    await user.click(increase)

    expect(quantity).toHaveValue(2)
    expect(decrease).toBeEnabled()

    await user.click(increase)

    expect(quantity).toHaveValue(3)

    await user.click(decrease)

    expect(quantity).toHaveValue(2)

    await user.click(decrease)

    expect(quantity).toHaveValue(1)
    expect(decrease).toBeDisabled()
  })

  test('does not allow the quantity to go below one', async () => {
    const user = userEvent.setup()

    renderShop()

    const card = getProductCard(keyboard.name)

    const quantity = within(card).getByRole('spinbutton')

    const decrease = within(card).getByRole('button', {
      name: `Decrease ${keyboard.name} quantity`,
    })

    expect(decrease).toBeDisabled()
    expect(quantity).toHaveValue(1)

    await user.click(decrease)

    expect(quantity).toHaveValue(1)

    fireEvent.change(quantity, {
      target: { value: '-3' },
    })

    expect(quantity).toHaveValue(1)

    fireEvent.change(quantity, {
      target: { value: '0' },
    })

    expect(quantity).toHaveValue(1)
    expect(decrease).toBeDisabled()
  })

  test('adds the selected quantity to the cart and resets it to one', async () => {
    const user = userEvent.setup()

    renderShop()

    const card = getProductCard(keyboard.name)

    const quantity = within(card).getByRole('spinbutton')

    const increase = within(card).getByRole('button', {
      name: `Increase ${keyboard.name} quantity`,
    })

    const addButton = within(card).getByRole('button', {
      name: 'Add to Cart',
    })

    await user.click(increase)
    await user.click(increase)

    expect(quantity).toHaveValue(3)
    expect(addButton).toBeEnabled()

    await user.click(addButton)

    expect(
      screen.getByTestId('cart-count').textContent,
    ).toBe('3')

    expect(
      screen.getByTestId('cart-total').textContent,
    ).toBe('389.97')

    expect(getCartItems()).toHaveLength(1)

    expect(getCartItems()[0]).toMatchObject({
      id: keyboard.id,
      quantity: 3,
    })

    expect(quantity).toHaveValue(1)
    expect(addButton).toBeEnabled()
  })

  test('floors decimal quantities to whole numbers', () => {
    renderShop()

    const card = getProductCard(keyboard.name)

    const quantity = within(card).getByRole('spinbutton')

    fireEvent.change(quantity, {
      target: { value: '2.8' },
    })

    expect(quantity).toHaveValue(2)
  })

  test('maintains independent quantities for different products', async () => {
    const user = userEvent.setup()

    renderShop()

    const keyboardCard = getProductCard(keyboard.name)
    const mouseCard = getProductCard(mouse.name)

    const keyboardQuantity =
      within(keyboardCard).getByRole('spinbutton')

    const mouseQuantity =
      within(mouseCard).getByRole('spinbutton')

    await user.click(
      within(keyboardCard).getByRole('button', {
        name: `Increase ${keyboard.name} quantity`,
      }),
    )

    await user.click(
      within(keyboardCard).getByRole('button', {
        name: `Increase ${keyboard.name} quantity`,
      }),
    )

    expect(keyboardQuantity).toHaveValue(3)
    expect(mouseQuantity).toHaveValue(1)

    await user.click(
      within(mouseCard).getByRole('button', {
        name: `Increase ${mouse.name} quantity`,
      }),
    )

    expect(keyboardQuantity).toHaveValue(3)
    expect(mouseQuantity).toHaveValue(2)
  })

  test('keeps the cart empty until Add to Cart is clicked', async () => {
    const user = userEvent.setup()

    renderShop()

    expect(getCartItems()).toEqual([])

    const card = getProductCard(keyboard.name)

    await user.click(
      within(card).getByRole('button', {
        name: `Increase ${keyboard.name} quantity`,
      }),
    )

    expect(
      within(card).getByRole('spinbutton'),
    ).toHaveValue(2)

    expect(
      screen.getByTestId('cart-count').textContent,
    ).toBe('0')

    expect(
      screen.getByTestId('cart-total').textContent,
    ).toBe('0.00')

    expect(getCartItems()).toEqual([])
  })

  test('allows customers to add a single product immediately', async () => {
    const user = userEvent.setup()

    renderShop()

    const card = getProductCard(keyboard.name)

    await user.click(
      within(card).getByRole('button', {
        name: 'Add to Cart',
      }),
    )

    expect(
      screen.getByTestId('cart-count').textContent,
    ).toBe('1')

    expect(
      screen.getByTestId('cart-total').textContent,
    ).toBe('129.99')

    expect(getCartItems()).toHaveLength(1)

    expect(getCartItems()[0]).toMatchObject({
      id: keyboard.id,
      quantity: 1,
    })
  })

  test('adds multiple different products with accurate cart totals', async () => {
    const user = userEvent.setup()

    renderShop()

    const keyboardCard = getProductCard(keyboard.name)
    const mouseCard = getProductCard(mouse.name)

    await user.click(
      within(keyboardCard).getByRole('button', {
        name: `Increase ${keyboard.name} quantity`,
      }),
    )

    await user.click(
      within(keyboardCard).getByRole('button', {
        name: 'Add to Cart',
      }),
    )

    await user.click(
      within(mouseCard).getByRole('button', {
        name: 'Add to Cart',
      }),
    )

    expect(
      screen.getByTestId('cart-count').textContent,
    ).toBe('3')

    expect(
      screen.getByTestId('cart-total').textContent,
    ).toBe('329.97')

    const items = getCartItems()

    expect(items).toHaveLength(2)

    expect(items).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: keyboard.id,
          quantity: 2,
        }),
        expect.objectContaining({
          id: mouse.id,
          quantity: 1,
        }),
      ]),
    )

    expect(
      within(keyboardCard).getByRole('spinbutton'),
    ).toHaveValue(1)

    expect(
      within(mouseCard).getByRole('spinbutton'),
    ).toHaveValue(1)
  })
  test('renders the product search field', () => {
    renderShop()

    expect(
      screen.getByRole('searchbox', {
        name: 'Search products',
      }),
    ).toHaveValue('')
  })

  test('filters products by name', async () => {
    const user = userEvent.setup()

    renderShop()

    await user.type(
      screen.getByRole('searchbox'),
      'Type 75',
    )

    expect(
      screen.getAllByRole('article'),
    ).toHaveLength(1)

    expect(
      screen.getByRole('heading', {
        name: keyboard.name,
      }),
    ).toBeInTheDocument()

    expect(
      screen.queryByRole('heading', {
        name: mouse.name,
      }),
    ).not.toBeInTheDocument()
  })

  test('filters products by description', async () => {
    const user = userEvent.setup()

    renderShop()

    await user.type(
      screen.getByRole('searchbox'),
      'compact',
    )

    expect(
      screen.getAllByRole('article'),
    ).toHaveLength(1)

    expect(
      screen.getByRole('heading', {
        name: keyboard.name,
      }),
    ).toBeInTheDocument()
  })

  test('filters products by category', async () => {
    const user = userEvent.setup()

    renderShop()

    await user.type(
      screen.getByRole('searchbox'),
      'Peripherals',
    )

    expect(
      screen.getAllByRole('article'),
    ).toHaveLength(2)
  })

  test.each([
    'KEYBOARD',
    'Keyboard',
    'key',
    '  keyboard  ',
  ])('normalizes and matches the query "%s"', async (query) => {
    const user = userEvent.setup()

    renderShop()

    await user.type(
      screen.getByRole('searchbox'),
      query,
    )

    expect(
      screen.getAllByRole('article'),
    ).toHaveLength(1)

    expect(
      screen.getByRole('heading', {
        name: keyboard.name,
      }),
    ).toBeInTheDocument()
  })

  test('displays all products for a whitespace-only query', async () => {
    const user = userEvent.setup()

    renderShop()

    await user.type(
      screen.getByRole('searchbox'),
      '   ',
    )

    expect(
      screen.getAllByRole('article'),
    ).toHaveLength(mockProducts.length)
  })

  test('displays a no-results message for unmatched searches', async () => {
    const user = userEvent.setup()

    renderShop()

    await user.type(
      screen.getByRole('searchbox'),
      'nonexistent-product',
    )

    const catalog = screen.getByRole('region', {
      name: 'Product catalog',
    })

    expect(
      within(catalog).getByRole('status'),
    ).toHaveTextContent('No matching products found.')

    expect(
      within(catalog).queryAllByRole('article'),
    ).toHaveLength(0)
  })

  test('restores the full catalog when the search is cleared', async () => {
    const user = userEvent.setup()

    renderShop()

    const search = screen.getByRole('searchbox')

    await user.type(search, 'keyboard')

    expect(
      screen.getAllByRole('article'),
    ).toHaveLength(1)

    await user.clear(search)

    expect(
      screen.getAllByRole('article'),
    ).toHaveLength(mockProducts.length)
  })

  test('allows filtered products to be added to the cart', async () => {
    const user = userEvent.setup()

    renderShop()

    await user.type(
      screen.getByRole('searchbox'),
      'keyboard',
    )

    const card = getProductCard(keyboard.name)

    await user.click(
      within(card).getByRole('button', {
        name: `Increase ${keyboard.name} quantity`,
      }),
    )

    await user.click(
      within(card).getByRole('button', {
        name: 'Add to Cart',
      }),
    )

    expect(
      screen.getByTestId('cart-count').textContent,
    ).toBe('2')

    expect(
      screen.getByTestId('cart-total').textContent,
    ).toBe('259.98')

    expect(getCartItems()).toHaveLength(1)

    expect(getCartItems()[0]).toMatchObject({
      id: keyboard.id,
      quantity: 2,
    })
  })

  test('preserves cart contents when search results change', async () => {
    const user = userEvent.setup()

    renderShop()

    const search = screen.getByRole('searchbox')

    await user.type(search, 'keyboard')

    await user.click(
      within(
        getProductCard(keyboard.name),
      ).getByRole('button', {
        name: 'Add to Cart',
      }),
    )

    await user.clear(search)
    await user.type(search, 'mouse')

    expect(
      screen.queryByRole('heading', {
        name: keyboard.name,
      }),
    ).not.toBeInTheDocument()

    expect(
      screen.getByTestId('cart-count').textContent,
    ).toBe('1')

    expect(getCartItems()[0]).toMatchObject({
      id: keyboard.id,
      quantity: 1,
    })
  })

  test('does not modify the original product catalog', async () => {
    const user = userEvent.setup()
    const originalProducts = structuredClone(mockProducts)

    renderShop()

    const search = screen.getByRole('searchbox')

    await user.type(search, 'keyboard')
    await user.clear(search)
    await user.type(search, 'mouse')

    expect(mockProducts).toEqual(originalProducts)
  })

  test('renders the category filters', () => {
    renderCategoryShop()

    expect(
      screen.getByRole('group', {
        name: 'Filter by category',
      }),
    ).toBeInTheDocument()

    expect(
      screen.getAllByRole('article'),
    ).toHaveLength(5)
  })

  test.each([
    ['Peripherals', 2],
    ['Workspace', 1],
    ['Connectivity', 1],
    ['Essentials', 1],
  ])('filters the %s category correctly', async (
    category,
    expectedCount,
  ) => {
    const user = userEvent.setup()

    renderCategoryShop()

    await user.click(
      screen.getByRole('button', {
        name: category,
      }),
    )

    const cards = screen.getAllByRole('article')

    expect(cards).toHaveLength(expectedCount)

    cards.forEach((card) => {
      expect(
        within(card).getByText(category, {
          exact: true,
        }),
      ).toBeInTheDocument()
    })
  })

  test('matches the exact category instead of descriptions', async () => {
    const user = userEvent.setup()

    renderCategoryShop()

    await user.click(
      screen.getByRole('button', {
        name: 'Workspace',
      }),
    )

    expect(
      screen.getAllByRole('article'),
    ).toHaveLength(1)

    expect(
      screen.getByRole('heading', {
        name: deskMat.name,
      }),
    ).toBeInTheDocument()

    expect(
      screen.queryByRole('heading', {
        name: usbHub.name,
      }),
    ).not.toBeInTheDocument()
  })

  test('restores all products when selecting All Products', async () => {
    const user = userEvent.setup()

    renderCategoryShop()

    await user.click(
      screen.getByRole('button', {
        name: 'Workspace',
      }),
    )

    expect(
      screen.getAllByRole('article'),
    ).toHaveLength(1)

    await user.click(
      screen.getByRole('button', {
        name: 'All Products',
      }),
    )

    expect(
      screen.getAllByRole('article'),
    ).toHaveLength(categoryTestProducts.length)
  })

  test('combines search and category filtering', async () => {
    const user = userEvent.setup()

    renderCategoryShop()

    await user.type(
      screen.getByRole('searchbox'),
      'workspace',
    )

    expect(
      screen.getByRole('heading', {
        name: deskMat.name,
      }),
    ).toBeInTheDocument()

    expect(
      screen.getByRole('heading', {
        name: usbHub.name,
      }),
    ).toBeInTheDocument()

    await user.click(
      screen.getByRole('button', {
        name: 'Workspace',
      }),
    )

    expect(
      screen.getAllByRole('article'),
    ).toHaveLength(1)

    expect(
      screen.getByRole('heading', {
        name: deskMat.name,
      }),
    ).toBeInTheDocument()
  })

  test('preserves the search query when changing categories', async () => {
    const user = userEvent.setup()

    renderCategoryShop()

    const search = screen.getByRole('searchbox')

    await user.type(search, 'workspace')

    await user.click(
      screen.getByRole('button', {
        name: 'Connectivity',
      }),
    )

    expect(search).toHaveValue('workspace')

    expect(
      screen.getAllByRole('article'),
    ).toHaveLength(1)

    expect(
      screen.getByRole('heading', {
        name: usbHub.name,
      }),
    ).toBeInTheDocument()
  })

  test('preserves the selected category when clearing search', async () => {
    const user = userEvent.setup()

    renderCategoryShop()

    const search = screen.getByRole('searchbox')

    await user.click(
      screen.getByRole('button', {
        name: 'Workspace',
      }),
    )

    await user.type(search, 'desk')
    await user.clear(search)

    expect(
      screen.getByRole('button', {
        name: 'Workspace',
      }),
    ).toHaveAttribute('aria-pressed', 'true')

    expect(
      screen.getAllByRole('article'),
    ).toHaveLength(1)
  })

  test('displays no results for incompatible filters', async () => {
    const user = userEvent.setup()

    renderCategoryShop()

    await user.type(
      screen.getByRole('searchbox'),
      'keyboard',
    )

    await user.click(
      screen.getByRole('button', {
        name: 'Workspace',
      }),
    )

    const catalog = screen.getByRole('region', {
      name: 'Product catalog',
    })

    expect(
      within(catalog).getByRole('status'),
    ).toHaveTextContent('No matching products found.')

    expect(
      within(catalog).queryAllByRole('article'),
    ).toHaveLength(0)
  })

  test('supports adding category-filtered products to the cart', async () => {
    const user = userEvent.setup()

    renderCategoryShop()

    await user.click(
      screen.getByRole('button', {
        name: 'Workspace',
      }),
    )

    const card = getProductCard(deskMat.name)

    await user.click(
      within(card).getByRole('button', {
        name: `Increase ${deskMat.name} quantity`,
      }),
    )

    await user.click(
      within(card).getByRole('button', {
        name: 'Add to Cart',
      }),
    )

    expect(
      screen.getByTestId('cart-count').textContent,
    ).toBe('2')

    expect(
      screen.getByTestId('cart-total').textContent,
    ).toBe('69.98')

    expect(getCartItems()[0]).toMatchObject({
      id: deskMat.id,
      quantity: 2,
    })
  })

  test('preserves cart contents when changing categories', async () => {
    const user = userEvent.setup()

    renderCategoryShop()

    await user.click(
      screen.getByRole('button', {
        name: 'Workspace',
      }),
    )

    await user.click(
      within(
        getProductCard(deskMat.name),
      ).getByRole('button', {
        name: 'Add to Cart',
      }),
    )

    await user.click(
      screen.getByRole('button', {
        name: 'Essentials',
      }),
    )

    expect(
      screen.queryByRole('heading', {
        name: deskMat.name,
      }),
    ).not.toBeInTheDocument()

    expect(
      screen.getByTestId('cart-count').textContent,
    ).toBe('1')

    expect(getCartItems()[0]).toMatchObject({
      id: deskMat.id,
      quantity: 1,
    })
  })

  test('does not modify the original category catalog', async () => {
    const user = userEvent.setup()
    const originalProducts = structuredClone(
      categoryTestProducts,
    )

    renderCategoryShop()

    await user.click(
      screen.getByRole('button', {
        name: 'Workspace',
      }),
    )

    await user.click(
      screen.getByRole('button', {
        name: 'Connectivity',
      }),
    )

    expect(categoryTestProducts).toEqual(
      originalProducts,
    )
  })
  test('applies a category from the initial URL', () => {
    renderCategoryShop('/shop?category=Workspace')

    expect(
      screen.getByRole('button', {
        name: 'Workspace',
      }),
    ).toHaveAttribute('aria-pressed', 'true')

    expect(
      screen.getAllByRole('article'),
    ).toHaveLength(1)

    expect(
      screen.getByRole('heading', {
        name: deskMat.name,
      }),
    ).toBeInTheDocument()
  })

  test('applies a search query from the initial URL', () => {
    renderCategoryShop('/shop?q=keyboard')

    expect(
      screen.getByRole('searchbox'),
    ).toHaveValue('keyboard')

    expect(
      screen.getAllByRole('article'),
    ).toHaveLength(1)

    expect(
      screen.getByRole('heading', {
        name: keyboard.name,
      }),
    ).toBeInTheDocument()
  })

  test('applies both filters from the initial URL', () => {
    renderCategoryShop(
      '/shop?q=workspace&category=Connectivity',
    )

    expect(
      screen.getByRole('searchbox'),
    ).toHaveValue('workspace')

    expect(
      screen.getByRole('button', {
        name: 'Connectivity',
      }),
    ).toHaveAttribute('aria-pressed', 'true')

    expect(
      screen.getAllByRole('article'),
    ).toHaveLength(1)

    expect(
      screen.getByRole('heading', {
        name: usbHub.name,
      }),
    ).toBeInTheDocument()
  })

  test('defaults to All Products for an invalid URL category', () => {
    renderCategoryShop('/shop?category=Invalid')

    expect(
      screen.getByRole('button', {
        name: 'All Products',
      }),
    ).toHaveAttribute('aria-pressed', 'true')

    expect(
      screen.getAllByRole('article'),
    ).toHaveLength(categoryTestProducts.length)
  })

  test('updates the URL when selecting a category', async () => {
    const user = userEvent.setup()

    renderCategoryShop()

    await user.click(
      screen.getByRole('button', {
        name: 'Workspace',
      }),
    )

    expect(
      getCurrentSearchParams().get('category'),
    ).toBe('Workspace')
  })

  test('updates the URL when entering a search query', async () => {
    const user = userEvent.setup()

    renderCategoryShop()

    await user.type(
      screen.getByRole('searchbox'),
      'keyboard',
    )

    expect(
      getCurrentSearchParams().get('q'),
    ).toBe('keyboard')
  })

  test('preserves the category when updating search', async () => {
    const user = userEvent.setup()

    renderCategoryShop('/shop?category=Workspace')

    await user.type(
      screen.getByRole('searchbox'),
      'desk',
    )

    const params = getCurrentSearchParams()

    expect(params.get('q')).toBe('desk')
    expect(params.get('category')).toBe('Workspace')
  })

  test('preserves the search query when changing categories', async () => {
    const user = userEvent.setup()

    renderCategoryShop('/shop?q=workspace')

    await user.click(
      screen.getByRole('button', {
        name: 'Connectivity',
      }),
    )

    const params = getCurrentSearchParams()

    expect(params.get('q')).toBe('workspace')
    expect(params.get('category')).toBe('Connectivity')
  })

  test('removes the search parameter when clearing search', async () => {
    const user = userEvent.setup()

    renderCategoryShop(
      '/shop?q=workspace&category=Workspace',
    )

    await user.clear(screen.getByRole('searchbox'))

    const params = getCurrentSearchParams()

    expect(params.has('q')).toBe(false)
    expect(params.get('category')).toBe('Workspace')
  })

  test('removes the category parameter when selecting All Products', async () => {
    const user = userEvent.setup()

    renderCategoryShop(
      '/shop?q=workspace&category=Workspace',
    )

    await user.click(
      screen.getByRole('button', {
        name: 'All Products',
      }),
    )

    const params = getCurrentSearchParams()

    expect(params.has('category')).toBe(false)
    expect(params.get('q')).toBe('workspace')
  })

  test('preserves unrelated URL parameters', async () => {
    const user = userEvent.setup()

    renderCategoryShop('/shop?source=homepage')

    await user.click(
      screen.getByRole('button', {
        name: 'Workspace',
      }),
    )

    await user.type(
      screen.getByRole('searchbox'),
      'desk',
    )

    const params = getCurrentSearchParams()

    expect(params.get('source')).toBe('homepage')
    expect(params.get('category')).toBe('Workspace')
    expect(params.get('q')).toBe('desk')
  })

  test('restores category selections using browser history', async () => {
    const user = userEvent.setup()

    renderCategoryShop()

    await user.click(
      screen.getByRole('button', {
        name: 'Workspace',
      }),
    )

    await user.click(
      screen.getByRole('button', {
        name: 'Connectivity',
      }),
    )

    await user.click(
      screen.getByRole('button', {
        name: 'Browser Back',
      }),
    )

    expect(
      screen.getByRole('button', {
        name: 'Workspace',
      }),
    ).toHaveAttribute('aria-pressed', 'true')

    expect(
      getCurrentSearchParams().get('category'),
    ).toBe('Workspace')

    await user.click(
      screen.getByRole('button', {
        name: 'Browser Forward',
      }),
    )

    expect(
      screen.getByRole('button', {
        name: 'Connectivity',
      }),
    ).toHaveAttribute('aria-pressed', 'true')

    expect(
      getCurrentSearchParams().get('category'),
    ).toBe('Connectivity')
  })

  test('replaces history entries when typing search queries', async () => {
    const user = userEvent.setup()

    renderCategoryShop()

    await user.click(
      screen.getByRole('button', {
        name: 'Peripherals',
      }),
    )

    await user.type(
      screen.getByRole('searchbox'),
      'keyboard',
    )

    await user.click(
      screen.getByRole('button', {
        name: 'Browser Back',
      }),
    )

    expect(
      screen.getByTestId('current-url'),
    ).toHaveTextContent(/^\/shop$/)

    expect(
      screen.getByRole('searchbox'),
    ).toHaveValue('')

    expect(
      screen.getAllByRole('article'),
    ).toHaveLength(categoryTestProducts.length)
  })

  test('preserves typed whitespace while normalizing search results', async () => {
    const user = userEvent.setup()

    renderCategoryShop()

    const search = screen.getByRole('searchbox')

    await user.type(search, '  keyboard  ')

    expect(search).toHaveValue('  keyboard  ')

    expect(
      getCurrentSearchParams().get('q'),
    ).toBe('  keyboard  ')

    expect(
      screen.getAllByRole('article'),
    ).toHaveLength(1)

    expect(
      screen.getByRole('heading', {
        name: keyboard.name,
      }),
    ).toBeInTheDocument()
  })

  test('displays the full catalog for whitespace-only URL searches', () => {
    renderCategoryShop('/shop?q=%20%20%20')

    expect(
      screen.getAllByRole('article'),
    ).toHaveLength(categoryTestProducts.length)
  })

  test('renders Featured sorting by default', () => {
    renderCategoryShop()

    expect(
      screen.getByRole('combobox', {
        name: 'Sort by',
      }),
    ).toHaveValue('featured')

    expect(getDisplayedProductNames()).toEqual([
      keyboard.name,
      mouse.name,
      deskMat.name,
      usbHub.name,
      notebook.name,
    ])
  })

  test.each([
    ['price-asc', [
      notebook.name,
      deskMat.name,
      usbHub.name,
      mouse.name,
      keyboard.name,
    ]],
    ['price-desc', [
      keyboard.name,
      mouse.name,
      usbHub.name,
      deskMat.name,
      notebook.name,
    ]],
    ['name-asc', [
      usbHub.name,
      notebook.name,
      deskMat.name,
      mouse.name,
      keyboard.name,
    ]],
    ['name-desc', [
      keyboard.name,
      mouse.name,
      deskMat.name,
      notebook.name,
      usbHub.name,
    ]],
  ])('displays products in %s order', async (
    option,
    expectedNames,
  ) => {
    const user = userEvent.setup()

    renderCategoryShop()

    await user.selectOptions(
      screen.getByRole('combobox', {
        name: 'Sort by',
      }),
      option,
    )

    expect(getDisplayedProductNames()).toEqual(
      expectedNames,
    )
  })

  test('applies sorting from the initial URL', () => {
    renderCategoryShop('/shop?sort=price-asc')

    expect(
      screen.getByRole('combobox'),
    ).toHaveValue('price-asc')

    expect(getDisplayedProductNames()).toEqual([
      notebook.name,
      deskMat.name,
      usbHub.name,
      mouse.name,
      keyboard.name,
    ])
  })

  test('defaults to Featured for an invalid URL sort', () => {
    renderCategoryShop('/shop?sort=invalid')

    expect(
      screen.getByRole('combobox'),
    ).toHaveValue('featured')
  })

  test('updates the URL when sorting changes', async () => {
    const user = userEvent.setup()

    renderCategoryShop()

    await user.selectOptions(
      screen.getByRole('combobox'),
      'price-desc',
    )

    expect(
      getCurrentSearchParams().get('sort'),
    ).toBe('price-desc')
  })

  test('preserves search and category parameters when sorting', async () => {
    const user = userEvent.setup()

    renderCategoryShop(
      '/shop?q=peripherals&category=Peripherals',
    )

    await user.selectOptions(
      screen.getByRole('combobox'),
      'price-asc',
    )

    const params = getCurrentSearchParams()

    expect(params.get('q')).toBe('peripherals')
    expect(params.get('category')).toBe('Peripherals')
    expect(params.get('sort')).toBe('price-asc')

    expect(getDisplayedProductNames()).toEqual([
      mouse.name,
      keyboard.name,
    ])
  })

  test('removes sort from the URL when selecting Featured', async () => {
    const user = userEvent.setup()

    renderCategoryShop(
      '/shop?sort=price-asc&category=Peripherals',
    )

    await user.selectOptions(
      screen.getByRole('combobox'),
      'featured',
    )

    const params = getCurrentSearchParams()

    expect(params.has('sort')).toBe(false)
    expect(params.get('category')).toBe('Peripherals')

    expect(getDisplayedProductNames()).toEqual([
      keyboard.name,
      mouse.name,
    ])
  })

  test('sorts search results without restoring excluded products', async () => {
    const user = userEvent.setup()

    renderCategoryShop('/shop?q=workspace')

    await user.selectOptions(
      screen.getByRole('combobox'),
      'price-desc',
    )

    expect(getDisplayedProductNames()).toEqual([
      usbHub.name,
      deskMat.name,
    ])
  })

  test('restores sorting preferences through browser history', async () => {
    const user = userEvent.setup()

    renderCategoryShop()

    await user.selectOptions(
      screen.getByRole('combobox'),
      'price-asc',
    )

    await user.selectOptions(
      screen.getByRole('combobox'),
      'price-desc',
    )

    await user.click(
      screen.getByRole('button', {
        name: 'Browser Back',
      }),
    )

    expect(
      screen.getByRole('combobox'),
    ).toHaveValue('price-asc')

    await user.click(
      screen.getByRole('button', {
        name: 'Browser Forward',
      }),
    )

    expect(
      screen.getByRole('combobox'),
    ).toHaveValue('price-desc')
  })

  test('preserves product quantities when sorting changes', async () => {
    const user = userEvent.setup()

    renderCategoryShop()

    await user.click(
      within(
        getProductCard(keyboard.name),
      ).getByRole('button', {
        name: `Increase ${keyboard.name} quantity`,
      }),
    )

    await user.selectOptions(
      screen.getByRole('combobox'),
      'price-asc',
    )

    expect(
      within(
        getProductCard(keyboard.name),
      ).getByRole('spinbutton', {
        name: `${keyboard.name} quantity`,
      }),
    ).toHaveValue(2)
  })

  test('preserves cart contents and catalog data when sorting', async () => {
    const user = userEvent.setup()

    const originalProducts = structuredClone(
      categoryTestProducts,
    )

    renderCategoryShop()

    await user.click(
      within(
        getProductCard(keyboard.name),
      ).getByRole('button', {
        name: 'Add to Cart',
      }),
    )

    await user.selectOptions(
      screen.getByRole('combobox'),
      'name-asc',
    )

    expect(
      screen.getByTestId('cart-count').textContent,
    ).toBe('1')

    expect(
      screen.getByTestId('cart-total').textContent,
    ).toBe('129.99')

    expect(getCartItems()[0]).toMatchObject({
      id: keyboard.id,
      quantity: 1,
    })

    expect(categoryTestProducts).toEqual(
      originalProducts,
    )
  })

  test('displays the correct filtered result count', async () => {
    const user = userEvent.setup()

    const { container } = renderCategoryShop()

    const count = container.querySelector(
      '[aria-live="polite"]'
    )

    expect(count).toHaveTextContent(
      'Showing 5 of 5 products'
    )

    await user.click(
      screen.getByRole('button', {
        name: 'Workspace',
      })
    )

    expect(count).toHaveTextContent(
      'Showing 1 of 5 products'
    )
  })

  test('resets all catalog filters while preserving unrelated parameters', async () => {
    const user = userEvent.setup()

    renderCategoryShop(
      '/shop?q=workspace&category=Workspace&sort=price-asc&source=homepage'
    )

    await user.click(
      screen.getByRole('button', {
        name: 'Clear filters',
        exact: true,
      })
    )

    expect(screen.getByRole('searchbox'))
      .toHaveValue('')

    expect(screen.getByRole('combobox'))
      .toHaveValue('featured')

    expect(
      screen.getByRole('button', {
        name: 'All Products',
      })
    ).toHaveAttribute('aria-pressed', 'true')

    expect(screen.getAllByRole('article'))
      .toHaveLength(categoryTestProducts.length)

    const params = getCurrentSearchParams()

    expect(params.has('q')).toBe(false)
    expect(params.has('category')).toBe(false)
    expect(params.has('sort')).toBe(false)
    expect(params.get('source')).toBe('homepage')
  })

  test('clears invalid URL filter parameters', async () => {
    const user = userEvent.setup()

    renderCategoryShop(
      '/shop?category=Invalid&sort=invalid'
    )

    await user.click(
      screen.getByRole('button', {
        name: 'Clear filters',
        exact: true,
      })
    )

    expect(getCurrentSearchParams().toString())
      .toBe('')
  })

  test('restores the catalog from the no-results state', async () => {
    const user = userEvent.setup()

    renderCategoryShop('/shop?q=nonexistent')

    await user.click(
      screen.getByRole('button', {
        name: 'Clear search and filters',
      })
    )

    expect(screen.getAllByRole('article'))
      .toHaveLength(categoryTestProducts.length)
  })

  test('preserves cart contents when clearing filters', async () => {
    const user = userEvent.setup()

    renderCategoryShop(
      '/shop?category=Peripherals'
    )

    await user.click(
      within(
        getProductCard(keyboard.name)
      ).getByRole('button', {
        name: 'Add to Cart',
      })
    )

    await user.click(
      screen.getByRole('button', {
        name: 'Clear filters',
        exact: true,
      })
    )

    expect(screen.getByTestId('cart-count'))
      .toHaveTextContent('1')

    expect(getCartItems()[0]).toMatchObject({
      id: keyboard.id,
      quantity: 1,
    })
  })

  test('invokes the product retry function after an API error', async () => {
    const user = userEvent.setup()
    const retry = vi.fn()

    useProducts.mockReturnValue({
      products: [],
      loading: false,
      error: new Error('API unavailable'),
      retry,
    })

    renderShop()

    await user.click(
      screen.getByRole('button', {
        name: 'Try again',
      })
    )

    expect(retry).toHaveBeenCalledTimes(1)
  })
})
