import styles from './CurrentMembership.module.css'

const STRIPE_STATUS_LABELS = {
  active: 'Active',
  trialing: 'Trialing',
  past_due: 'Past due',
  unpaid: 'Unpaid',
  canceled: 'Canceled',
  paused: 'Paused',
  incomplete: 'Incomplete',
  incomplete_expired: 'Expired',
}

const CHECKOUT_STATUS_LABELS = {
  pending: 'Verification pending',
  failed: 'Checkout failed',
  expired: 'Checkout expired',
}

function getStatusLabel(subscription) {
  if (subscription.checkout_status !== 'completed') {
    return (
      CHECKOUT_STATUS_LABELS[subscription.checkout_status] ||
      'Unavailable'
    )
  }

  return (
    STRIPE_STATUS_LABELS[subscription.stripe_status] ||
    'Unavailable'
  )
}

function formatDate(value) {
  if (!value) {
    return 'Not available'
  }

  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(value))
}

function CurrentMembership({
  status,
  subscription,
  error,
  onRefresh,
  canManage = false,
  onManage,
  portalLoading = false,
  portalError = '',
}) {
  if (status === 'none') {
    return null
  }

  const completed = subscription?.checkout_status === 'completed'

  const active = completed &&
    subscription.stripe_status === 'active'

  const scheduledCancellation = completed &&
    subscription.cancel_at_period_end

  const price = subscription
    ? new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: subscription.currency.toUpperCase(),
      }).format(subscription.amount_cents / 100)
    : null

  return (
    <section
      className={styles.membership}
      aria-labelledby="current-membership-heading"
    >
      <h2 id="current-membership-heading">
        Your membership
      </h2>

      {status === 'loading' && (
        <p className={styles.message} role="status">
          Retrieving your membership...
        </p>
      )}

      {status === 'error' && (
        <>
          <p className={styles.error} role="alert">
            {error || 'Unable to retrieve your membership.'}
          </p>

          <button
            type="button"
            className={styles.refreshButton}
            onClick={onRefresh}
          >
            Try again
          </button>
        </>
      )}

      {status === 'success' && subscription && (
        <>
          <p
            className={
              active
                ? `${styles.statusBadge} ${styles.activeBadge}`
                : styles.statusBadge
            }
          >
            {getStatusLabel(subscription)}
          </p>

          <p className={styles.price}>
            <span className={styles.amount}>
              {price}
            </span>

            <span className={styles.interval}>
              {subscription.currency.toUpperCase()} / month
            </span>
          </p>

          <dl className={styles.details}>
            <div>
              <dt>Billing period start</dt>

              <dd>
                {formatDate(subscription.current_period_start)}
              </dd>
            </div>

            <div>
              <dt>Billing period end</dt>

              <dd>
                {formatDate(subscription.current_period_end)}
              </dd>
            </div>

            {completed && (
              active ||
              subscription.stripe_status === 'trialing'
            ) && (
              <div>
                <dt>Automatic renewal</dt>

                <dd>
                  {scheduledCancellation
                    ? 'Disabled'
                    : 'Enabled'}
                </dd>
              </div>
            )}
          </dl>

          {subscription.checkout_status === 'pending' && (
            <p className={styles.message} role="status">
              Your subscription is awaiting verification.
            </p>
          )}

          {scheduledCancellation && active && (
            <div
              className={styles.notice}
              role="status"
            >
              <strong>Cancellation scheduled.</strong>

              <p>
                Your membership will end at the close
                of the current billing period.
              </p>

              {subscription.current_period_end && (
                <p>
                  Scheduled end date:{' '}
                  {formatDate(
                    subscription.current_period_end
                  )}
                </p>
              )}
            </div>
          )}

          {completed && (
            subscription.stripe_status === 'past_due' ||
            subscription.stripe_status === 'unpaid'
          ) && (
            <p className={styles.notice} role="status">
              Your membership requires payment attention.
            </p>
          )}

          {canManage && (
            <button
              type="button"
              className={styles.manageButton}
              disabled={portalLoading}
              onClick={onManage}
            >
              {portalLoading
                ? 'Opening membership portal...'
                : 'Manage Membership'}
            </button>
          )}

          {portalLoading && (
            <p className={styles.message} role="status">
              Preparing your secure membership portal.
            </p>
          )}

          {portalError && (
            <p className={styles.error} role="alert">
              {portalError}
            </p>
          )}

          <button
            type="button"
            className={styles.refreshButton}
            disabled={portalLoading}
            onClick={onRefresh}
          >
            Refresh membership status
          </button>
        </>
      )}

      <p className={styles.disclaimer}>
        Sandbox membership. No real charges will be made.
      </p>
    </section>
  )
}

export default CurrentMembership
