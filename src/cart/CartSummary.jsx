import { Link } from 'react-router'
import styles from './CartSummary.module.css'

function CartSummary({ cartCount, cartTotal }) {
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
            Calculated at checkout
          </dd>
        </div>

        <div className={styles.summaryRow}>
          <dt>Taxes</dt>
          <dd className={styles.pendingAmount}>
            Calculated at checkout
          </dd>
        </div>

        <div className={styles.totalRow}>
          <dt>Estimated total</dt>
          <dd>${cartTotal.toFixed(2)}</dd>
        </div>
      </dl>

      <p className={styles.estimateNotice}>
        Shipping and taxes are not included in this estimate.
      </p>

      <button
        className={styles.checkoutButton}
        type="button"
        disabled
        aria-describedby="checkout-notice"
      >
        Checkout — Coming Soon
      </button>

      <p
        className={styles.checkoutNotice}
        id="checkout-notice"
      >
        Demonstration storefront — no real purchases
        or payments.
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
