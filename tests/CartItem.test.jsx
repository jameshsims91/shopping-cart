import {
  render,
  screen,
  fireEvent,
} from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { describe, test, expect, vi } from 'vitest'
import CartItem from '../src/cart/CartItem'

const keyboard = {
  id: 1,
  name: 'Type 75 Mechanical Keyboard',
  slug: 'type-75-mechanical-keyboard',
  category: 'Peripherals',
  price: 129.99,
  priceCents: 12999,
  image: '/images/products/type-75-keyboard.webp',
  quantity: 2,
}

function renderCartItem(overrides = {}) {
  const item = {
    ...keyboard,
    ...overrides,
  }

  const onUpdateQuantity = vi.fn()
  const onRemove = vi.fn()

  render(
    <MemoryRouter>
      <CartItem
        item={item}
        onUpdateQuantity={onUpdateQuantity}
        onRemove={onRemove}
      />
    </MemoryRouter>
  )

  return {
    item,
    onUpdateQuantity,
    onRemove,
  }
}

describe('CartItem', () => {
  test('renders the product name and category', () => {
    renderCartItem()

    expect(
      screen.getByRole('heading', {
        name: keyboard.name,
      })
    ).toBeInTheDocument()

    expect(
      screen.getByText('Peripherals')
    ).toBeInTheDocument()
  })

  test('renders the original product image', () => {
    renderCartItem()

    expect(
      screen.getByRole('img', {
        name: keyboard.name,
      })
    ).toHaveAttribute('src', keyboard.image)
  })

  test('links the product image to its details page', () => {
    renderCartItem()

    expect(
      screen.getByRole('link', {
        name: `View ${keyboard.name} details`,
      })
    ).toHaveAttribute(
      'href',
      `/shop/${keyboard.slug}`
    )
  })

  test('links the product name to its details page', () => {
    renderCartItem()

    expect(
      screen.getByRole('link', {
        name: keyboard.name,
      })
    ).toHaveAttribute(
      'href',
      `/shop/${keyboard.slug}`
    )
  })

  test('displays the unit price and item subtotal', () => {
    renderCartItem()

    expect(
      screen.getByText('$129.99 each')
    ).toBeInTheDocument()

    expect(
      screen.getByText('Subtotal: $259.98')
    ).toBeInTheDocument()
  })

  test('displays the current quantity', () => {
    renderCartItem()

    expect(
      screen.getByRole('spinbutton', {
        name: `${keyboard.name} quantity`,
      })
    ).toHaveValue(2)
  })

  test('requests an increased quantity', async () => {
    const user = userEvent.setup()

    const { onUpdateQuantity } = renderCartItem()

    await user.click(
      screen.getByRole('button', {
        name: `Increase ${keyboard.name} quantity`,
      })
    )

    expect(onUpdateQuantity).toHaveBeenCalledOnce()

    expect(onUpdateQuantity).toHaveBeenCalledWith(
      keyboard.id,
      3
    )
  })

  test('requests a decreased quantity', async () => {
    const user = userEvent.setup()

    const { onUpdateQuantity } = renderCartItem()

    await user.click(
      screen.getByRole('button', {
        name: `Decrease ${keyboard.name} quantity`,
      })
    )

    expect(onUpdateQuantity).toHaveBeenCalledOnce()

    expect(onUpdateQuantity).toHaveBeenCalledWith(
      keyboard.id,
      1
    )
  })

  test('disables decrement at quantity one', async () => {
    const user = userEvent.setup()

    const { onUpdateQuantity } = renderCartItem({
      quantity: 1,
    })

    const decrease = screen.getByRole('button', {
      name: `Decrease ${keyboard.name} quantity`,
    })

    expect(decrease).toBeDisabled()

    await user.click(decrease)

    expect(onUpdateQuantity).not.toHaveBeenCalled()
  })

  test('passes manual quantity changes to its callback', () => {
    const { onUpdateQuantity } = renderCartItem()

    fireEvent.change(
      screen.getByRole('spinbutton', {
        name: `${keyboard.name} quantity`,
      }),
      {
        target: { value: '4' },
      }
    )

    expect(onUpdateQuantity).toHaveBeenCalledWith(
      keyboard.id,
      '4'
    )
  })

  test('ignores an empty quantity input', () => {
    const { onUpdateQuantity } = renderCartItem()

    fireEvent.change(
      screen.getByRole('spinbutton', {
        name: `${keyboard.name} quantity`,
      }),
      {
        target: { value: '' },
      }
    )

    expect(onUpdateQuantity).not.toHaveBeenCalled()
  })

  test('requests removal of the correct product', async () => {
    const user = userEvent.setup()

    const { onRemove } = renderCartItem()

    await user.click(
      screen.getByRole('button', {
        name: `Remove ${keyboard.name} from cart`,
      })
    )

    expect(onRemove).toHaveBeenCalledOnce()
    expect(onRemove).toHaveBeenCalledWith(keyboard.id)
  })

  test('renders correctly without a category', () => {
    renderCartItem({ category: undefined })

    expect(
      screen.queryByText('Peripherals')
    ).not.toBeInTheDocument()

    expect(
      screen.getByRole('heading', {
        name: keyboard.name,
      })
    ).toBeInTheDocument()
  })
})
