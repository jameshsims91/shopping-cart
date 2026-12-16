import categories from './categories'
import styles from './CategoryFilter.module.css'

function CategoryFilter({
  selectedCategory,
  onCategoryChange,
}) {
  return (
    <div
      className={styles.filterContainer}
      role="group"
      aria-label="Filter by category"
    >
      <p className={styles.filterLabel}>
        Filter by category
      </p>

      <div className={styles.filterOptions}>
        <button
          type="button"
          className={`${styles.filterButton} ${
            selectedCategory === ''
              ? styles.active
              : ''
          }`}
          aria-pressed={selectedCategory === ''}
          onClick={() => onCategoryChange('')}
        >
          All Products
        </button>

        {categories.map((category) => (
          <button
            key={category.name}
            type="button"
            className={`${styles.filterButton} ${
              selectedCategory === category.name
                ? styles.active
                : ''
            }`}
            aria-pressed={
              selectedCategory === category.name
            }
            onClick={() =>
              onCategoryChange(category.name)
            }
          >
            {category.name}
          </button>
        ))}
      </div>
    </div>
  )
}

export default CategoryFilter
