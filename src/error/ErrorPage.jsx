import { Link } from 'react-router'
import styles from './ErrorPage.module.css'

function ErrorPage() {
  return (
    <main className={styles.errorPage}>
      <title>Page Not Found | STACK / SUPPLY</title>

      <header className={styles.header}>
        <Link
          to="/"
          className={styles.brand}
          aria-label="STACK / SUPPLY home"
        >
          STACK <span>/</span> SUPPLY
        </Link>
      </header>

      <div className={styles.errorContent}>
        <section
          className={styles.errorCard}
          aria-labelledby="error-heading"
        >
          <span className={styles.errorBadge}>
            ERROR / 404
          </span>

          <div
            className={styles.errorNumber}
            aria-hidden="true"
          >
            404
          </div>

          <div
            className={styles.accentLine}
            aria-hidden="true"
          />

          <h1
            id="error-heading"
            className={styles.title}
          >
            Page not found.
          </h1>

          <p className={styles.message}>
            Looks like you've taken a wrong turn.
            Your next workspace upgrade is still waiting.
          </p>

          <div className={styles.actions}>
            <Link
              to="/shop"
              className={styles.shopButton}
            >
              Explore Collection
              <span aria-hidden="true"> →</span>
            </Link>

            <Link
              to="/"
              className={styles.homeLink}
            >
              Return Home
            </Link>
          </div>
        </section>
      </div>

      <footer className={styles.footer}>
        Upgrade your workspace. Elevate your workflow.
      </footer>
    </main>
  )
}

export default ErrorPage