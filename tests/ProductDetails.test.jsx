import { render, screen, fireEvent } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Routes, Route } from 'react-router'
import {
  beforeEach,
  describe,
  expect,
  test,
  vi,
} from 'vitest'

import ProductDetails from '../src/products/details/ProductDetails'
import { useProduct } from '../src/useProduct'
import { useProducts } from '../src/useProducts'
import { useCart } from '../src/useCart'

vi.mock('../src/useProduct', () => ({
  useProduct: vi.fn(),
}))

vi.mock('../src/useProducts', () => ({
  useProducts: vi.fn(),
}))

vi.mock('../src/useCart', () => ({
  useCart: vi.fn(),
}))

const mockAddToCart = vi.fn()
const mockRetry = vi.fn()

const mockProduct = {
  id: 1,
  name: 'Type 75 Mechanical Keyboard',
  slug: 'type-75-mechanical-keyboard',
  price: 129.99,
  priceCents: 12999,
  description: 'A compact mechanical keyboard',
  category: 'Peripherals',
  image: '/images/products/type-75-keyboard.webp',
  featured: true,
}

function renderProductDetails(
  slug = mockProduct.slug,
) {
  return render(
    <MemoryRouter initialEntries={[`/shop/${slug}`]}>
      <Routes>
        <Route
          path="/shop/:slug"
          element={<ProductDetails />}
        />
        <Route
          path="/shop"
          element={<h1>Shop Collection</h1>}
        />
        <Route
          path="/cart"
          element={<h1>Shopping Cart</h1>}
        />
      </Routes>
    </MemoryRouter>
  )
}

