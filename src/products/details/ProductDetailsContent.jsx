import { useState } from 'react'
import { Link } from 'react-router'
import { useCart } from '../../useCart'
import RelatedProducts from './RelatedProducts'
import styles from './ProductDetails.module.css'

function ProductDetailsContent({ product }) {
  const [quantity, setQuantity] = useState(1)
  const { addToCart } = useCart()

  function changeQuantity(value) {
    setQuantity(
      Math.max(1, Math.floor(Number(value) || 1))
    )
  }

  function handleAddToCart() {
    addToCart(product, quantity)
    setQuantity(1)
  }

  return (
    <div className={styles.detailsContainer}>
      <nav
        className={styles.breadcrumbs}
        aria-label="Breadcrumb"
      >
        <ol>
          <li>
            <Link to="/">Home</Link>
          </li>
          <li>
            <Link to="/shop">Shop</Link>
          </li>
          <li aria-current="page">
            {product.name}
          </li>
        </ol>
      </nav>

      <section
        className={styles.productLayout}
        aria-labelledby="product-heading"
      >
        <div className={styles.imageContainer}>
          <img
            className={styles.productImage}
            src={product.image}
            alt={product.name}
            width="1200"
            height="1200"
            fetchPriority="high"
          />
        </div>

        <div className={styles.productInfo}>
          <Link
            className={styles.category}
            to={`/shop?category=${encodeURIComponent(
              product.category
            )}`}
          >
            {product.category}
          </Link>

          <h1
            className={styles.productName}
            id="product-heading"
          >
            {product.name}
          </h1>

          <p className={styles.price}>
            ${product.price.toFixed(2)}
          </p>

          <p className={styles.description}>
            {product.description}
          </p>

          <div className={styles.purchaseControls}>
            <label
              className={styles.quantityLabel}
              htmlFor="detail-quantity"
            >
              Quantity
            </label>

            <div
              className={styles.quantityControls}
              role="group"
              aria-label={`${product.name} quantity controls`}
            >
              <button
                type="button"
                aria-label="Decrease quantity"
                disabled={quantity <= 1}
                onClick={() => changeQuantity(quantity - 1)}
              >
                −
              </button>

              <input
                id="detail-quantity"
                type="number"
                min="1"
                step="1"
                value={quantity}
                onChange={(event) =>
                  changeQuantity(event.target.value)
                }
              />

              <button
                type="button"
                aria-label="Increase quantity"
                onClick={() => changeQuantity(quantity + 1)}
              >
                +
              </button>
            </div>

            <button
              className={styles.addToCartButton}
              type="button"
              onClick={handleAddToCart}
            >
              Add to Cart
            </button>

            <p className={styles.demoNotice}>
              Demonstration storefront — no real purchases
              or payments.
            </p>

            <Link
              className={styles.viewCart}
              to="/cart"
            >
              View Cart
            </Link>
          </div>
        </div>
      </section>

      <RelatedProducts product={product} />
    </div>
  )
}

export default ProductDetailsContent
