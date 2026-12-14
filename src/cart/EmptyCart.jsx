import { Link } from 'react-router'
import styles from './EmptyCart.module.css'

function EmptyCart() {
  return (
    <section
      className={styles.emptyCart}
      aria-labelledby="empty-cart-heading"
    >
      <div
        className={styles.iconContainer}
        aria-hidden="true"
      >
        <svg
          width="40"
          height="40"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          focusable="false"
        >
          <path d="M6 7h12l2 14H4L6 7Z" />
          <path d="M9 9V6a3 3 0 0 1 6 0v3" />
        </svg>
      </div>

      <div
        className={styles.message}
        role="status"
      >
        <h2
          id="empty-cart-heading"
          className={styles.title}
        >
          Your cart is empty.
        </h2>

        <p className={styles.description}>
          Your next workspace upgrade is waiting.
          Explore our collection of thoughtfully
          selected essentials.
        </p>
      </div>

      <div className={styles.actions}>
        <Link
          className={styles.primaryAction}
          to="/shop"
        >
          Explore Collection
        </Link>

        <Link
          className={styles.secondaryAction}
          to="/"
        >
          Back to Home
        </Link>
      </div>
    </section>
  )
}

export default EmptyCart
