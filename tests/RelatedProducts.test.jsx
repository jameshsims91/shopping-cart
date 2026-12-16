import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import {
  beforeEach,
  describe,
  expect,
  test,
  vi,
} from 'vitest'

import RelatedProducts from '../src/products/details/RelatedProducts'
import { useProducts } from '../src/useProducts'
import { useCart } from '../src/useCart'

vi.mock('../src/useProducts', () => ({
  useProducts: vi.fn(),
}))

vi.mock('../src/useCart', () => ({
  useCart: vi.fn(),
}))

const mockAddToCart = vi.fn()
const mockRetry = vi.fn()

const mockKeyboard = {
  id: 1,
  name: 'Type 75 Mechanical Keyboard',
  slug: 'type-75-mechanical-keyboard',
  price: 129.99,
  priceCents: 12999,
  category: 'Peripherals',
  description: 'A compact mechanical keyboard',
  image: '/images/products/type-75-keyboard.webp',
  featured: true,
}

const mockMouse = {
  id: 2,
  name: 'Precision Wireless Mouse',
  slug: 'precision-wireless-mouse',
  price: 69.99,
  priceCents: 6999,
  category: 'Peripherals',
  description: 'A precision wireless mouse',
  image: '/images/products/precision-wireless-mouse.webp',
  featured: false,
}

const mockHeadphones = {
  id: 3,
  name: 'Studio Wireless Headphones',
  slug: 'studio-wireless-headphones',
  price: 149.99,
  priceCents: 14999,
  category: 'Peripherals',
  description: 'Wireless studio headphones',
  image: '/images/products/studio-wireless-headphones.webp',
  featured: true,
}

const mockDeskMat = {
  id: 4,
  name: 'Grid XL Desk Mat',
  slug: 'grid-xl-desk-mat',
  price: 34.99,
  priceCents: 3499,
  category: 'Workspace',
  description: 'A spacious workspace mat',
  image: '/images/products/grid-xl-desk-mat.webp',
  featured: false,
}

const mockProducts = [
  mockKeyboard,
  mockMouse,
  mockHeadphones,
  mockDeskMat,
]

function renderRelatedProducts(product = mockKeyboard) {
  return render(
    <MemoryRouter>
      <RelatedProducts product={product} />
    </MemoryRouter>
  )
}

describe('RelatedProducts', () => {
  beforeEach(() => {
    vi.resetAllMocks()

    vi.mocked(useProducts).mockReturnValue({
      products: mockProducts,
      loading: false,
      error: null,
      retry: mockRetry,
    })

    vi.mocked(useCart).mockReturnValue({
      addToCart: mockAddToCart,
    })
  })

  test('renders the related products section', () => {
    renderRelatedProducts()

    expect(
      screen.getByRole('region', {
        name: 'Complete your setup',
      }),
    ).toBeInTheDocument()

    expect(
      screen.getByText('Explore more from Peripherals.'),
    ).toBeInTheDocument()
  })

  test('displays products from the same category', () => {
    renderRelatedProducts()

    expect(
      screen.getByRole('heading', {
        name: mockMouse.name,
      }),
    ).toBeInTheDocument()

    expect(
      screen.getByRole('heading', {
        name: mockHeadphones.name,
      }),
    ).toBeInTheDocument()

    expect(screen.getAllByRole('article')).toHaveLength(2)
  })

  test('excludes the currently viewed product', () => {
    renderRelatedProducts()

    expect(
      screen.queryByRole('heading', {
        name: mockKeyboard.name,
      }),
    ).not.toBeInTheDocument()
  })

  test('excludes products from other categories', () => {
    renderRelatedProducts()

    expect(
      screen.queryByRole('heading', {
        name: mockDeskMat.name,
      }),
    ).not.toBeInTheDocument()
  })

  test('limits recommendations to four products', () => {
    const extraProducts = Array.from(
      { length: 5 },
      (_, index) => ({
        ...mockMouse,
        id: 100 + index,
        name: `Related product ${index + 1}`,
        slug: `related-product-${index + 1}`,
      }),
    )

    vi.mocked(useProducts).mockReturnValue({
      products: [mockKeyboard, ...extraProducts],
      loading: false,
      error: null,
      retry: mockRetry,
    })

    renderRelatedProducts()

    expect(screen.getAllByRole('article')).toHaveLength(4)
  })

  test('hides the section when no related products exist', () => {
    renderRelatedProducts(mockDeskMat)

    expect(
      screen.queryByRole('region', {
        name: 'Complete your setup',
      }),
    ).not.toBeInTheDocument()
  })

  test('links to the complete product category', () => {
    renderRelatedProducts()

    expect(
      screen.getByRole('link', {
        name: 'View all Peripherals',
      }),
    ).toHaveAttribute(
      'href',
      '/shop?category=Peripherals',
    )
  })

  test('links recommendations to their details pages', () => {
    renderRelatedProducts()

    expect(
      screen.getByRole('link', {
        name: mockMouse.name,
        exact: true,
      }),
    ).toHaveAttribute(
      'href',
      `/shop/${mockMouse.slug}`,
    )

    expect(
      screen.getByRole('link', {
        name: mockHeadphones.name,
        exact: true,
      }),
    ).toHaveAttribute(
      'href',
      `/shop/${mockHeadphones.slug}`,
    )
  })

  test('allows related products to be added to the cart', async () => {
    const user = userEvent.setup()

    renderRelatedProducts()

    const mouseCard = screen
      .getByRole('heading', {
        name: mockMouse.name,
      })
      .closest('article')

    await user.click(
      within(mouseCard).getByRole('button', {
        name: `Increase ${mockMouse.name} quantity`,
      }),
    )

    await user.click(
      within(mouseCard).getByRole('button', {
        name: 'Add to Cart',
      }),
    )

    expect(mockAddToCart).toHaveBeenCalledExactlyOnceWith(
      mockMouse,
      2,
    )

    expect(
      within(mouseCard).getByRole('spinbutton'),
    ).toHaveValue(1)
  })

  test('displays the related products loading state', () => {
    vi.mocked(useProducts).mockReturnValue({
      products: [],
      loading: true,
      error: null,
      retry: mockRetry,
    })

    renderRelatedProducts()

    expect(
      screen.getByRole('status'),
    ).toHaveTextContent('Loading related products...')

    expect(
      screen.getByRole('region', {
        name: 'Complete your setup',
      }),
    ).toHaveAttribute('aria-busy', 'true')

    expect(
      screen.queryByRole('article'),
    ).not.toBeInTheDocument()
  })

  test('displays the related products error state', () => {
    vi.mocked(useProducts).mockReturnValue({
      products: [],
      loading: false,
      error: new Error('API unavailable'),
      retry: mockRetry,
    })

    renderRelatedProducts()

    expect(
      screen.getByRole('alert'),
    ).toHaveTextContent('Unable to load related products.')

    expect(
      screen.getByRole('button', {
        name: 'Try again',
      }),
    ).toBeEnabled()
  })

  test('retries a failed related products request', async () => {
    const user = userEvent.setup()

    vi.mocked(useProducts).mockReturnValue({
      products: [],
      loading: false,
      error: new Error('API unavailable'),
      retry: mockRetry,
    })

    renderRelatedProducts()

    await user.click(
      screen.getByRole('button', {
        name: 'Try again',
      }),
    )

    expect(mockRetry).toHaveBeenCalledTimes(1)
  })
})
