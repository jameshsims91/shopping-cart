import { useId, useRef, useState } from 'react'
import { Link, NavLink } from 'react-router'
import { useCart } from '../useCart'
import styles from './NavBar.module.css'

function NavBar() {
  const { cartCount } = useCart()
  const [menuOpen, setMenuOpen] = useState(false)

  const menuId = useId()
  const menuButtonRef = useRef(null)

  const closeMenu = () => {
    setMenuOpen(false)
  }

  const handleKeyDown = (event) => {
    if (event.key === 'Escape' && menuOpen) {
      closeMenu()
      menuButtonRef.current?.focus()
    }
  }

  const getLinkClass = ({ isActive }) =>
    `${styles.navLink} ${isActive ? styles.activeLink : ''}`

  const getCartClass = ({ isActive }) =>
    `${styles.cartLink} ${isActive ? styles.activeLink : ''}`

  return (
    <header className={styles.header}>
      <nav
        className={styles.navBar}
        aria-label="Main navigation"
        onKeyDown={handleKeyDown}
      >
        <button
          ref={menuButtonRef}
          type="button"
          className={styles.menuButton}
          aria-label={menuOpen ? 'Close menu' : 'Open menu'}
          aria-expanded={menuOpen}
          aria-controls={menuId}
          onClick={() => setMenuOpen((previous) => !previous)}
        >
          <svg
            width="24"
            height="24"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            aria-hidden="true"
            focusable="false"
          >
            {menuOpen ? (
              <>
                <path d="M6 6l12 12" />
                <path d="M18 6L6 18" />
              </>
            ) : (
              <>
                <path d="M4 6h16" />
                <path d="M4 12h16" />
                <path d="M4 18h16" />
              </>
            )}
          </svg>
        </button>

        <Link
          to="/"
          className={styles.brand}
          aria-label="STACK / SUPPLY"
          onClick={closeMenu}
        >
          STACK <span className={styles.brandAccent}>/</span> SUPPLY
        </Link>

        <ul
          id={menuId}
          className={`${styles.navList} ${
            menuOpen ? styles.menuOpen : ''
          }`}
        >
          <li>
            <NavLink
              to="/"
              end
              className={getLinkClass}
              onClick={closeMenu}
            >
              Home
            </NavLink>
          </li>

          <li>
            <NavLink
              to="/shop"
              className={getLinkClass}
              onClick={closeMenu}
            >
              Shop
            </NavLink>
          </li>

          <li>
            <NavLink
              to="/membership"
              className={getLinkClass}
              onClick={closeMenu}
            >
              Membership
            </NavLink>
          </li>
        </ul>

        <NavLink
          to="/cart"
          className={getCartClass}
          aria-label={`Cart(${cartCount})`}
          onClick={closeMenu}
        >
          <svg
            width="24"
            height="24"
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

          <span
            className={styles.cartBadge}
            aria-hidden="true"
          >
            {cartCount}
          </span>
        </NavLink>
      </nav>
    </header>
  )
}

export default NavBar
