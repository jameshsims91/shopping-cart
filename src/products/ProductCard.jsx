import { useState } from 'react'
import { useCart } from '../useCart'
import styles from './ProductCard.module.css'
import { Link } from 'react-router'

function ProductCard({ product }) {
  const [quantity, setQuantity] = useState(1)
  const { addToCart } = useCart()

  const changeQuantity = (value) => {
    const amount = Math.max(1, Math.floor(Number(value) || 1))
    setQuantity(amount)
  }

  const handleAddToCart = () => {
    if (quantity < 1) return

    addToCart(product, quantity)
    setQuantity(1)
  }

  return (
    <article className={styles.productCard}>
      <Link
        className={styles.imageContainer}
        to={`/shop/${product.slug}`}
        aria-label={`View ${product.name} details`}
      >
        <img
          className={styles.productImage}
          src={product.image}
          alt={product.name}
          width="1200"
          height="1200"
          loading="lazy"
          decoding="async"
        />
      </Link>

      <div className={styles.productInfo}>
        {product.category && (
          <p className={styles.productCategory}>
            {product.category}
          </p>
        )}

        <h2 className={styles.productName}>
          <Link
            className={styles.productLink}
            to={`/shop/${product.slug}`}
          >
            {product.name}
          </Link>
        </h2>

        <p className={styles.productPrice}>
          ${product.price.toFixed(2)}
        </p>
      </div>

      <div className={styles.cardActions}>
        <div className={styles.quantityRow}>
          <span
            className={styles.quantityLabel}
            aria-hidden="true"
          >
            Quantity
          </span>

          <div
            className={styles.quantityControls}
            role="group"
            aria-label={`${product.name} quantity controls`}
          >
            <button
              type="button"
              className={styles.quantityBtn}
              disabled={quantity <= 1}
              onClick={() => changeQuantity(quantity - 1)}
              aria-label={`Decrease ${product.name} quantity`}
            >
              −
            </button>

            <input
              className={styles.quantityInput}
              type="number"
              min={1}
              step="1"
              value={quantity}
              onChange={(event) =>
                changeQuantity(event.target.value)
              }
              aria-label={`${product.name} quantity`}
            />

            <button
              type="button"
              className={styles.quantityBtn}
              onClick={() => changeQuantity(quantity + 1)}
              aria-label={`Increase ${product.name} quantity`}
            >
              +
            </button>
          </div>
        </div>

        <button
          type="button"
          className={styles.addToCartBtn}
          disabled={quantity < 1}
          onClick={handleAddToCart}
        >
          <svg
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            focusable="false"
          >
            <path d="M3 3h2l2.5 12h11l2-8H6" />
            <circle cx="9" cy="20" r="1" />
            <circle cx="18" cy="20" r="1" />
          </svg>

          Add to Cart
        </button>
      </div>
    </article>
  )
}

export default ProductCard
