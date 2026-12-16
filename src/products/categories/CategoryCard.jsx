import { Link } from 'react-router'
import styles from './CategoryCard.module.css'

function CategoryCard({ category }) {
  const imageUrl =
    `${import.meta.env.BASE_URL}images/products/${category.image}`

  const categoryUrl =
    `/shop?category=${encodeURIComponent(category.name)}`

  return (
    <Link
      to={categoryUrl}
      className={styles.categoryCard}
      aria-label={`Explore ${category.name}`}
    >
      <div className={styles.imageContainer}>
        <img
          className={styles.categoryImage}
          src={imageUrl}
          alt=""
          width="1200"
          height="1200"
          loading="lazy"
          decoding="async"
        />
      </div>

      <div className={styles.categoryContent}>
        <h3 className={styles.categoryName}>
          {category.name}
        </h3>

        <p className={styles.categoryDescription}>
          {category.description}
        </p>

        <span className={styles.categoryAction}>
          Explore category

          <svg
            width="18"
            height="18"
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
        </span>
      </div>
    </Link>
  )
}

export default CategoryCard
