import { Link } from 'react-router'
import { useProducts } from '../../useProducts'
import ProductCard from '../ProductCard'
import styles from './RelatedProducts.module.css'

function RelatedProducts({ product }) {
  const { products, loading, error, retry } = useProducts()

  const relatedProducts = products
    .filter(
      (item) =>
        item.category === product.category &&
        item.id !== product.id
    )
    .slice(0, 4)

  if (!loading && !error && relatedProducts.length === 0) {
    return null
  }

  return (
    <section
      className={styles.relatedSection}
      aria-labelledby="related-products-heading"
      aria-busy={loading}
    >
      <header className={styles.sectionHeader}>
        <div>
          <h2 id="related-products-heading">
            Complete your setup
          </h2>

          <p>
            Explore more from {product.category}.
          </p>
        </div>

        <Link
          className={styles.categoryLink}
          to={`/shop?category=${encodeURIComponent(
            product.category
          )}`}
        >
          View all {product.category}
        </Link>
      </header>

      {loading ? (
        <p
          className={styles.statusMessage}
          role="status"
        >
          Loading related products...
        </p>
      ) : error ? (
        <div className={styles.feedback}>
          <p role="alert">
            Unable to load related products.
          </p>

          <button
            className={styles.retryButton}
            type="button"
            onClick={retry}
          >
            Try again
          </button>
        </div>
      ) : (
        <div className={styles.productGrid}>
          {relatedProducts.map((item) => (
            <ProductCard
              key={item.id}
              product={item}
            />
          ))}
        </div>
      )}
    </section>
  )
}

export default RelatedProducts
