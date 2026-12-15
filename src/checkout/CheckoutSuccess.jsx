import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { getOrder } from '../api/orderService'
import {
  isValidOrderPublicId,
  loadOrderCredentials,
} from '../orders/orderStorage'
import OrderDetails from '../orders/OrderDetails'
import styles from './CheckoutSuccess.module.css'

function OrderLookup({ publicId }) {
  const [result, setResult] = useState({
    status: 'loading',
    order: null,
    error: '',
  })

  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let active = true

    async function retrieveOrder() {
      const credentials = loadOrderCredentials(publicId)

      if (!credentials) {
        setResult({
          status: 'unavailable',
          order: null,
          error: 'Order access is unavailable in this browser tab.',
        })

        return
      }

      try {
        const order = await getOrder(
          credentials.publicId,
          credentials.accessToken
        )

        if (active) {
          setResult({
            status: 'success',
            order,
            error: '',
          })
        }
      } catch (error) {
        if (active) {
          setResult({
            status: 'error',
            order: null,
            error: error instanceof Error
              ? error.message
              : 'Unable to retrieve your order.',
          })
        }
      }
    }

    retrieveOrder()

    return () => {
      active = false
    }
  }, [publicId, attempt])

  function retry() {
    setResult({
      status: 'loading',
      order: null,
      error: '',
    })

    setAttempt((previous) => previous + 1)
  }

  if (result.status === 'loading') {
    return (
      <p className={styles.lookupMessage} role="status">
        Retrieving your order...
      </p>
    )
  }

  if (
    result.status === 'error' ||
    result.status === 'unavailable'
  ) {
    return (
      <div className={styles.lookupError}>
        <p role="alert">
          {result.error}
        </p>

        {result.status === 'error' && (
          <button
            type="button"
            className={styles.secondaryAction}
            onClick={retry}
          >
            Retry
          </button>
        )}
      </div>
    )
  }

  return <OrderDetails order={result.order} />
}

function CheckoutSuccess() {
  const [searchParams] = useSearchParams()

  const sessionId = searchParams.get('session_id')
  const publicId = searchParams.get('order_id')

  const hasSandboxSession =
    /^cs_test_[a-zA-Z0-9]+$/.test(sessionId ?? '')

  const hasOrderReference =
    hasSandboxSession &&
    isValidOrderPublicId(publicId)

  return (
    <section
      className={styles.checkoutReturn}
      aria-labelledby="checkout-heading"
    >
      <div className={styles.panel}>
        <span className={styles.badge}>
          SANDBOX / CHECKOUT
        </span>

        <div
          className={styles.icon}
          aria-hidden="true"
        >
          {hasSandboxSession ? '↗' : '!'}
        </div>

        <h1
          className={styles.title}
          id="checkout-heading"
        >
          {hasSandboxSession
            ? 'Checkout return received.'
            : 'Checkout session unavailable.'}
        </h1>

        <p className={styles.description}>
          {hasSandboxSession
            ? 'A sandbox checkout reference was received.'
            : 'A valid sandbox checkout reference was not provided.'}
        </p>

        {hasOrderReference && (
          <OrderLookup
            key={publicId}
            publicId={publicId}
          />
        )}

        {hasSandboxSession && !hasOrderReference && (
          <p className={styles.lookupMessage}>
            A valid order reference was not provided.
          </p>
        )}

        <div
          className={styles.notice}
          role="status"
          aria-label="Payment verification"
        >
          <strong>Payment verification pending</strong>

          <p>
            No real charges have been made.
            Your cart has been preserved.
            Payment and order confirmation are not yet available.
          </p>
        </div>

        <div className={styles.actions}>
          <Link
            className={styles.primaryAction}
            to="/shop"
          >
            Continue Shopping
          </Link>

          <Link
            className={styles.secondaryAction}
            to="/cart"
          >
            Return to Cart
          </Link>
        </div>

        <p className={styles.footer}>
          STACK / SUPPLY — Demonstration storefront
        </p>
      </div>
    </section>
  )
}

export default CheckoutSuccess
