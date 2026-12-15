
import { useContext } from 'react'
import { render, screen, fireEvent } from '@testing-library/react'
import { CartContext } from '../src/CartContext'
import { CartProvider } from '../src/CartProvider'
import { test, describe, expect } from 'vitest'
import { CART_STORAGE_KEY, loadCart, } from '../src/cart/cartStorage'

function CartTestComponent() {
  const {
    cartItems,
    addToCart,
    updateQuantity,
    removeFromCart,
    cartCount,
    cartTotal,
  } = useContext(CartContext)

  const shirt = {
    id: 1,
    name: 'Test Shirt',
    slug: 'test-shirt',
    category: 'Essentials',
    price: 20,
    priceCents: 2000,
    image: '/images/test-shirt.webp',
  }

  return (
    <div>
      <button onClick={() => addToCart(shirt)}>Add shirt</button>
      <button onClick={() => addToCart(shirt, 2)}>
        Add two shirts
      </button>
      <button onClick={() => updateQuantity(1, 3)}>
        Set quantity to three
      </button>
      <button onClick={() => updateQuantity(1, 0)}>
        Set quantity to zero
      </button>
      <button onClick={() => removeFromCart(1)}>
        Remove shirt
      </button>

      <output data-testid="cart-items">
        {JSON.stringify(cartItems)}
      </output>
      <output data-testid="cart-count">{cartCount}</output>
      <output data-testid="cart-total">{cartTotal.toFixed(2)}</output>
    </div>
  )
}

function renderCart() {
  return render(
    <CartProvider>
      <CartTestComponent />
    </CartProvider>
  )
}

