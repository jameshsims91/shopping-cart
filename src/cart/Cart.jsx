import { Link } from 'react-router'
import styles from './Cart.module.css'
import { useCart } from '../useCart'
import CartItem from './CartItem'
import CartSummary from './CartSummary'
import EmptyCart from './EmptyCart'

const Cart = () => {
  const {
    cartItems,
    updateQuantity,
    removeFromCart,
    cartCount,
    cartTotal,
  } = useCart()

  return (
    <div className={styles.cartContainer}>
      <nav
        className={styles.breadcrumbs}
        aria-label="Breadcrumb"
      >
        <ol>
          <li>
            <Link to="/">Home</Link>
          </li>

          <li aria-current="page">
            Shopping Cart
          </li>
        </ol>
      </nav>

      <header className={styles.cartHeader}>
        <p className={styles.eyebrow}>
          Your Workspace
        </p>

        <h1 className={styles.title}>
          Your Cart
        </h1>

        <p className={styles.description}>
          Review your workspace essentials.
        </p>
      </header>

      {cartItems.length === 0 ? (
        <EmptyCart />
      ) : (
        <div className={styles.cartLayout}>
          <section
            className={styles.cartItems}
            aria-label="Cart items"
          >
            {cartItems.map((item) => (
              <CartItem
                key={item.id}
                item={item}
                onUpdateQuantity={updateQuantity}
                onRemove={removeFromCart}
              />
            ))}
          </section>

          <CartSummary
            cartCount={cartCount}
            cartTotal={cartTotal}
          />
        </div>
      )}
    </div>
  )
}

export default Cart
