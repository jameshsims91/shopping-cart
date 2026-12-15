import { useState, useEffect, useCallback } from 'react'
import { CartContext } from './CartContext'
import { loadCart, saveCart } from './cart/cartStorage'
import { createCartLineId, initializeCartIdentity, } from './cart/cartIdentity'
import { loadCheckoutSnapshot, removePurchasedCartItems } from './orders/checkoutSnapshot'

export function CartProvider({ children }) {
  const [cartItems, setCartItems] = useState(() =>
    initializeCartIdentity(loadCart())
  )

  useEffect(() => {
    saveCart(cartItems)
  }, [cartItems])

  const addToCart = (item, quantity = 1) => {
    const amount = Math.max(
      0,
      Math.floor(Number(quantity) || 0)
    )

    if (amount === 0) return

    const cartLineId = createCartLineId()

    setCartItems((items) => {
      const existing = items.find(
        (product) => product.id === item.id
      )

      if (existing) {
        return items.map((product) =>
          product.id === item.id
            ? {
                ...product,
                quantity: product.quantity + amount,
                cartLineId,
              }
            : product
        )
      }

      return [
        ...items,
        {
          ...item,
          quantity: amount,
          cartLineId,
        },
      ]
    })
  }

  const updateQuantity = (id, quantity) => {
    const amount = Math.max(
      0,
      Math.floor(Number(quantity) || 0)
    )

    const cartLineId = createCartLineId()

    setCartItems((items) =>
      amount === 0
        ? items.filter((item) => item.id !== id)
        : items.map((item) =>
            item.id === id && item.quantity !== amount
              ? {
                  ...item,
                  quantity: amount,
                  cartLineId,
                }
              : item
          )
    )
  }

  const removeFromCart = (id) => {
    setCartItems((items) =>
      items.filter((item) => item.id !== id)
    )
  }

  const reconcilePaidCart = useCallback((order) => {
    if (order?.status !== 'paid') {
      return
    }

    const snapshot = loadCheckoutSnapshot(order.public_id)

    if (!snapshot) {
      return
    }

    const persistedCart = loadCart()

    setCartItems((items) => {
      if (
        JSON.stringify(items) !==
        JSON.stringify(persistedCart)
      ) {
        return items
      }

      return removePurchasedCartItems(items, snapshot)
    })
  }, [])

  const cartCount = cartItems.reduce(
    (total, item) => total + item.quantity,
    0
  )

  const cartTotal = cartItems.reduceRight(
    (total, item) => total + item.price * item.quantity,
    0
  )

  return (
    <CartContext.Provider
      value={{
        cartItems,
        addToCart,
        updateQuantity,
        removeFromCart,
        reconcilePaidCart,
        cartCount,
        cartTotal,
      }}
    >
      {children}
    </CartContext.Provider>
  )
}
