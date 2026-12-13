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

function renderShop() {
  return render(
    <CartProvider>
      <ShopTestWrapper />
    </CartProvider>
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
        name: 'Welcome to the Shop',
      }),
    ).toBeInTheDocument()

    expect(
      screen.getByText('Browse our awesome products here!'),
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
})
