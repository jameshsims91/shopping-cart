import { Link, useSearchParams } from 'react-router'
import styles from './CheckoutSuccess.module.css'

function CheckoutSuccess() {
  const [searchParams] = useSearchParams()

  const sessionId = searchParams.get('session_id')

  const hasSandboxSession =
    /^cs_test_[a-zA-Z0-9]+$/.test(sessionId ?? '')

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

        <div
          className={styles.notice}
          role="status"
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
