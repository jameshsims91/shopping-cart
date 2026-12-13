import { render, screen, fireEvent } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import {
  beforeEach,
  describe,
  expect,
  test,
  vi,
} from 'vitest'

import ProductCard from '../src/products/ProductCard'
import { useCart } from '../src/useCart'

vi.mock('../src/useCart', () => ({
  useCart: vi.fn(),
}))

const mockAddToCart = vi.fn()

const mockProduct = {
  id: 1,
  name: 'Type 75 Mechanical Keyboard',
  slug: 'type-75-mechanical-keyboard',
  price: 129.99,
  priceCents: 12999,
  image: '/images/products/type-75-keyboard.webp',
  description: 'A compact mechanical keyboard',
  category: 'Peripherals',
  featured: true,
}

describe('ProductCard', () => {
  beforeEach(() => {
    vi.clearAllMocks()

    vi.mocked(useCart).mockReturnValue({
      addToCart: mockAddToCart,
    })
  })

  test('renders the product information', () => {
    render(<ProductCard product={mockProduct} />)

    expect(
      screen.getByRole('heading', {
        name: mockProduct.name,
      }),
    ).toBeInTheDocument()

    expect(screen.getByText('$129.99')).toBeInTheDocument()

    expect(
      screen.getByRole('img', {
        name: mockProduct.name,
      }),
    ).toHaveAttribute('src', mockProduct.image)
  })

  test('starts at quantity one with decrement disabled and add enabled', () => {
    render(<ProductCard product={mockProduct} />)

    const quantity = screen.getByRole('spinbutton', {
      name: `${mockProduct.name} quantity`,
    })

    expect(quantity).toHaveValue(1)
    expect(quantity).toHaveAttribute('min', '1')

    expect(
      screen.getByRole('button', {
        name: `Decrease ${mockProduct.name} quantity`,
      }),
    ).toBeDisabled()

    expect(
      screen.getByRole('button', {
        name: 'Add to Cart',
      }),
    ).toBeEnabled()
  })

  test('increases and decreases quantity', async () => {
    const user = userEvent.setup()

    render(<ProductCard product={mockProduct} />)

    const quantity = screen.getByRole('spinbutton')

    const increase = screen.getByRole('button', {
      name: `Increase ${mockProduct.name} quantity`,
    })

    const decrease = screen.getByRole('button', {
      name: `Decrease ${mockProduct.name} quantity`,
    })

    await user.click(increase)
    await user.click(increase)

    expect(quantity).toHaveValue(3)
    expect(decrease).toBeEnabled()

    await user.click(decrease)

    expect(quantity).toHaveValue(2)

    await user.click(decrease)

    expect(quantity).toHaveValue(1)
    expect(decrease).toBeDisabled()
  })

  test('adds selected quantity to cart and resets to one', async () => {
    const user = userEvent.setup()

    render(<ProductCard product={mockProduct} />)

    const increase = screen.getByRole('button', {
      name: `Increase ${mockProduct.name} quantity`,
    })

    const addButton = screen.getByRole('button', {
      name: 'Add to Cart',
    })

    await user.click(increase)
    await user.click(increase)

    expect(screen.getByRole('spinbutton')).toHaveValue(3)

    await user.click(addButton)

    expect(mockAddToCart).toHaveBeenCalledExactlyOnceWith(
      mockProduct,
      3,
    )

    expect(screen.getByRole('spinbutton')).toHaveValue(1)
    expect(addButton).toBeEnabled()
  })

  test('does not automatically add products when rendered', () => {
    render(<ProductCard product={mockProduct} />)

    expect(screen.getByRole('spinbutton')).toHaveValue(1)
    expect(mockAddToCart).not.toHaveBeenCalled()
  })

  test('does not add products when changing quantity', async () => {
    const user = userEvent.setup()

    render(<ProductCard product={mockProduct} />)

    const increase = screen.getByRole('button', {
      name: `Increase ${mockProduct.name} quantity`,
    })

    const decrease = screen.getByRole('button', {
      name: `Decrease ${mockProduct.name} quantity`,
    })

    await user.click(increase)
    await user.click(increase)
    await user.click(decrease)

    expect(screen.getByRole('spinbutton')).toHaveValue(2)
    expect(mockAddToCart).not.toHaveBeenCalled()
  })

  test('allows customers to add exactly one product', async () => {
    const user = userEvent.setup()

    render(<ProductCard product={mockProduct} />)

    await user.click(
      screen.getByRole('button', {
        name: 'Add to Cart',
      }),
    )

    expect(mockAddToCart).toHaveBeenCalledExactlyOnceWith(
      mockProduct,
      1,
    )

    expect(screen.getByRole('spinbutton')).toHaveValue(1)
  })

  test('prevents quantities below one', async () => {
    const user = userEvent.setup()

    render(<ProductCard product={mockProduct} />)

    const quantity = screen.getByRole('spinbutton')

    const decrease = screen.getByRole('button', {
      name: `Decrease ${mockProduct.name} quantity`,
    })

    await user.click(decrease)

    expect(quantity).toHaveValue(1)

    fireEvent.change(quantity, {
      target: { value: '-5' },
    })

    expect(quantity).toHaveValue(1)

    fireEvent.change(quantity, {
      target: { value: '0' },
    })

    expect(quantity).toHaveValue(1)

    fireEvent.change(quantity, {
      target: { value: '' },
    })

    expect(quantity).toHaveValue(1)
    expect(mockAddToCart).not.toHaveBeenCalled()
  })

  test('normalizes decimal quantities to whole numbers', () => {
    render(<ProductCard product={mockProduct} />)

    const quantity = screen.getByRole('spinbutton')

    fireEvent.change(quantity, {
      target: { value: '3.8' },
    })

    expect(quantity).toHaveValue(3)
    expect(mockAddToCart).not.toHaveBeenCalled()
  })

  test('displays the product category', () => {
    render(<ProductCard product={mockProduct} />)

    expect(
      screen.getByText(mockProduct.category),
    ).toBeInTheDocument()
  })

  test('renders products without a category', () => {
    const productWithoutCategory = {
      ...mockProduct,
      category: undefined,
    }

    render(
      <ProductCard product={productWithoutCategory} />,
    )

    expect(
      screen.getByRole('heading', {
        name: mockProduct.name,
      }),
    ).toBeInTheDocument()

    expect(
      screen.queryByText(mockProduct.category),
    ).not.toBeInTheDocument()

    expect(
      screen.getByRole('button', {
        name: 'Add to Cart',
      }),
    ).toBeEnabled()
  })

  test('uses lazy loading for product images', () => {
    render(<ProductCard product={mockProduct} />)

    const image = screen.getByRole('img', {
      name: mockProduct.name,
    })

    expect(image).toHaveAttribute('loading', 'lazy')
  })

  test('defines image dimensions and asynchronous decoding', () => {
    render(<ProductCard product={mockProduct} />)

    const image = screen.getByRole('img', {
      name: mockProduct.name,
    })

    expect(image).toHaveAttribute('width', '1200')
    expect(image).toHaveAttribute('height', '1200')
    expect(image).toHaveAttribute('decoding', 'async')
  })

  test('provides an accessible quantity control group', () => {
    render(<ProductCard product={mockProduct} />)

    const quantityGroup = screen.getByRole('group', {
      name: `${mockProduct.name} quantity controls`,
    })

    expect(quantityGroup).toContainElement(
      screen.getByRole('spinbutton', {
        name: `${mockProduct.name} quantity`,
      }),
    )

    expect(quantityGroup).toContainElement(
      screen.getByRole('button', {
        name: `Decrease ${mockProduct.name} quantity`,
      }),
    )

    expect(quantityGroup).toContainElement(
      screen.getByRole('button', {
        name: `Increase ${mockProduct.name} quantity`,
      }),
    )
  })

  test('supports adding products using the keyboard', async () => {
    const user = userEvent.setup()

    render(<ProductCard product={mockProduct} />)

    const addButton = screen.getByRole('button', {
      name: 'Add to Cart',
    })

    addButton.focus()

    expect(addButton).toHaveFocus()

    await user.keyboard('{Enter}')

    expect(mockAddToCart).toHaveBeenCalledExactlyOnceWith(
      mockProduct,
      1,
    )

    expect(
      screen.getByRole('spinbutton'),
    ).toHaveValue(1)
  })
})
