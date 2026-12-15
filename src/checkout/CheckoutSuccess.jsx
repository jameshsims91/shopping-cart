import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { useCart } from '../useCart'
import { getOrder } from '../api/orderService'
import { isValidOrderPublicId, loadOrderCredentials, } from '../orders/orderStorage'
import OrderDetails from '../orders/OrderDetails'
import styles from './CheckoutSuccess.module.css'

const POLL_INTERVAL_MS = 2000
const MAX_POLL_ATTEMPTS = 5

const PAYMENT_MESSAGES = {
  pending: {
    title: 'Payment verification pending',
    description: 'Waiting for Stripe payment confirmation.',
  },
  paid: {
    title: 'Sandbox payment confirmed',
    description:
      'Your sandbox payment has been verified and your order is marked as paid.',
  },
  failed: {
    title: 'Payment unsuccessful',
    description: 'Your order has not been paid.',
  },
  expired: {
    title: 'Checkout session expired',
    description:
      'Return to your cart to start a new checkout.',
  },
  unavailable: {
    title: 'Payment verification unavailable',
    description:
      'Payment and order confirmation are not yet available.',
  },
}

function PaymentNotice({ status }) {
  const message =
    PAYMENT_MESSAGES[status] ??
    PAYMENT_MESSAGES.unavailable

  return (
    <div
      className={styles.notice}
      role="status"
      aria-label="Payment verification"
    >
      <strong>{message.title}</strong>

      <p>{message.description}</p>

      <p>
        No real charges have been made.
      </p>

      <p>
        {status === 'paid'
          ? 'Review your cart for any remaining items.'
          : 'Your cart has been preserved.'
        }
      </p>
    </div>
  )
}

function OrderLookup({ publicId }) {
  const [result, setResult] = useState({
    status: 'loading',
    order: null,
    error: '',
  })

  const { reconcilePaidCart } = useCart()

  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let active = true
    let timeoutId
    let remainingPolls = MAX_POLL_ATTEMPTS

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

        if (!active) {
          return
        }

        const shouldPoll =
          order.status === 'pending' &&
          remainingPolls > 0

        setResult({
          status: 'success',
          order,
          error: '',
          polling: shouldPoll,
          checking: false,
        })

        if (shouldPoll) {
          remainingPolls -= 1

          timeoutId = setTimeout(() => {
            if (!active) {
              return
            }

            setResult((previous) => ({
              ...previous,
              checking: true,
            }))

            retrieveOrder()
          }, POLL_INTERVAL_MS)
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
      clearTimeout(timeoutId)
    }
  }, [publicId, attempt])

  useEffect(() => {
    if (
      result.status === 'success' &&
      result.order?.status === 'paid'
    ) {
      reconcilePaidCart(result.order)
    }
  }, [
    result.status,
    result.order,
    reconcilePaidCart,
  ])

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

  return (
    <>
      <PaymentNotice status={result.order.status} />

      <OrderDetails order={result.order} />

      {result.order.status === 'pending' && (
        <>
          <p className={styles.lookupMessage}>
            {result.polling
              ? 'Checking payment status automatically...'
              : 'Automatic checks have paused. You can check again.'}
          </p>

          <button
            type="button"
            className={`${styles.secondaryAction} ${styles.refreshAction}`}
            onClick={retry}
            disabled={result.checking}
          >
            Check payment status
          </button>
        </>
      )}
    </>
  )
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

        {!hasOrderReference && (
          <PaymentNotice status="unavailable" />
        )}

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
