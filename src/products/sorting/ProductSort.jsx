import { useId } from 'react'
import { SORT_OPTIONS } from './sortProducts'
import styles from './ProductSort.module.css'

function ProductSort({ sortOption, onSortChange }) {
  const sortId = useId()

  return (
    <div className={styles.sortContainer}>
      <label
        htmlFor={sortId}
        className={styles.sortLabel}
      >
        Sort by
      </label>

      <select
        id={sortId}
        className={styles.sortSelect}
        value={sortOption}
        onChange={(event) =>
          onSortChange(event.target.value)
        }
      >
        {SORT_OPTIONS.map((option) => (
          <option
            key={option.value}
            value={option.value}
          >
            {option.label}
          </option>
        ))}
      </select>
    </div>
  )
}

export default ProductSort
