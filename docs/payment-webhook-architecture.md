# STACK / SUPPLY — Payment Webhook Architecture

## Objective

Phase 7 introduces server-side payment verification using signed Stripe Sandbox webhook events.

The Rails backend is responsible for verifying payment evidence and updating persistent order records.

## Webhook Endpoint

POST /api/webhooks/stripe

The endpoint must validate the Stripe-Signature header using the original request body and the configured webhook signing secret before processing events.

Guest order access tokens are not used to authenticate Stripe webhook requests.

## Supported Events

- checkout.session.completed
- checkout.session.expired

Unsupported authenticated events must not modify order records.

## Event Persistence

Create a StripeWebhookEvent model to record processed Stripe event identifiers, event types, processing outcomes and timestamps.

Enforce event identifier uniqueness at the database level.

Avoid persisting unnecessary webhook payloads, customer information or payment credentials.

Event recording and corresponding order updates must be atomic where applicable.

## Payment Verification

Before marking an order paid:

- Validate the webhook signature.
- Reject live-mode payment events.
- Match the Stripe Checkout session to the saved order.
- Verify the public order reference.
- Verify the session mode and completion status.
- Verify the payment status.
- Verify the authoritative amount in integer cents.
- Verify the currency.
- Protect against duplicate and concurrent processing.

Missing or temporarily unavailable order associations must not silently discard otherwise valid payment events.

## Order Lifecycle

- pending: Payment has not been verified.
- paid: Payment has been verified by Rails.
- expired: Checkout expiration has been verified.
- failed: Definitive checkout creation failure.

A paid order must not be downgraded by duplicate, delayed or out-of-order events.

Browser redirects, cancellation and retryable card declines do not independently establish payment status.

## Frontend Integration

React retrieves order status through the existing authorized Order API.

The checkout return page displays pending, verified payment or appropriate error states.

Payment verification must not depend on the customer returning to the storefront.

Cart handling must preserve unrelated cart changes and avoid clearing the cart before payment verification.

## Security Requirements

- Keep Stripe credentials and webhook signing secrets in private environment configuration.
- Verify webhook signatures against the unmodified request body.
- Never trust browser-supplied payment status.
- Do not log signing secrets, guest tokens or full sensitive webhook payloads.
- Use database transactions and concurrency protection.
- Return successful HTTP responses only when event handling is safely completed or deliberately ignored.
- Permit retryable processing failures to be retried.

## Local Development

Use Stripe CLI to forward sandbox webhook events to the local Rails server.

Use synthetic events for endpoint testing and actual application-generated sandbox Checkout Sessions for end-to-end order reconciliation testing.

No real payments or fulfillment are permitted during this phase.

## Phase 7 Implementation and Verification

Completed: December 15, 2026

### Backend Implementation

- Stripe webhook endpoint at POST /api/webhooks/stripe.
- Signature verification using the original request payload.
- Sandbox-only event processing.
- Persistent webhook event records with unique event identifiers.
- Transactional order reconciliation and duplicate event protection.
- Verification of order references, Stripe session identifiers,
  payment amounts, currencies, and payment statuses.
- Protection against downgrading previously paid orders.
- Secure handling of invalid requests and processing failures.

### Frontend Implementation

- Authorized order status retrieval from the Rails API.
- Bounded polling while payment verification is pending.
- Manual payment status refresh.
- Distinct pending, paid, failed, and expired payment states.
- Persistent cart line identities.
- Checkout-specific cart snapshots.
- Removal of matching purchased cart items only after
  server-verified payment.
- Preservation of new, modified, or re-added cart items.
- Safe behavior when checkout snapshots are unavailable.

### Final Verification Results

| Verification | Result |
|---|---|
| Frontend test files | 37 passed |
| Frontend automated tests | 595 passed |
| Backend automated tests | 277 passed |
| Backend assertions | 641 passed |
| Combined automated tests | 872 passed |
| End-to-end sandbox verification | 22/22 passed |
| Final frontend integration | 16/16 passed |
| ESLint | Passed |
| RuboCop | Passed |
| Brakeman | Zero security warnings |
| npm audits | Zero reported vulnerabilities |
| Bundler Audit | Zero reported vulnerabilities |
| Zeitwerk | Passed |
| Database migrations | 5/5 applied |
| Default frontend build | Passed |
| Root-path frontend build | Passed |
| Secret protection checks | Passed |

### Current Scope and Limitations

- Stripe operates exclusively in sandbox mode.
- No real payments are processed.
- Checkout supports card payments.
- Supported reconciliation events are checkout session
  completion and expiration.
- Duplicate delivery protection is covered by automated tests.
- Concurrent webhook processing has not been independently
  load-tested.
- Cart reconciliation is conservative and does not implement
  complete real-time cross-tab synchronization.
- Production webhook configuration, live payments, refunds,
  and fulfillment remain outside this phase.

### Release Status

Local implementation and regression verification are complete.

Git commit, remote CI verification, and project documentation
finalization are pending.

No merge into main or production deployment is included
in Phase 7.