describe('ProductDetails', () => {
  beforeEach(() => {
    vi.resetAllMocks()

    vi.mocked(useProduct).mockReturnValue({
      product: mockProduct,
      loading: false,
      error: null,
      notFound: false,
      retry: mockRetry,
    })

    vi.mocked(useProducts).mockReturnValue({
      products: [],
      loading: false,
      error: null,
      retry: vi.fn(),
    })

    vi.mocked(useCart).mockReturnValue({
      addToCart: mockAddToCart,
    })
  })

  test('requests the product using the route slug', () => {
    renderProductDetails()

    expect(useProduct).toHaveBeenCalledWith(
      mockProduct.slug,
    )
  })

  test('displays the product information', () => {
    renderProductDetails()

    expect(
      screen.getByRole('heading', {
        level: 1,
        name: mockProduct.name,
      }),
    ).toBeInTheDocument()

    expect(
      screen.getByText('$129.99'),
    ).toBeInTheDocument()

    expect(
      screen.getByText(mockProduct.description),
    ).toBeInTheDocument()

    expect(
      screen.getByRole('img', {
        name: mockProduct.name,
      }),
    ).toHaveAttribute('src', mockProduct.image)
  })

  test('provides accessible breadcrumb navigation', () => {
    renderProductDetails()

    const breadcrumb = screen.getByRole('navigation', {
      name: 'Breadcrumb',
    })

    expect(breadcrumb).toContainElement(
      screen.getByRole('link', { name: 'Home' }),
    )

    expect(breadcrumb).toContainElement(
      screen.getByRole('link', {
        name: 'Shop',
        exact: true,
      }),
    )

    expect(
      breadcrumb.querySelector('[aria-current="page"]'),
    ).toHaveTextContent(mockProduct.name)
  })

  test('links to the product category', () => {
    renderProductDetails()

    expect(
      screen.getByRole('link', {
        name: mockProduct.category,
      }),
    ).toHaveAttribute(
      'href',
      '/shop?category=Peripherals',
    )
  })

  test('starts at quantity one with decrement disabled', () => {
    renderProductDetails()

    expect(
      screen.getByRole('spinbutton', {
        name: 'Quantity',
      }),
    ).toHaveValue(1)

    expect(
      screen.getByRole('button', {
        name: 'Decrease quantity',
      }),
    ).toBeDisabled()
  })

  test('increases and decreases the quantity', async () => {
    const user = userEvent.setup()

    renderProductDetails()

    const quantity = screen.getByRole('spinbutton')

    await user.click(
      screen.getByRole('button', {
        name: 'Increase quantity',
      }),
    )

    expect(quantity).toHaveValue(2)

    await user.click(
      screen.getByRole('button', {
        name: 'Decrease quantity',
      }),
    )

    expect(quantity).toHaveValue(1)
  })

  test('normalizes invalid and fractional quantities', () => {
    renderProductDetails()

    const quantity = screen.getByRole('spinbutton')

    fireEvent.change(quantity, {
      target: { value: '-5' },
    })

    expect(quantity).toHaveValue(1)

    fireEvent.change(quantity, {
      target: { value: '0' },
    })

    expect(quantity).toHaveValue(1)

    fireEvent.change(quantity, {
      target: { value: '3.8' },
    })

    expect(quantity).toHaveValue(3)

    fireEvent.change(quantity, {
      target: { value: '' },
    })

    expect(quantity).toHaveValue(1)
  })

  test('adds the selected quantity and resets to one', async () => {
    const user = userEvent.setup()

    renderProductDetails()

    const increase = screen.getByRole('button', {
      name: 'Increase quantity',
    })

    await user.click(increase)
    await user.click(increase)

    await user.click(
      screen.getByRole('button', {
        name: 'Add to Cart',
      }),
    )

    expect(mockAddToCart).toHaveBeenCalledExactlyOnceWith(
      mockProduct,
      3,
    )

    expect(
      screen.getByRole('spinbutton'),
    ).toHaveValue(1)
  })

  test('does not add a product automatically', () => {
    renderProductDetails()

    expect(mockAddToCart).not.toHaveBeenCalled()
  })

  test('navigates to the shopping cart', async () => {
    const user = userEvent.setup()

    renderProductDetails()

    await user.click(
      screen.getByRole('link', {
        name: 'View Cart',
      }),
    )

    expect(
      screen.getByRole('heading', {
        name: 'Shopping Cart',
      }),
    ).toBeInTheDocument()
  })

  test('displays the loading state', () => {
    vi.mocked(useProduct).mockReturnValue({
      product: null,
      loading: true,
      error: null,
      notFound: false,
      retry: mockRetry,
    })

    renderProductDetails()

    expect(
      screen.getByRole('status'),
    ).toHaveTextContent('Loading product...')

    expect(
      screen.queryByRole('button', {
        name: 'Add to Cart',
      }),
    ).not.toBeInTheDocument()
  })

  test('displays the API error state', () => {
    vi.mocked(useProduct).mockReturnValue({
      product: null,
      loading: false,
      error: new Error('API unavailable'),
      notFound: false,
      retry: mockRetry,
    })

    renderProductDetails()

    expect(
      screen.getByRole('alert'),
    ).toHaveTextContent('Unable to load product.')

    expect(
      screen.getByRole('button', {
        name: 'Try again',
      }),
    ).toBeEnabled()
  })

  test('retries a failed product request', async () => {
    const user = userEvent.setup()

    vi.mocked(useProduct).mockReturnValue({
      product: null,
      loading: false,
      error: new Error('API unavailable'),
      notFound: false,
      retry: mockRetry,
    })

    renderProductDetails()

    await user.click(
      screen.getByRole('button', {
        name: 'Try again',
      }),
    )

    expect(mockRetry).toHaveBeenCalledTimes(1)
  })

  test('displays the product not-found state', () => {
    vi.mocked(useProduct).mockReturnValue({
      product: null,
      loading: false,
      error: null,
      notFound: true,
      retry: mockRetry,
    })

    renderProductDetails('nonexistent-product')

    expect(
      screen.getByRole('heading', {
        name: 'Product not found',
      }),
    ).toBeInTheDocument()

    expect(
      screen.queryByRole('button', {
        name: 'Try again',
      }),
    ).not.toBeInTheDocument()
  })

  test('returns to Shop from the not-found state', async () => {
    const user = userEvent.setup()

    vi.mocked(useProduct).mockReturnValue({
      product: null,
      loading: false,
      error: null,
      notFound: true,
      retry: mockRetry,
    })

    renderProductDetails('nonexistent-product')

    await user.click(
      screen.getByRole('link', {
        name: 'Return to Shop',
      }),
    )

    expect(
      screen.getByRole('heading', {
        name: 'Shop Collection',
      }),
    ).toBeInTheDocument()
  })

  test('sets the product-specific page title', () => {
    renderProductDetails()

    expect(document.title).toBe(
      `${mockProduct.name} | STACK / SUPPLY`
    )
  })

  test('sets the loading page title', () => {
    vi.mocked(useProduct).mockReturnValue({
      product: null,
      loading: true,
      error: null,
      notFound: false,
      retry: mockRetry,
    })

    renderProductDetails()

    expect(document.title).toBe(
      'Loading Product | STACK / SUPPLY'
    )
  })

  test('sets the API error page title', () => {
    vi.mocked(useProduct).mockReturnValue({
      product: null,
      loading: false,
      error: new Error('API unavailable'),
      notFound: false,
      retry: mockRetry,
    })

    renderProductDetails()

    expect(document.title).toBe(
      'Unable to Load Product | STACK / SUPPLY'
    )
  })

  test('sets the product not-found page title', () => {
    vi.mocked(useProduct).mockReturnValue({
      product: null,
      loading: false,
      error: null,
      notFound: true,
      retry: mockRetry,
    })

    renderProductDetails('nonexistent-product')

    expect(document.title).toBe(
      'Product Not Found | STACK / SUPPLY'
    )
  })
})
