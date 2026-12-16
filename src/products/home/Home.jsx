import { Link } from 'react-router'
import { useProducts } from '../../useProducts'
import ProductCard from '../ProductCard'
import CategoryCard from '../categories/CategoryCard'
import categories from '../categories/categories'
import styles from './Home.module.css'

const heroImage =
  `${import.meta.env.BASE_URL}images/products/type-75-keyboard.webp`

function Home() {
  const {
    products: featuredProducts,
    loading,
    error,
  } = useProducts({ featured: true })

  return (
    <div className={styles.homeContainer}>
      <section
        className={styles.hero}
        aria-labelledby="hero-heading"
      >
        <div className={styles.heroInner}>
          <div className={styles.heroContent}>
            <p className={styles.eyebrow}>
              Built for your workflow
            </p>

            <h1
              id="hero-heading"
              className={styles.heroTitle}
            >
              Upgrade your workspace.{' '}
              <span className={styles.heroAccent}>
                Elevate your workflow.
              </span>
            </h1>

            <p className={styles.heroDescription}>
              Purposefully selected workspace essentials
              for developers, creators and modern
              professionals.
            </p>

            <div className={styles.heroActions}>
              <Link
                to="/shop"
                className={styles.primaryAction}
              >
                Shop Collection

                <svg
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
                  <path d="M5 12h14M12 5l7 7-7 7" />
                </svg>
              </Link>

              <a
                href="#featured-products"
                className={styles.secondaryAction}
              >
                Explore Featured
              </a>
            </div>
          </div>

          <div className={styles.heroVisual}>
            <img
              className={styles.heroImage}
              src={heroImage}
              alt="Type 75 Mechanical Keyboard"
              width="1200"
              height="1200"
              fetchPriority="high"
            />

            <div className={styles.heroImageCaption}>
              <span className={styles.heroProductLabel}>
                Workspace essentials
              </span>

              <span className={styles.heroProductName}>
                Type 75 Mechanical Keyboard
              </span>
            </div>
          </div>
        </div>
      </section>

      <section
        id="featured-products"
        className={styles.featuredSection}
        aria-labelledby="featured-heading"
      >
        <div className={styles.sectionHeader}>
          <div>
            <p className={styles.sectionEyebrow}>
              Curated for your setup
            </p>

            <h2
              id="featured-heading"
              className={styles.title}
            >
              Featured Products
            </h2>

            <p className={styles.sectionDescription}>
              Upgrade your everyday setup.
            </p>
          </div>

          <Link
            to="/shop"
            className={styles.viewAllLink}
          >
            View all products
            <span aria-hidden="true"> →</span>
          </Link>
        </div>

        {loading ? (
          <p
            className={styles.statusMessage}
            role="status"
          >
            Loading featured products...
          </p>
        ) : error ? (
          <p
            className={styles.errorMessage}
            role="alert"
          >
            Unable to load featured products.
            Please try again later.
          </p>
        ) : featuredProducts.length === 0 ? (
          <p className={styles.statusMessage}>
            No featured products available.
          </p>
        ) : (
          <div className={styles.productGrid}>
            {featuredProducts.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
              />
            ))}
          </div>
        )}
      </section>

      <section
        id="shop-by-category"
        className={styles.categoriesSection}
        aria-labelledby="categories-heading"
      >
        <div className={styles.categoriesInner}>
          <div className={styles.sectionHeader}>
            <div>
              <p className={styles.sectionEyebrow}>
                Find your setup
              </p>

              <h2
                id="categories-heading"
                className={styles.title}
              >
                Shop by Category
              </h2>

              <p className={styles.sectionDescription}>
                Everything you need to build a better workspace.
              </p>
            </div>
          </div>

          <div className={styles.categoryGrid}>
            {categories.map((category) => (
              <CategoryCard
                key={category.name}
                category={category}
              />
            ))}
          </div>
        </div>
      </section>
    </div>
  )
}

export default Home
