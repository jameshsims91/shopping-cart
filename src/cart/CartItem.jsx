import { Link } from 'react-router'
import styles from './CartItem.module.css'

function CartItem({
  item,
  onUpdateQuantity,
  onRemove,
}) {
  const productPath = `/shop/${item.slug}`

  return (
    <article className={styles.cartItem}>
      <Link
        className={styles.imageContainer}
        to={productPath}
        aria-label={`View ${item.name} details`}
      >
        <img
          className={styles.productImage}
          src={item.image}
          alt={item.name}
          width="1200"
          height="1200"
          loading="lazy"
          decoding="async"
        />
      </Link>

      <div className={styles.itemDetails}>
        {item.category && (
          <p className={styles.category}>
            {item.category}
          </p>
        )}

        <h2 className={styles.itemName}>
          <Link to={productPath}>
            {item.name}
          </Link>
        </h2>

        <p className={styles.itemPrice}>
          ${item.price.toFixed(2)} each
        </p>

        <div
          className={styles.quantityControls}
          role="group"
          aria-label={`${item.name} quantity controls`}
        >
          <button
            type="button"
            className={styles.quantityBtn}
            disabled={item.quantity <= 1}
            onClick={() =>
              onUpdateQuantity(item.id, item.quantity - 1)
            }
            aria-label={`Decrease ${item.name} quantity`}
          >
            −
          </button>

          <input
            className={styles.quantityInput}
            type="number"
            min="1"
            step="1"
            value={item.quantity}
            onChange={(event) => {
              const value = event.target.value

              if (value !== '') {
                onUpdateQuantity(item.id, value)
              }
            }}
            aria-label={`${item.name} quantity`}
          />

          <button
            type="button"
            className={styles.quantityBtn}
            onClick={() =>
              onUpdateQuantity(item.id, item.quantity + 1)
            }
            aria-label={`Increase ${item.name} quantity`}
          >
            +
          </button>
        </div>

        <button
          type="button"
          className={styles.removeBtn}
          onClick={() => onRemove(item.id)}
          aria-label={`Remove ${item.name} from cart`}
        >
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            focusable="false"
          >
            <path d="M3 6h18" />
            <path d="M8 6V4h8v2" />
            <path d="M5 6l1 14h12l1-14" />
            <path d="M10 10v6M14 10v6" />
          </svg>

          Remove
        </button>
      </div>

      <div className={styles.itemTotals}>
        <p className={styles.itemSubtotal}>
          Subtotal: ${(item.price * item.quantity).toFixed(2)}
        </p>
      </div>
    </article>
  )
}

export default CartItem
