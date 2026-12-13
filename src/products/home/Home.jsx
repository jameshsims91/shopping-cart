import { useProducts } from '../../useProducts'
import ProductCard from '../ProductCard'
import styles from './Home.module.css'

function Home() {
  const {
    products: featuredProducts,
    loading,
    error,
  } = useProducts({ featured: true })

  if (loading) {
    return (
      <div className={styles.homeContainer}>
        <h1 className={styles.title}>Checkout the Merch!</h1>
        <p role="status">Loading featured products...</p>
      </div>
    )
  }

  if (error) {
    return (
      <div className={styles.homeContainer}>
        <h1 className={styles.title}>Checkout the Merch!</h1>
        <p role="alert">
          Unable to load featured products. Please try again later.
        </p>
      </div>
    )
  }

  if (featuredProducts.length === 0) {
    return (
      <div className={styles.homeContainer}>
        <h1 className={styles.title}>Checkout the Merch!</h1>
        <p>No featured products available.</p>
      </div>
    )
  }

  return (
    <div className={styles.homeContainer}>
      <h1 className={styles.title}>Checkout the Merch!</h1>

      <div className={styles.productGrid}>
        {featuredProducts.map((product) => (
          <ProductCard
            key={product.id}
            product={product}
          />
        ))}
      </div>
    </div>
  )
}

export default Home
