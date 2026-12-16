import { render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import {
  beforeEach,
  afterEach,
  describe,
  expect,
  test,
  vi,
} from 'vitest'

import Shop from '../src/products/shop/Shop'
import { useProducts } from '../src/useProducts'
import { useCart } from '../src/useCart'

vi.mock('../src/useProducts', () => ({
  useProducts: vi.fn(),
}))

vi.mock('../src/useCart', () => ({
  useCart: vi.fn(),
}))

const mockAddToCart = vi.fn()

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

describe('Shop product loading UI', () => {
  beforeEach(() => {
    vi.mocked(useProducts).mockReturnValue({
      products: [],
      loading: true,
      error: null,
    })

    vi.mocked(useCart).mockReturnValue({
      addToCart: mockAddToCart,
    })
  })

  afterEach(() => {
    vi.resetAllMocks()
  })

  test('displays a loading message while fetching products', () => {
    render(<Shop />, {
      wrapper: MemoryRouter,
    })

    expect(
      screen.getByText(/loading products/i),
    ).toBeInTheDocument()

    expect(screen.queryAllByRole('article')).toHaveLength(0)
  })

  test('displays an error message when products fail to load', () => {
    vi.mocked(useProducts).mockReturnValue({
      products: [],
      loading: false,
      error: new Error('Failed to fetch products'),
    })

    render(<Shop />, {
      wrapper: MemoryRouter,
    })

    expect(
      screen.getByText(/unable to load products/i),
    ).toBeInTheDocument()

    expect(
      screen.queryByText(/loading products/i),
    ).not.toBeInTheDocument()

    expect(screen.queryAllByRole('article')).toHaveLength(0)
  })

  test('displays a message when no products are available', () => {
    vi.mocked(useProducts).mockReturnValue({
      products: [],
      loading: false,
      error: null,
    })

    render(<Shop />, {
      wrapper: MemoryRouter,
    })

    expect(
      screen.getByText(/no products available/i),
    ).toBeInTheDocument()

    expect(
      screen.queryByText(/loading products/i),
    ).not.toBeInTheDocument()

    expect(
      screen.queryByText(/unable to load products/i),
    ).not.toBeInTheDocument()

    expect(screen.queryAllByRole('article')).toHaveLength(0)
  })

  test('displays products when loading succeeds', () => {
    vi.mocked(useProducts).mockReturnValue({
      products: mockProducts,
      loading: false,
      error: null,
    })

    render(<Shop />, {
      wrapper: MemoryRouter,
    })

    expect(
      screen.getAllByRole('article'),
    ).toHaveLength(mockProducts.length)

    mockProducts.forEach((product) => {
      const heading = screen.getByRole('heading', {
        name: product.name,
      })

      const card = heading.closest('article')

      expect(heading).toBeInTheDocument()

      expect(
        within(card).getByText(
          `$${product.price.toFixed(2)}`,
        ),
      ).toBeInTheDocument()

      expect(
        within(card).getByRole('img', {
          name: product.name,
        }),
      ).toHaveAttribute('src', product.image)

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

    expect(
      screen.getAllByRole('button', {
        name: 'Add to Cart',
      }),
    ).toHaveLength(mockProducts.length)

    expect(
      screen.queryByText(/loading products/i),
    ).not.toBeInTheDocument()

    expect(
      screen.queryByText(/unable to load products/i),
    ).not.toBeInTheDocument()

    expect(
      screen.queryByText(/no products available/i),
    ).not.toBeInTheDocument()
  })

  test('transitions from loading to displaying products', () => {
    const { rerender } = render(<Shop />, {
      wrapper: MemoryRouter,
    })

    expect(
      screen.getByText(/loading products/i),
    ).toBeInTheDocument()

    expect(screen.queryAllByRole('article')).toHaveLength(0)

    vi.mocked(useProducts).mockReturnValue({
      products: mockProducts,
      loading: false,
      error: null,
    })

    rerender(<Shop />)

    expect(
      screen.queryByText(/loading products/i),
    ).not.toBeInTheDocument()

    expect(
      screen.getAllByRole('article'),
    ).toHaveLength(mockProducts.length)

    screen.getAllByRole('spinbutton').forEach((input) => {
      expect(input).toHaveValue(1)
    })
  })

  test('does not automatically add products to the cart after loading', () => {
    const { rerender } = render(<Shop />, {
      wrapper: MemoryRouter,
    })

    expect(mockAddToCart).not.toHaveBeenCalled()

    vi.mocked(useProducts).mockReturnValue({
      products: mockProducts,
      loading: false,
      error: null,
    })

    rerender(<Shop />)

    expect(
      screen.getAllByRole('article'),
    ).toHaveLength(mockProducts.length)

    expect(mockAddToCart).not.toHaveBeenCalled()
  })
  test.each([
    {
      state: 'loading',
      products: [],
      loading: true,
      error: null,
    },
    {
      state: 'error',
      products: [],
      loading: false,
      error: new Error('API unavailable'),
    },
    {
      state: 'empty',
      products: [],
      loading: false,
      error: null,
    },
    {
      state: 'success',
      products: mockProducts,
      loading: false,
      error: null,
    },
  ])('preserves the shop branding during the $state state', ({
    products,
    loading,
    error,
  }) => {
    vi.mocked(useProducts).mockReturnValue({
      products,
      loading,
      error,
    })

    render(<Shop />, {
      wrapper: MemoryRouter,
    })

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

  test('marks the product catalog as busy while loading', () => {
    render(<Shop />, {
      wrapper: MemoryRouter,
    })

    expect(
      screen.getByRole('region', {
        name: 'Product catalog',
      }),
    ).toHaveAttribute('aria-busy', 'true')
  })

  test('marks the product catalog as ready after loading', () => {
    vi.mocked(useProducts).mockReturnValue({
      products: mockProducts,
      loading: false,
      error: null,
    })

    render(<Shop />, {
      wrapper: MemoryRouter,
    })

    expect(
      screen.getByRole('region', {
        name: 'Product catalog',
      }),
    ).toHaveAttribute('aria-busy', 'false')
  })
})
