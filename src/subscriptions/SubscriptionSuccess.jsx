import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { getSubscription } from '../api/subscriptionService'
import { isValidSubscriptionPublicId } from './subscriptionCredentials'
import {
  loadSubscriptionCredentials,
  loadCurrentSubscriptionCredentials,
  setCurrentSubscription,
} from './subscriptionStorage'
import styles from '../checkout/CheckoutSuccess.module.css'

const POLL_INTERVAL_MS = 2000
const MAX_POLL_ATTEMPTS = 5

const INITIAL_RESULT = {
  status: 'loading',
  subscription: null,
  error: '',
  polling: false,
  storageNotice: '',
}

function formatBillingDate(value) {
  if (!value) {
    return 'Not available'
  }

  return new Intl.DateTimeFormat('en-US', {
    dateStyle: 'medium',
    timeZone: 'UTC',
  }).format(new Date(value))
}

function getStatusMessage(subscription) {
  if (subscription.checkout_status === 'pending') {
    return 'Subscription verification pending'
  }

  if (subscription.checkout_status === 'failed') {
    return 'Subscription checkout unsuccessful'
  }

  if (subscription.checkout_status === 'expired') {
    return 'Subscription checkout expired'
  }

  if (
    subscription.checkout_status === 'completed' &&
    subscription.stripe_status === 'active'
  ) {
    return 'Sandbox membership active'
  }

  return 'Subscription is not currently active'
}

function SubscriptionDetails({ subscription }) {
  const amount = new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: subscription.currency.toUpperCase(),
  }).format(subscription.amount_cents / 100)

  return (
    <div className={styles.notice}>
      <h2>Subscription details</h2>

      <p>
        <strong>Membership:</strong> STACK / SUPPLY PLUS
      </p>

      <p>
        <strong>Price:</strong> {amount} USD / month
      </p>

      <p>
        <strong>Checkout status:</strong>{' '}
        {subscription.checkout_status}
      </p>

      <p>
        <strong>Subscription status:</strong>{' '}
        {subscription.stripe_status ?? 'Not available'}
      </p>

      <p>
        <strong>Billing period starts (UTC):</strong>{' '}
        {formatBillingDate(subscription.current_period_start)}
      </p>

      <p>
        <strong>Billing period ends (UTC):</strong>{' '}
        {formatBillingDate(subscription.current_period_end)}
      </p>

      <p>
        <strong>Cancel at period end:</strong>{' '}
        {subscription.cancel_at_period_end ? 'Yes' : 'No'}
      </p>
    </div>
  )
}

function SubscriptionLookup({ publicId }) {
  const [result, setResult] = useState(INITIAL_RESULT)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let active = true
    let timeoutId
    let remainingPolls = MAX_POLL_ATTEMPTS

    async function retrieveSubscription() {
      const credentials =
        loadSubscriptionCredentials(publicId)

      if (!credentials) {
        setResult({
          ...INITIAL_RESULT,
          status: 'unavailable',
          error:
            'Subscription access is unavailable in this browser tab.',
        })

        return
      }

      try {
        const subscription = await getSubscription(
          credentials.publicId,
          credentials.accessToken
        )

        if (!active) {
          return
        }

        const shouldPoll =
          subscription.checkout_status === 'pending' &&
          remainingPolls > 0

        let storageNotice = ''

        const verifiedActive =
          subscription.checkout_status === 'completed' &&
          subscription.stripe_status === 'active'

        if (verifiedActive) {
          const current =
            loadCurrentSubscriptionCredentials()

          if (
            current &&
            current.publicId !==
              subscription.public_id.toLowerCase()
          ) {
            storageNotice =
              'Another subscription is already saved as your current membership.'
          } else if (
            !setCurrentSubscription(subscription.public_id)
          ) {
            storageNotice =
              'Your subscription was verified, but current membership access could not be saved.'
          }
        }

        setResult({
          status: 'success',
          subscription,
          error: '',
          polling: shouldPoll,
          storageNotice,
        })

        if (shouldPoll) {
          remainingPolls -= 1

          timeoutId = setTimeout(
            retrieveSubscription,
            POLL_INTERVAL_MS
          )
        }
      } catch (error) {
        if (!active) {
          return
        }

        setResult({
          ...INITIAL_RESULT,
          status: 'error',
          error:
            error instanceof Error
              ? error.message
              : 'Unable to retrieve your subscription.',
        })
      }
    }

    retrieveSubscription()

    return () => {
      active = false
      clearTimeout(timeoutId)
    }
  }, [publicId, attempt])

  function retry() {
    setResult(INITIAL_RESULT)
    setAttempt((previous) => previous + 1)
  }

  if (result.status === 'loading') {
    return (
      <p className={styles.lookupMessage} role="status">
        Retrieving your subscription...
      </p>
    )
  }

  if (
    result.status === 'error' ||
    result.status === 'unavailable'
  ) {
    return (
      <div className={styles.lookupError}>
        <p role="alert">{result.error}</p>

        <button
          type="button"
          className={styles.secondaryAction}
          onClick={retry}
        >
          Check subscription status
        </button>
      </div>
    )
  }

  return (
    <>
      <div className={styles.notice} role="status">
        <strong>
          {getStatusMessage(result.subscription)}
        </strong>

        <p>
          No real charges have been made.
        </p>
      </div>

      <SubscriptionDetails
        subscription={result.subscription}
      />

      {result.storageNotice && (
        <p className={styles.lookupMessage} role="status">
          {result.storageNotice}
        </p>
      )}

      {result.subscription.checkout_status === 'pending' && (
        <p className={styles.lookupMessage}>
          {result.polling
            ? 'Checking subscription status automatically...'
            : 'Automatic checks have paused. You can check again.'}
        </p>
      )}

      <button
        type="button"
        className={styles.secondaryAction}
        onClick={retry}
      >
        Check subscription status
      </button>
    </>
  )
}

function SubscriptionSuccess() {
  const [searchParams] = useSearchParams()

  const sessionId = searchParams.get('session_id')
  const publicId = searchParams.get('subscription_id')

  const hasSandboxSession =
    /^cs_test_[a-zA-Z0-9]+$/.test(sessionId ?? '')

  const hasSubscriptionReference =
    hasSandboxSession &&
    isValidSubscriptionPublicId(publicId)

  return (
    <section
      className={styles.checkoutReturn}
      aria-labelledby="subscription-return-heading"
    >
      <div className={styles.panel}>
        <span className={styles.badge}>
          SANDBOX / MEMBERSHIP
        </span>

        <div
          className={styles.icon}
          aria-hidden="true"
        >
          {hasSubscriptionReference ? '↗' : '!'}
        </div>

        <h1
          id="subscription-return-heading"
          className={styles.title}
        >
          {hasSubscriptionReference
            ? 'Subscription return received.'
            : 'Subscription session unavailable.'}
        </h1>

        <p className={styles.description}>
          {hasSubscriptionReference
            ? 'We are checking your sandbox membership status.'
            : 'A valid sandbox subscription reference was not provided.'}
        </p>

        {hasSubscriptionReference && (
          <SubscriptionLookup
            key={publicId}
            publicId={publicId}
          />
        )}

        <div className={styles.actions}>
          <Link
            className={styles.primaryAction}
            to="/membership"
          >
            Return to Membership
          </Link>

          <Link
            className={styles.secondaryAction}
            to="/shop"
          >
            Continue Shopping
          </Link>
        </div>

        <p className={styles.footer}>
          STACK / SUPPLY — Demonstration storefront
        </p>
      </div>
    </section>
  )
}

export default SubscriptionSuccess
