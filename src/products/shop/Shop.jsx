import { useSearchParams } from 'react-router'
import styles from './Shop.module.css'
import { useProducts } from '../../useProducts'
import ProductCard from '../ProductCard'
import ProductSearch from '../search/ProductSearch'
import CategoryFilter from '../categories/CategoryFilter'
import ProductSort from '../sorting/ProductSort'
import CatalogResults from '../results/CatalogResults'
import CatalogState from '../states/CatalogState'
import { normalizeSortOption, sortProducts } from '../sorting/sortProducts'
import categories from '../categories/categories'

function Shop() {
  const { products, loading, error, retry } = useProducts()
  const [searchParams, setSearchParams] = useSearchParams()
  const searchQuery = searchParams.get('q') ?? ''
  const categoryParam = searchParams.get('category') ?? ''
  const selectedCategory = categories.some(
    (category) => category.name === categoryParam
  )
    ? categoryParam
    : ''

  const sortOption = normalizeSortOption(
    searchParams.get('sort')
  )

  const hasActiveFilters =
    searchParams.has('q') ||
    searchParams.has('category') ||
    searchParams.has('sort')

  function handleSearchChange(value) {
    setSearchParams((previousParams) => {
      const nextParams = new URLSearchParams(
        previousParams
      )

      if (value !== '') {
        nextParams.set('q', value)
      } else {
        nextParams.delete('q')
      }

      return nextParams
    }, { replace: true })
  }

  function handleCategoryChange(category) {
    if (category === selectedCategory) return

    setSearchParams((previousParams) => {
      const nextParams = new URLSearchParams(
        previousParams
      )

      if (category) {
        nextParams.set('category', category)
      } else {
        nextParams.delete('category')
      }

      return nextParams
    })
  }

  function handleSortChange(value) {
    const nextSort = normalizeSortOption(value)

    if (nextSort === sortOption) return

    setSearchParams((previousParams) => {
      const nextParams = new URLSearchParams(
        previousParams
      )

      if (nextSort === 'featured') {
        nextParams.delete('sort')
      } else {
        nextParams.set('sort', nextSort)
      }

      return nextParams
    })
  }

  function handleClearFilters() {
    if (!hasActiveFilters) return

    setSearchParams((previousParams) => {
      const nextParams = new URLSearchParams(
        previousParams
      )

      nextParams.delete('q')
      nextParams.delete('category')
      nextParams.delete('sort')

      return nextParams
    })
  }

  const normalizedQuery =
    searchQuery.trim().toLowerCase()

  const filteredProducts = products.filter((product) => {
    const matchesCategory =
      selectedCategory === '' ||
      product.category === selectedCategory

    const searchableFields = [
      product.name,
      product.description,
      product.category,
    ]

    const matchesSearch = searchableFields.some((field) =>
      (field ?? '')
        .toLowerCase()
        .includes(normalizedQuery)
    )

    return matchesCategory && matchesSearch
  })

  const sortedProducts = sortProducts(
    filteredProducts,
    sortOption
  )

  return (
    <div className={styles.shopContainer}>
      <header className={styles.shopHeader}>
        <p className={styles.eyebrow}>
          The Collection
        </p>

        <h1 className={styles.title}>
          Shop Collection
        </h1>

        <p className={styles.description}>
          Purposefully selected essentials for your
          ideal workspace.
        </p>
      </header>

      <div className={styles.catalogControls}>
        <div className={styles.searchSortRow}>
          <ProductSearch
            searchQuery={searchQuery}
            onSearchChange={handleSearchChange}
          />
          <ProductSort
            sortOption={sortOption}
            onSortChange={handleSortChange}
          />
        </div>

        <CategoryFilter
          selectedCategory={selectedCategory}
          onCategoryChange={handleCategoryChange}
        />
      </div>

      {!loading && !error && (
        <div className={styles.CatalogResults}>
          <CatalogResults
            resultCount={sortedProducts.length}
            totalCount={products.length}
            hasActiveFilters={hasActiveFilters}
            onClearFilters={handleClearFilters}
          />
        </div>
      )}

      <section
        className={styles.catalogSection}
        aria-label="Product catalog"
        aria-busy={loading}
      >
        {loading ? (
          <CatalogState state="loading" />
        ) : error ? (
          <CatalogState
            state="error"
            onAction={retry}
          />
        ) : products.length === 0 ? (
          <CatalogState state="empty" />
        ) : sortedProducts.length === 0 ? (
          <CatalogState
            state="no-results"
            onAction={handleClearFilters}
          />
        ) : (
          <div className={styles.merchGrid}>
            {sortedProducts.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
              />
            ))}
          </div>
        )}
      </section>
    </div>
  )
}

export default Shop
