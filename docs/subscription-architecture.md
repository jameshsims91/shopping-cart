# STACK / SUPPLY Subscription Architecture

## Objective

Extend STACK / SUPPLY with a separate Stripe sandbox
subscription workflow while preserving existing one-time
product checkout functionality.

## Membership Plan

- Name: STACK / SUPPLY PLUS
- Monthly price: 999 cents
- Currency: USD
- Billing interval: monthly
- Environment: sandbox only

## Architecture Principles

- Keep subscriptions separate from one-time orders.
- Rails controls the permitted Stripe Price.
- Never trust client-supplied billing amounts or Price IDs.
- Stripe handles payment information.
- PostgreSQL persists subscription lifecycle information.
- Verified webhooks reconcile subscription state.
- Browser redirects do not prove payment.
- Membership management requires authorization.
- Subscription checkout must not modify the shopping cart.

## Proposed Subscription Data

- Public UUID
- Local lifecycle status
- Stripe subscription status
- Stripe customer identifier
- Stripe subscription identifier
- Stripe Checkout Session identifier
- Stripe Price identifier
- Recurring amount in cents
- Currency
- Billing interval
- Current billing period timestamps
- Cancel-at-period-end indicator
- Access token digest
- Created and updated timestamps

## Authorization

Initially support demonstration guest memberships using
high-entropy access tokens with server-side digests.

Subscription retrieval and management must require
authorization.

Guest access does not provide permanent account recovery
or cross-device identity.

## Webhook Processing

Extend the existing verified webhook infrastructure to
handle subscription and recurring invoice events.

Planned events:

- checkout.session.completed
- checkout.session.expired
- customer.subscription.created
- customer.subscription.updated
- customer.subscription.deleted
- invoice.paid
- invoice.payment_failed

Route subscription events separately from one-time order
events.

Protect against duplicate delivery, out-of-order events,
and partial database updates.

Reconcile authoritative subscription state with Stripe
when required.

## Subscription Management

- Display verified membership status.
- Display recurring billing details.
- Support authorized sandbox cancellation.
- Test successful renewals and failed recurring payments.
- Preserve access according to the verified membership
  policy and billing period.

## Scope

- No live Stripe payments.
- No real card information.
- No production deployment.
- No changes to existing one-time order pricing.
- No automatic merge into main.

## Verification

Preserve the Phase 7 baseline of 872 automated tests.

Add subscription-specific backend, frontend, security,
and end-to-end sandbox tests.

## Subscription Webhook Implementation

The application uses a shared, signed Stripe webhook endpoint:

- POST /api/webhooks/stripe

One-time payment events are processed by
StripePaymentReconciliation.

Subscription checkout, lifecycle and invoice events are
processed by StripeSubscriptionReconciliation.

### Supported Events

- checkout.session.completed
- checkout.session.expired
- customer.subscription.created
- customer.subscription.updated
- customer.subscription.deleted
- invoice.paid
- invoice.payment_failed

### Reconciliation Guarantees

- Sandbox-only Stripe processing.
- Webhook signature verification.
- Server-authoritative subscription pricing.
- Subscription and customer identity validation.
- Transactional database updates.
- Row-level locking.
- Persistent webhook event tracking.
- Duplicate event protection.
- Current Stripe subscription state retrieval.
- Out-of-order event handling.
- Separate checkout and subscription statuses.

### Sandbox Verification

- Successful subscription checkout: 16/16 checks passed.
- Subscription cancellation: 14/14 checks passed.
- Expired checkout: 12/12 checks passed.
- Total: 42/42 manual checks passed.

Scheduled cancellation and immediate cancellation were
verified using Stripe sandbox events.

Actual future recurring renewals, failed renewal payments
and natural billing-period expiration require additional
end-to-end verification.

The application remains a sandbox demonstration.
No real payments or membership benefits are provided.

## Customer Portal Architecture

STACK / SUPPLY PLUS uses a dedicated Stripe sandbox
Customer Portal configuration.

### Enabled Features

- Invoice history
- Payment method updates
- Subscription cancellation at the end of the billing period

### Disabled Features

- Subscription plan switching
- Subscription quantity changes
- Customer information updates
- Public portal login
- Live payments

### Authorization

Customer Portal sessions will be created by Rails after
authorizing access to the local subscription record.

Rails will derive the Stripe customer identifier from
the authorized subscription rather than accepting a
customer identifier from the frontend.

The Stripe subscription and customer relationship must
be verified before portal access is granted.

Customer Portal access is customer-scoped rather than
limited to an individual subscription.

### Synchronization

Stripe webhook events remain the source of subscription
lifecycle updates.

Returning from the Customer Portal does not independently
confirm a subscription status change.

