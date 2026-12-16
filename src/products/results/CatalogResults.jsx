import styles from './CatalogResults.module.css'

function CatalogResults({
  resultCount,
  totalCount,
  hasActiveFilters,
  onClearFilters,
}) {
  return (
    <div className={styles.resultsContainer}>
      <p
        className={styles.resultCount}
        aria-live="polite"
        aria-atomic="true"
      >
        Showing{' '}
        <strong>{resultCount}</strong>
        {' '}of{' '}
        <strong>{totalCount}</strong>
        {' '}
        {totalCount === 1 ? 'product' : 'products'}
      </p>

      <button
        type="button"
        className={styles.clearButton}
        disabled={!hasActiveFilters}
        onClick={onClearFilters}
      >
        <svg
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          aria-hidden="true"
          focusable="false"
        >
          <path d="M18 6 6 18" />
          <path d="m6 6 12 12" />
        </svg>

        Clear filters
      </button>
    </div>
  )
}

export default CatalogResults
