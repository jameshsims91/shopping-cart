import { useState, useRef } from 'react'
import { Link, useSearchParams } from 'react-router'
import styles from './Cart.module.css'
import { useCart } from '../useCart'
import { createCheckoutSession, redirectToCheckout } from '../api/checkoutService'
import { saveOrderCredentials } from '../orders/orderStorage'
import { createCheckoutSnapshot, saveCheckoutSnapshot } from '../orders/checkoutSnapshot'
import CartItem from './CartItem'
import CartSummary from './CartSummary'
import EmptyCart from './EmptyCart'

const Cart = () => {

  const [checkoutLoading, setCheckoutLoading] = useState(false)
  const [checkoutError, setCheckoutError] = useState('')
  const checkoutPending = useRef(false)
  const [searchParams, setSearchParams] = useSearchParams()

  const checkoutCancelled =
    searchParams.get('checkout') === 'cancelled'

  const dismissCancellation = () => {
    const nextParams = new URLSearchParams(searchParams)

    nextParams.delete('checkout')

    setSearchParams(nextParams, { replace: true })
  }

  const {
    cartItems,
    updateQuantity,
    removeFromCart,
    cartCount,
    cartTotal,
  } = useCart()

  const handleCheckout = async () => {
    if (checkoutPending.current || cartItems.length === 0) {
      return
    }

    checkoutPending.current = true
    setCheckoutLoading(true)
    setCheckoutError('')
    if (checkoutCancelled) {
      dismissCancellation()
    }

    try {
      const snapshot = createCheckoutSnapshot(cartItems)

      const checkout = await createCheckoutSession(cartItems)

      const credentialsSaved = saveOrderCredentials(
        checkout.publicId,
        checkout.accessToken
      )

      if (!credentialsSaved) {
        throw new Error(
          'Unable to save order access. Please enable browser session storage and try again.'
        )
      }

      if (snapshot) {
        saveCheckoutSnapshot(
          checkout.publicId,
          snapshot
        )
      }

      redirectToCheckout(checkout.checkoutUrl)
    } catch (error) {
      checkoutPending.current = false
      setCheckoutLoading(false)

      setCheckoutError(
        error instanceof Error
          ? error.message
          : 'Unable to start checkout. Please try again.'
      )
    }
  }

  return (
    <div className={styles.cartContainer}>
      <nav
        className={styles.breadcrumbs}
        aria-label="Breadcrumb"
      >
        <ol>
          <li>
            <Link to="/">Home</Link>
          </li>

          <li aria-current="page">
            Shopping Cart
          </li>
        </ol>
      </nav>

      <header className={styles.cartHeader}>
        <p className={styles.eyebrow}>
          Your Workspace
        </p>

        <h1 className={styles.title}>
          Your Cart
        </h1>

        <p className={styles.description}>
          Review your workspace essentials.
        </p>
      </header>

      {checkoutCancelled && (
        <div className={styles.cancellationNotice}>
          <div role="status">
            <strong>Checkout cancelled.</strong>

            <p>
              Your cart has been saved.
              You can resume checkout whenever you are ready.
            </p>
          </div>

          <button
            className={styles.dismissNotice}
            type="button"
            onClick={dismissCancellation}
          >
            Dismiss
          </button>
        </div>
      )}

      {cartItems.length === 0 ? (
        <EmptyCart />
      ) : (
        <div className={styles.cartLayout}>
          <section
            className={styles.cartItems}
            aria-label="Cart items"
          >
            {cartItems.map((item) => (
              <CartItem
                key={item.id}
                item={item}
                onUpdateQuantity={updateQuantity}
                onRemove={removeFromCart}
              />
            ))}
          </section>

          <CartSummary
            cartCount={cartCount}
            cartTotal={cartTotal}
            onCheckout={handleCheckout}
            checkoutLoading={checkoutLoading}
            checkoutError={checkoutError}
          />
        </div>
      )}
    </div>
  )
}

export default Cart