### Environment Configuration

STRIPE_BILLING_PORTAL_CONFIGURATION_ID identifies the
dedicated sandbox portal configuration.


## Completed Subscription Implementation

STACK / SUPPLY PLUS provides a simulated monthly membership
powered by a React frontend, Rails API, PostgreSQL, and Stripe
sandbox.

The membership costs $9.99 USD per month. All payments and
billing operations are restricted to the Stripe sandbox.

### Backend Architecture

The Rails backend is responsible for:

- Validating the configured Stripe recurring Price.
- Creating persistent subscription records.
- Generating cryptographically secure subscription access tokens.
- Storing only access token digests in PostgreSQL.
- Creating Stripe-hosted subscription Checkout sessions.
- Authorizing subscription retrieval requests.
- Creating authorized Stripe Customer Portal sessions.
- Verifying signed Stripe webhook events.
- Reconciling authoritative Stripe subscription information.
- Preventing duplicate webhook processing.

### Subscription API

| Method | Endpoint | Responsibility |
| --- | --- | --- |
| POST | /api/subscriptions/checkout | Create subscription checkout |
| GET | /api/subscriptions/:public_id | Retrieve an authorized subscription |
| POST | /api/subscriptions/:public_id/portal | Create an authorized Customer Portal session |
| POST | /api/webhooks/stripe | Process verified Stripe events |

Subscription retrieval and Customer Portal requests require
a valid bearer access token.

Public subscription identifiers alone do not grant access.

### Backend Services

| Service | Responsibility |
| --- | --- |
| SubscriptionPlan | Verify the configured recurring Stripe Price |
| SubscriptionAccessToken | Generate and digest subscription access tokens |
| SubscriptionCheckoutSession | Construct hosted Checkout sessions |
| SubscriptionCheckout | Coordinate subscription persistence and Checkout |
| SubscriptionPortalSession | Verify eligibility and create secure portal sessions |
| StripeSubscriptionReconciliation | Synchronize verified subscription information |

### Frontend Architecture

The React frontend provides:

- Membership landing page.
- Subscription Checkout integration.
- Subscription return and verification interface.
- Authorized subscription retrieval.
- Current membership status and billing information.
- Loading, error, and recovery states.
- Secure Customer Portal redirection.
- Membership refresh after portal navigation.
- Scheduled cancellation and canceled membership states.

Subscription credentials are retained in browser session
storage. Access tokens are not included in Stripe return URLs.

Membership information is retrieved from Rails rather than
trusted from browser URL parameters.

### Subscription Lifecycle

The supported and verified lifecycle includes:

1. Initial subscription Checkout.
2. Successful initial payment.
3. Successful automatic monthly renewal.
4. Failed recurring payment.
5. Past-due subscription synchronization.
6. Successful payment recovery.
7. Scheduled end-of-period cancellation.
8. Cancellation reversal.
9. Effective subscription cancellation.

Stripe remains the authoritative source for subscription
billing information.

Rails reconciles the verified remote subscription and persists
its current status and billing information in PostgreSQL.

React retrieves and displays the authorized local record.

### Cancellation Normalization

Stripe can represent scheduled cancellation using either:

- A true cancel_at_period_end flag.
- A cancel_at timestamp equal to the current subscription
  item's billing period end.

The reconciliation service recognizes both representations
for the supported monthly subscription plan.

A scheduled cancellation preserves active membership until
the billing period ends.

Effective cancellation changes the subscription status
to canceled while preserving the original local subscription
record and historical Checkout status.

### Supported Stripe Webhook Events

- checkout.session.completed
- checkout.session.expired
- customer.subscription.created
- customer.subscription.updated
- customer.subscription.deleted
- invoice.paid
- invoice.payment_failed

Webhook events are verified using Stripe signatures before
processing.

Successfully processed events are recorded using unique
Stripe event identifiers to prevent duplicate reconciliation.

### Security Boundaries

- Stripe live-mode operations are rejected.
- Secret keys remain on the Rails backend.
- Client-provided prices are not trusted.
- Subscription access requires valid bearer authorization.
- Access tokens are stored as digests in PostgreSQL.
- Authorized subscription responses prevent caching.
- Stripe redirect URLs are validated.
- Webhook signatures are verified.
- Subscription identity, customer identity, and recurring
  pricing information are verified during reconciliation.

### Current Scope and Limitations

This project is a demonstration storefront.

It does not collect real payments or provide actual membership
benefits.

The membership implementation supports a single monthly plan.

Subscription access is browser-session based rather than
associated with a persistent authenticated user account.

Custom cancellation dates, plan switching, account-based
membership recovery, and re-enrollment after effective
cancellation are outside the current implementation scope.