describe('CartProvider', () => {
  test('starts with an empty cart', () => {
    renderCart()

    expect(screen.getByTestId('cart-items')).toHaveTextContent('[]')
    expect(screen.getByTestId('cart-count')).toHaveTextContent('0')
    expect(screen.getByTestId('cart-total')).toHaveTextContent('0.00')
  })

  test('adds a product to the cart', () => {
    renderCart()

    fireEvent.click(screen.getByRole('button', { name: 'Add shirt' }))

    expect(screen.getByTestId('cart-items')).toHaveTextContent(
      '"name":"Test Shirt"'
    )
    expect(screen.getByTestId('cart-count')).toHaveTextContent('1')
    expect(screen.getByTestId('cart-total')).toHaveTextContent('20.00')
  })

  test('combines repeated additions of the same product', () => {
    renderCart()

    fireEvent.click(screen.getByRole('button', { name: 'Add shirt' }))
    fireEvent.click(screen.getByRole('button', { name: 'Add two shirts' }))

    expect(screen.getByTestId('cart-items')).toHaveTextContent('"quantity":3')
    expect(screen.getByTestId('cart-count')).toHaveTextContent('3')
    expect(screen.getByTestId('cart-total')).toHaveTextContent('60.00')
  })

  test('updates a product quantity and recalculates the total', () => {
    renderCart()

    fireEvent.click(screen.getByRole('button', { name: 'Add shirt' }))
    fireEvent.click(
      screen.getByRole('button', { name: 'Set quantity to three' })
    )

    expect(screen.getByTestId('cart-items')).toHaveTextContent('"quantity":3')
    expect(screen.getByTestId('cart-count')).toHaveTextContent('3')
    expect(screen.getByTestId('cart-total')).toHaveTextContent('60.00')
  })

  test('removes a product when its quantity becomes zero', () => {
    renderCart()

    fireEvent.click(screen.getByRole('button', { name: 'Add shirt' }))
    fireEvent.click(
      screen.getByRole('button', { name: 'Set quantity to zero' })
    )

    expect(screen.getByTestId('cart-items')).toHaveTextContent('[]')
    expect(screen.getByTestId('cart-count')).toHaveTextContent('0')
    expect(screen.getByTestId('cart-total')).toHaveTextContent('0.00')
  })

  test('removes a product using removeFromCart', () => {
    renderCart()

    fireEvent.click(screen.getByRole('button', { name: 'Add shirt' }))
    fireEvent.click(screen.getByRole('button', { name: 'Remove shirt' }))

    expect(screen.getByTestId('cart-items')).toHaveTextContent('[]')
    expect(screen.getByTestId('cart-total')).toHaveTextContent('0.00')
  })

  test('saves newly added products to storage', () => {
    renderCart()

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Add shirt',
      })
    )

    expect(loadCart()).toHaveLength(1)

    expect(loadCart()[0]).toMatchObject({
      id: 1,
      quantity: 1,
      price: 20,
    })
  })

  test('restores cart contents after remounting', () => {
    const { unmount } = renderCart()

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Add two shirts',
      })
    )

    unmount()

    renderCart()

    expect(
      screen.getByTestId('cart-count')
    ).toHaveTextContent(/^2$/)

    expect(
      screen.getByTestId('cart-total')
    ).toHaveTextContent(/^40.00$/)
  })

  test('restores updated quantities after remounting', () => {
    const { unmount } = renderCart()

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Add shirt',
      })
    )

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Set quantity to three',
      })
    )

    unmount()

    renderCart()

    expect(
      screen.getByTestId('cart-count')
    ).toHaveTextContent(/^3$/)

    expect(
      screen.getByTestId('cart-total')
    ).toHaveTextContent(/^60.00$/)
  })

  test('preserves an empty cart after removal and remounting', () => {
    const { unmount } = renderCart()

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Add shirt',
      })
    )

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Remove shirt',
      })
    )

    unmount()

    renderCart()

    expect(
      screen.getByTestId('cart-items')
    ).toHaveTextContent('[]')

    expect(loadCart()).toEqual([])
  })

  test('starts safely when stored cart data is corrupted', () => {
    localStorage.setItem(
      CART_STORAGE_KEY,
      'invalid-json'
    )

    renderCart()

    expect(
      screen.getByTestId('cart-items')
    ).toHaveTextContent('[]')

    expect(
      screen.getByTestId('cart-count')
    ).toHaveTextContent(/^0$/)

    expect(loadCart()).toEqual([])
  })

  test('assigns an identifier to newly added cart items', () => {
    renderCart()

    fireEvent.click(
      screen.getByRole('button', { name: 'Add shirt' })
    )

    expect(loadCart()[0].cartLineId).toMatch(
      /^[0-9a-f-]{36}$/i
    )
  })

  test('changes the identifier when additional units are added', () => {
    renderCart()

    fireEvent.click(
      screen.getByRole('button', { name: 'Add shirt' })
    )

    const originalId = loadCart()[0].cartLineId

    fireEvent.click(
      screen.getByRole('button', { name: 'Add two shirts' })
    )

    expect(loadCart()[0].cartLineId).not.toBe(originalId)
    expect(loadCart()[0].quantity).toBe(3)
  })

  test('changes the identifier after a quantity update', () => {
    renderCart()

    fireEvent.click(
      screen.getByRole('button', { name: 'Add shirt' })
    )

    const originalId = loadCart()[0].cartLineId

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Set quantity to three',
      })
    )

    expect(loadCart()[0].cartLineId).not.toBe(originalId)
  })

  test('preserves the identifier when quantity is unchanged', () => {
    renderCart()

    fireEvent.click(
      screen.getByRole('button', { name: 'Add shirt' })
    )

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Set quantity to three',
      })
    )

    const originalId = loadCart()[0].cartLineId

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Set quantity to three',
      })
    )

    expect(loadCart()[0].cartLineId).toBe(originalId)
  })

  test('preserves cart line identity after remounting', () => {
    const { unmount } = renderCart()

    fireEvent.click(
      screen.getByRole('button', { name: 'Add shirt' })
    )

    const originalId = loadCart()[0].cartLineId

    unmount()

    renderCart()

    expect(loadCart()[0].cartLineId).toBe(originalId)
  })

  test('assigns a new identifier when a removed product is re-added', () => {
    renderCart()

    fireEvent.click(
      screen.getByRole('button', { name: 'Add shirt' })
    )

    const originalId = loadCart()[0].cartLineId

    fireEvent.click(
      screen.getByRole('button', { name: 'Remove shirt' })
    )

    fireEvent.click(
      screen.getByRole('button', { name: 'Add shirt' })
    )

    expect(loadCart()[0].cartLineId).not.toBe(originalId)
  })
})

