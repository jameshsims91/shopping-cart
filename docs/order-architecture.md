# STACK / SUPPLY — Order Architecture

## Overview

Phase 6 introduces persistent order records to the existing React, Ruby on Rails, PostgreSQL and Stripe sandbox architecture.

The Rails backend remains the authoritative source of product pricing, quantity validation and order totals.

## Database Design

### Orders

- Internal primary key
- Unique UUID public identifier
- Order status, defaulting to pending
- Total amount in integer cents
- Currency, initially USD
- Unique, nullable Stripe Checkout session identifier
- Creation and update timestamps

### Order Items

- Internal primary key
- Required foreign key to Order
- Required foreign key to Product
- Product name snapshot
- Quantity
- Unit price in integer cents
- Subtotal in integer cents
- Creation and update timestamps

## Associations

- Order has many OrderItems.
- OrderItem belongs to Order.
- OrderItem belongs to Product.
- Product has many OrderItems.

Historical order items must be preserved. Products referenced by historical orders should not be hard-deleted; inactive products remain available for historical references.

## Checkout Workflow

1. React submits product identifiers and quantities.
2. Rails validates the cart using CheckoutCart.
3. Rails obtains authoritative prices from PostgreSQL.
4. Rails creates a pending order and its item snapshots in a database transaction.
5. Rails requests a Stripe sandbox Checkout session outside that transaction.
6. Rails associates the Stripe session with the pending order.
7. React redirects the customer to hosted Stripe Checkout.
8. Stripe returns the customer to the storefront.
9. React retrieves authorized order information from Rails.

Order and item creation must be atomic. External Stripe requests require idempotency and reconciliation handling because they cannot be rolled back by a database transaction.

## Order Lifecycle

- pending: Order created; payment not verified.
- paid: Payment verified by the backend.
- failed: Definitive checkout creation failure.
- expired: Stripe session expiration independently confirmed.

A browser redirect, cancellation, or retryable card decline is not sufficient evidence to transition an order to a terminal status.

## Security Requirements

- Never trust client-supplied prices or totals.
- Use integer cents for monetary calculations.
- Preserve historical order item snapshots.
- Enforce foreign keys, unique indexes and database constraints.
- Do not store card numbers, CVC values or Stripe secret credentials.
- Do not expose internal order IDs through public order endpoints.
- Enforce order access authorization; UUIDs alone are not authorization.
- Implement duplicate-request protection and Stripe session reconciliation.
- Never mark an order paid based solely on a browser redirect.

## Scope

Phase 6 establishes persistent orders, checkout session associations and authorized order retrieval.

Phase 7 introduces automatic payment verification, signed webhooks and verified fulfillment.

The application remains sandbox-only until all required security and deployment milestones are complete.

## Phase 6 — Implementation Summary

Implementation date: December 15, 2026

### Completed Functionality

- Persistent orders and order items using Rails and PostgreSQL.
- Public UUIDs for customer-facing order references.
- Historical product name, quantity, unit price and subtotal snapshots.
- Transactional order and order item creation.
- Server-authoritative pricing and cart validation.
- Stripe Sandbox checkout session association.
- Guest order access tokens generated using secure random values.
- SHA-256 token digest storage instead of plaintext token storage.
- Constant-time token digest comparison.
- Authorized order retrieval through a REST API.
- Explicit JSON serialization of approved order attributes.
- Browser session storage for guest order credentials.
- React order details, loading, error and retry interfaces.
- Checkout return URL integration.
- Cart preservation during checkout, cancellation and return.

### API Contract

**POST /api/checkout**

Creates a pending order and an associated Stripe Sandbox checkout session.

Approved response attributes:

- checkout_url
- order_public_id
- access_token

**GET /api/orders/:public_id**

Retrieves an order using its public UUID and a valid guest access token supplied through the Authorization bearer header.

Unauthorized requests and nonexistent orders receive a generic HTTP 404 response.

Order retrieval and checkout credential responses use Cache-Control: no-store.

### Security Controls

- Original access tokens are not persisted in the database.
- Access tokens are excluded from checkout return URLs.
- Internal database identifiers and token digests are excluded from order responses.
- Historical order totals are calculated using authoritative server-side prices.
- Stripe checkout is restricted to sandbox credentials.
- Sensitive parameter filtering is configured.
- React validates checkout and order API responses.
- Checkout navigation is prevented when guest credential storage fails.

### Verification Results

| Verification | Result |
|---|---|
| React automated tests | 527 passed |
| Rails automated tests | 226 passed |
| Combined automated tests | 753 passed |
| Rails assertions | 480 |
| End-to-end manual verification | 14/14 passed |
| Database migrations | 4/4 applied |
| ESLint | Passed |
| RuboCop | Zero offenses |
| Zeitwerk | Passed |
| JavaScript dependency audits | Zero vulnerabilities reported |
| Ruby dependency audit | Zero vulnerabilities reported |
| Brakeman | Zero security warnings |
| GitHub Pages build | Passed |
| Render build | Passed |

### Sandbox Payment Verification

A simulated Stripe payment totaling $294.97 was successfully completed.

The customer returned to the storefront and retrieved the authorized order containing two mechanical keyboards and one desk mat.

Order access survived a page refresh. Access from a separate private browser session was rejected because the required guest credentials were unavailable.

The shopping cart remained preserved.

### Known Limitations and Deferred Work

- Orders remain pending until server-side payment verification is implemented.
- Stripe webhook signature verification and event processing are scheduled for Phase 7.
- Checkout session reconciliation remains outstanding.
- Guest token expiration, revocation and recovery remain outstanding.
- Guest credentials are accessible to same-origin JavaScript and depend on browser session storage.
- Duplicate checkout request protection and abandoned order handling require further improvement.
- Production deployment and additional security hardening remain outstanding.

Successful automated tests and security scans do not constitute a comprehensive production security certification.

All payments during this phase are simulated. No real charges are intended.