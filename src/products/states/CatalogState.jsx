import styles from './CatalogState.module.css'

function CatalogState({ state, onAction }) {
  if (state === 'loading') {
    return (
      <div className={styles.loadingContainer}>
        <p role="status" className={styles.loadingMessage}>
          Loading products...
        </p>

        <div
          className={styles.skeletonGrid}
          aria-hidden="true"
        >
          {Array.from({ length: 4 }, (_, index) => (
            <div
              key={index}
              className={styles.skeletonCard}
            >
              <div className={styles.skeletonImage} />
              <div className={styles.skeletonCategory} />
              <div className={styles.skeletonTitle} />
              <div className={styles.skeletonPrice} />
              <div className={styles.skeletonButton} />
            </div>
          ))}
        </div>
      </div>
    )
  }

  const isError = state === 'error'
  const isEmpty = state === 'empty'

  const title = isError
    ? 'Unable to load products.'
    : isEmpty
      ? 'No products available.'
      : 'No matching products found.'

  const description = isError
    ? 'Please try again later.'
    : isEmpty
      ? 'Check back soon for new workspace essentials.'
      : 'Try a different search term or clear your filters.'

  return (
    <div className={styles.stateContainer}>
      <div className={styles.stateIcon} aria-hidden="true">
        <svg
          width="32"
          height="32"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          {isError ? (
            <>
              <circle cx="12" cy="12" r="10" />
              <path d="M12 8v4" />
              <path d="M12 16h.01" />
            </>
          ) : (
            <>
              <circle cx="11" cy="11" r="7" />
              <path d="m20 20-4-4" />
            </>
          )}
        </svg>
      </div>

      <div
        role={isError ? 'alert' : 'status'}
        className={styles.stateMessage}
      >
        <h2 className={styles.stateTitle}>
          {title}
        </h2>

        <p className={styles.stateDescription}>
          {description}
        </p>
      </div>

      {!isEmpty && (
        <button
          type="button"
          className={styles.actionButton}
          onClick={onAction}
        >
          {isError ? 'Try again' : 'Clear search and filters'}
        </button>
      )}
    </div>
  )
}

export default CatalogState
