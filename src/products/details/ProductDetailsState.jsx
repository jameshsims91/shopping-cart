import { Link } from 'react-router'
import styles from './ProductDetailsState.module.css'

function ProductDetailsState({ state, onRetry }) {
  if (state === 'loading') {
    return (
      <div className={styles.loadingContainer}>
        <p role="status" className={styles.loadingMessage}>
          Loading product...
        </p>

        <div
          className={styles.skeletonLayout}
          aria-hidden="true"
        >
          <div className={styles.skeletonImage} />

          <div className={styles.skeletonInfo}>
            <div className={styles.skeletonCategory} />
            <div className={styles.skeletonTitle} />
            <div className={styles.skeletonPrice} />
            <div className={styles.skeletonLine} />
            <div className={styles.skeletonLine} />
            <div className={styles.skeletonButton} />
          </div>
        </div>
      </div>
    )
  }

  const isError = state === 'error'

  return (
    <section
      className={styles.feedback}
      aria-labelledby="detail-state-heading"
    >
      <div
        className={styles.stateIcon}
        aria-hidden="true"
      >
        {isError ? '!' : '?'}
      </div>

      <div role={isError ? 'alert' : 'status'}>
        <h1 id="detail-state-heading">
          {isError
            ? 'Unable to load product.'
            : 'Product not found'}
        </h1>

        <p>
          {isError
            ? 'We could not retrieve the product details. Please try again.'
            : 'This product may no longer be available.'}
        </p>
      </div>

      <div className={styles.actions}>
        {isError && (
          <button
            className={styles.primaryAction}
            type="button"
            onClick={onRetry}
          >
            Try again
          </button>
        )}

        <Link
          className={
            isError
              ? styles.secondaryAction
              : styles.primaryAction
          }
          to="/shop"
        >
          Return to Shop
        </Link>
      </div>
    </section>
  )
}

export default ProductDetailsState
