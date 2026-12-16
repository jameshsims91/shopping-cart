import { Link } from 'react-router'
import categories from '../products/categories/categories'
import styles from './Footer.module.css'

function Footer() {
  const currentYear = new Date().getFullYear()

  return (
    <footer className={styles.footer}>
      <div className={styles.footerInner}>
        <div className={styles.footerGrid}>
          {/* Brand information */}

          <div className={styles.brandColumn}>
            <Link
              to="/"
              className={styles.brand}
              aria-label="STACK / SUPPLY home"
            >
              STACK <span className={styles.brandAccent}>/</span> SUPPLY
            </Link>

            <p className={styles.tagline}>
              Upgrade your workspace. Elevate your workflow.
            </p>

            <p className={styles.description}>
              Workspace essentials for developers, creators
              and modern professionals.
            </p>
          </div>

          {/* Quick navigation */}

          <nav
            className={styles.footerColumn}
            aria-label="Footer navigation"
          >
            <h2 className={styles.columnHeading}>
              Quick Links
            </h2>

            <ul className={styles.linkList}>
              <li>
                <Link to="/">Home</Link>
              </li>

              <li>
                <Link to="/shop">Shop All Products</Link>
              </li>

              <li>
                <Link to="/membership">PLUS Membership</Link>
              </li>

              <li>
                <Link to="/cart">Your Cart</Link>
              </li>
            </ul>
          </nav>

          {/* Product categories */}

          <nav
            className={styles.footerColumn}
            aria-label="Footer categories"
          >
            <h2 className={styles.columnHeading}>
              Categories
            </h2>

            <ul className={styles.linkList}>
              {categories.map((category) => (
                <li key={category.name}>
                  <Link
                    to={`/shop?category=${encodeURIComponent(category.name)}`}
                  >
                    {category.name}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          {/* Portfolio information */}

          <div className={styles.footerColumn}>
            <h2 className={styles.columnHeading}>
              About STACK / SUPPLY
            </h2>

            <p className={styles.description}>
              A full-stack e-commerce portfolio project
              built with React and Ruby on Rails.
            </p>

            <ul className={styles.linkList}>
              <li>
                <a
                  href="https://github.com/jameshsims91/shopping-cart"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  View source code
                  <span aria-hidden="true"> ↗</span>
                </a>
              </li>

              <li>
                <a
                  href="https://jameshsims.tech/"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Developer portfolio
                  <span aria-hidden="true"> ↗</span>
                </a>
              </li>
            </ul>
          </div>
        </div>

        {/* Copyright and demonstration disclaimer */}

        <div className={styles.footerBottom}>
          <p>
            © {currentYear} STACK / SUPPLY
          </p>

          <p>
            Demonstration storefront · No real purchases
            or payments
          </p>
        </div>
      </div>
    </footer>
  )
}

export default Footer
