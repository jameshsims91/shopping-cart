import { useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { createSubscriptionCheckout, createSubscriptionPortal } from '../api/subscriptionService'
import { redirectToCheckout } from '../api/checkoutService'
import { saveSubscriptionCredentials, readCurrentSubscriptionAccess, } from './subscriptionStorage'
import { useCurrentSubscription } from './useCurrentSubscription'
import CurrentMembership from './CurrentMembership'
import SandboxPaymentInfo from '../components/SandboxPaymentInfo/SandboxPaymentInfo'
import styles from './Membership.module.css'

const PORTAL_MANAGEABLE_STATUSES = [
  'active',
  'past_due',
  'unpaid',
  'canceled',
  'paused'
]

function Membership() {
  const [checkoutLoading, setCheckoutLoading] = useState(false)
  const [checkoutError, setCheckoutError] = useState('')
  const currentMembership = useCurrentSubscription()

  const [portalLoading, setPortalLoading] = useState(false)
    const [portalError, setPortalError] = useState('')

    const portalPending = useRef(false)

    const portalRequestId = useRef(0)

    const refreshMembership = currentMembership.refresh

    const canManageMembership =
      currentMembership.status === 'success' &&
      currentMembership.subscription?.checkout_status === 'completed' &&
      PORTAL_MANAGEABLE_STATUSES.includes(
        currentMembership.subscription.stripe_status
      )

  const checkoutPending = useRef(false)
  const mounted = useRef(false)

  const [searchParams, setSearchParams] = useSearchParams()

  const checkoutCancelled =
    searchParams.get('checkout') === 'cancelled'

  const portalReturned =
      searchParams.get('portal') === 'returned'

  useEffect(() => {
    mounted.current = true

    return () => {
      mounted.current = false
    }
  }, [])

  useEffect(() => {
    function handlePageShow(event) {
      if (!event.persisted) {
        return
      }

      portalRequestId.current += 1
      portalPending.current = false

      setPortalLoading(false)
      setPortalError('')

      refreshMembership()
    }

    window.addEventListener('pageshow', handlePageShow)

    return () => {
      window.removeEventListener(
        'pageshow',
        handlePageShow,
      )
    }
  }, [refreshMembership])

  function dismissCancellation() {
    const nextParams = new URLSearchParams(searchParams)

    nextParams.delete('checkout')
    nextParams.delete('subscription_id')

    setSearchParams(nextParams, { replace: true })
  }

  function dismissPortalReturn() {
    const nextParams = new URLSearchParams(searchParams)

    nextParams.delete('portal')

    setSearchParams(nextParams, { replace: true })
  }

  async function handleCheckout() {
    if (
      checkoutPending.current ||
      currentMembership.status !== 'none'
    ) {
      return
    }

    if (readCurrentSubscriptionAccess().status !== 'none') {
      currentMembership.refresh()
      return
    }

    checkoutPending.current = true
    setCheckoutLoading(true)
    setCheckoutError('')

    if (checkoutCancelled) {
      dismissCancellation()
    }

    try {
      const checkout = await createSubscriptionCheckout()

      if (!mounted.current) {
        return
      }

      const credentialsSaved = saveSubscriptionCredentials(
        checkout.publicId,
        checkout.accessToken
      )

      if (!credentialsSaved) {
        throw new Error(
          'Unable to save subscription access. Please enable browser session storage and try again.'
        )
      }

      try {
        redirectToCheckout(checkout.checkoutUrl)
      } catch {
        throw new Error(
          'Unable to open Stripe Checkout. Please try again.'
        )
      }
    } catch (error) {
      if (!mounted.current) {
        return
      }

      checkoutPending.current = false
      setCheckoutLoading(false)

      setCheckoutError(
        error instanceof Error
          ? error.message
          : 'Unable to start subscription checkout. Please try again.'
      )
    }
  }

  function handleMembershipRefresh() {
    if (portalPending.current) {
      return
    }

    setPortalError('')
    currentMembership.refresh()
  }

  async function handleManageMembership() {
    if (
      portalPending.current ||
      !canManageMembership
    ) {
      return
    }

    const access = readCurrentSubscriptionAccess()

    if (
      access.status !== 'available' ||
      access.credentials.publicId !==
        currentMembership.subscription.public_id.toLowerCase()
    ) {
      setPortalError(
        'Membership access is unavailable. Refresh your membership and try again.'
      )

      return
    }

    const { publicId, accessToken } = access.credentials

    const requestId = ++portalRequestId.current
    portalPending.current = true
    setPortalLoading(true)
    setPortalError('')

    try {
      const portalUrl = await createSubscriptionPortal(
        publicId,
        accessToken,
      )

      if (
        !mounted.current ||
        requestId !== portalRequestId.current
      ) {
        return
      }

      const currentAccess = readCurrentSubscriptionAccess()

      if (
        currentAccess.status !== 'available' ||
        currentAccess.credentials.publicId !== publicId ||
        currentAccess.credentials.accessToken !== accessToken
      ) {
        throw new Error(
          'Membership access changed. Refresh your membership and try again.'
        )
      }

      try {
        redirectToCheckout(portalUrl)
      } catch {
        throw new Error(
          'Unable to open the subscription portal. Please try again.'
        )
      }
    } catch (error) {
      if (
        !mounted.current ||
        requestId !== portalRequestId.current
      ) {
        return
      }

      portalPending.current = false
      setPortalLoading(false)

      setPortalError(
        error instanceof Error
          ? error.message
          : 'Unable to open the subscription portal. Please try again.'
      )
    }
  }

  return (
    <div className={styles.membershipContainer}>
      <nav
        className={styles.breadcrumb}
        aria-label="Breadcrumb"
      >
        <ol>
          <li>
            <Link to="/">Home</Link>
          </li>

          <li aria-hidden="true">/</li>

          <li aria-current="page">
            Membership
          </li>
        </ol>
      </nav>

      {checkoutCancelled && (
        <div className={styles.cancellationNotice}>
          <div role="status">
            <strong>
              Subscription checkout cancelled.
            </strong>

            <p>
              Review your membership status before starting
              another sandbox checkout.
            </p>
          </div>

          <button
            type="button"
            className={styles.dismissNotice}
            onClick={dismissCancellation}
          >
            Dismiss
          </button>
        </div>
      )}

      {portalReturned && (
        <div className={styles.portalReturnNotice}>
          <div role="status">
            <strong>Membership portal return received.</strong>

            <p>
              Review your current membership information below.
              If a recent change is not displayed yet, refresh
              your membership status.
            </p>
          </div>

          <button
            type="button"
            className={styles.dismissPortalNotice}
            aria-label="Dismiss portal return notice"
            onClick={dismissPortalReturn}
          >
            Dismiss
          </button>
        </div>
      )}

      <section
        className={styles.hero}
        aria-labelledby="membership-heading"
      >
        <div className={styles.heroContent}>
          <p className={styles.eyebrow}>
            STACK / SUPPLY PLUS
          </p>

          <h1 id="membership-heading">
            Your workspace. Plus more.
          </h1>

          <p className={styles.description}>
            Explore a monthly subscription experience
            with STACK / SUPPLY PLUS.
          </p>

          <p className={styles.disclaimer}>
            This is a demonstration membership.
            No real payments or membership benefits
            are provided.
          </p>

          <Link
            className={styles.shopLink}
            to="/shop"
          >
            Explore Collection
          </Link>
        </div>

        {currentMembership.status === 'none' ? (
        <section
          className={styles.plan}
          aria-labelledby="plan-heading"
        >
          <h2 id="plan-heading">
            Monthly membership
          </h2>

          <p className={styles.price}>
            <span className={styles.amount}>
              $9.99
            </span>

            <span className={styles.interval}>
              USD / month
            </span>
          </p>

          <ul className={styles.features}>
            <li>Monthly recurring billing</li>
            <li>Stripe-hosted checkout</li>
            <li>Sandbox payments only</li>
            <li>Subscription cancellation</li>
          </ul>

          <SandboxPaymentInfo />

          <button
            type="button"
            className={styles.joinButton}
            aria-describedby="membership-notice"
            disabled={checkoutLoading}
            onClick={handleCheckout}
          >
            {checkoutLoading
              ? 'Preparing checkout...'
              : 'Join STACK / SUPPLY PLUS'}
          </button>

          <p
            id="membership-notice"
            className={styles.planNotice}
          >
            Simulated recurring billing of $9.99 USD
            per month. No real charges will be made.
          </p>

          {checkoutLoading && (
            <p
              className={styles.checkoutStatus}
              role="status"
            >
              Preparing your sandbox subscription checkout.
            </p>
          )}

          {checkoutError && (
            <p
              className={styles.checkoutError}
              role="alert"
            >
              {checkoutError}
            </p>
          )}
        </section>
        ) : (
          <CurrentMembership
            status={currentMembership.status}
            subscription={currentMembership.subscription}
            error={currentMembership.error}
            onRefresh={handleMembershipRefresh}
            canManage={canManageMembership}
            onManage={handleManageMembership}
            portalLoading={portalLoading}
            portalError={portalError}
          />
        )}
      </section>

      <section
        className={styles.howItWorks}
        aria-labelledby="membership-process"
      >
        <h2 id="membership-process">
          How it works
        </h2>

        <div className={styles.steps}>
          <article className={styles.step}>
            <h3>Subscribe</h3>

            <p>
              Complete your simulated monthly
              subscription through Stripe sandbox
              checkout.
            </p>
          </article>

          <article className={styles.step}>
            <h3>Verify</h3>

            <p>
              Our server verifies subscription
              information using Stripe webhook
              events.
            </p>
          </article>

          <article className={styles.step}>
            <h3>Manage</h3>

            <p>
              Review your subscription status and
              billing information once verified.
            </p>
          </article>
        </div>
      </section>
    </div>
  )
}

export default Membership
