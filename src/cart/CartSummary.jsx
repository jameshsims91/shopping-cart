import { Link } from 'react-router'
import SandboxPaymentInfo from '../components/SandboxPaymentInfo/SandboxPaymentInfo'
import styles from './CartSummary.module.css'

function CartSummary({ cartCount, cartTotal, onCheckout, checkoutLoading = false, checkoutError = '', }) {
  return (
    <aside
      className={styles.cartSummary}
      aria-labelledby="order-summary-heading"
    >
      <h2
        className={styles.title}
        id="order-summary-heading"
      >
        Order Summary
      </h2>

      <dl
        className={styles.summaryDetails}
        aria-live="polite"
        aria-atomic="true"
      >
        <div className={styles.summaryRow}>
          <dt>Total items:</dt>
          <dd>{cartCount}</dd>
        </div>

        <div className={styles.summaryRow}>
          <dt>Subtotal</dt>
          <dd>${cartTotal.toFixed(2)}</dd>
        </div>

        <div className={styles.summaryRow}>
          <dt>Shipping</dt>
          <dd className={styles.pendingAmount}>
            Not charged in demo
          </dd>
        </div>

        <div className={styles.summaryRow}>
          <dt>Taxes</dt>
          <dd className={styles.pendingAmount}>
            Not charged in demo
          </dd>
        </div>

        <div className={styles.totalRow}>
          <dt>Estimated total</dt>
          <dd>${cartTotal.toFixed(2)}</dd>
        </div>
      </dl>

      <p className={styles.estimateNotice}>
        Prices and availability are verified at checkout.
        No shipping or taxes are charged in this demo.
      </p>

      <SandboxPaymentInfo />

      <button
        className={styles.checkoutButton}
        type="button"
        onClick={onCheckout}
        disabled={checkoutLoading || cartCount === 0}
        aria-busy={checkoutLoading}
        aria-describedby="checkout-notice"
      >
        {checkoutLoading
          ? 'Preparing Checkout...'
          : 'Proceed to Checkout'}
      </button>

      {checkoutLoading && (
        <p
          className={styles.checkoutStatus}
          role="status"
        >
          Connecting to secure Stripe Checkout.
        </p>
      )}

      {checkoutError && (
        <p
          className={styles.checkoutError}
          role="alert"
        >
          {checkoutError}
        </p>
      )}

      <p
        className={styles.checkoutNotice}
        id="checkout-notice"
      >
        Secure Stripe sandbox checkout.
        Test payments only — no real charges.
      </p>

      <Link
        className={styles.continueShopping}
        to="/shop"
      >
        Continue Shopping
      </Link>
    </aside>
  )
}

export default CartSummary
