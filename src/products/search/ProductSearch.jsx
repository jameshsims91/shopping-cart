import { useId } from 'react'
import styles from './ProductSearch.module.css'

function ProductSearch({ searchQuery, onSearchChange }) {
  const searchId = useId()

  return (
    <div className={styles.searchContainer}>
      <label
        htmlFor={searchId}
        className={styles.searchLabel}
      >
        Search products
      </label>

      <div className={styles.searchField}>
        <svg
          className={styles.searchIcon}
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
          focusable="false"
        >
          <circle cx="11" cy="11" r="8" />
          <path d="m21 21-4.35-4.35" />
        </svg>

        <input
          id={searchId}
          className={styles.searchInput}
          type="search"
          placeholder="Search products..."
          value={searchQuery}
          onChange={(event) =>
            onSearchChange(event.target.value)
          }
        />
      </div>
    </div>
  )
}

export default ProductSearch
