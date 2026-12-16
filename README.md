
# STACK / SUPPLY

A full-stack e-commerce application featuring a developer-focused
product catalog, secure shopping cart checkout, persistent orders,
and recurring membership billing.

Built as a portfolio project to demonstrate full-stack development,
payment integration, relational database design, automated testing,
and cloud deployment.

## Live Demo

- [Visit STACK / SUPPLY](https://shopping-cart-ddc7.onrender.com)
- [API Health](https://shopping-cart-api-aszh.onrender.com/api/health)
- [Product Catalog API](https://shopping-cart-api-aszh.onrender.com/api/products)

This application uses Stripe Sandbox. All payments are simulated.
Do not enter real payment card information.


## Try the Demo

STACK / SUPPLY uses Stripe Sandbox to demonstrate e-commerce
payments and recurring memberships without charging real money.

### Test Payment Cards

| Scenario | Test Card Number |
| --- | --- |
| Successful payment | 4242 4242 4242 4242 |
| Generic declined payment | 4000 0000 0000 0002 |

Use the following example checkout information:

- Expiration date: 12/34 or any valid future date
- CVC: 123
- ZIP code: 10001
- Name: Demo Customer
- Email: demo@example.com

### Suggested Demo Scenarios

1. Browse products and add items to your shopping cart.
2. Complete checkout using the successful test card.
3. Review your verified order confirmation.
4. Attempt another purchase using the declined test card.
5. Observe the payment error handling and retry checkout.
6. Explore the monthly membership subscription.
7. Manage your membership through the Stripe billing portal.
8. Schedule cancellation at the end of the billing period.

Use only Stripe test cards and fictional customer information.
No real payments are collected and no products are shipped.

[Official Stripe testing documentation](https://docs.stripe.com/testing)


## Features

### Storefront

- Responsive React user interface
- Product browsing, searching, filtering, and sorting
- Featured products and product detail pages
- Persistent shopping cart
- Loading, error, and empty-state interfaces

### Payments and Orders

- Stripe-hosted Checkout
- Server-authoritative pricing and cart validation
- Persistent orders and order items
- Historical product and pricing snapshots
- Secure guest order retrieval
- Verified payment reconciliation
- Checkout cancellation and expiration handling
- Signed webhook processing and event deduplication

### Memberships

- $9.99 monthly sandbox membership
- Stripe subscription checkout
- Stripe-hosted customer billing portal
- Invoice history and payment method management
- Automatic subscription renewal
- End-of-period cancellation
- Webhook-driven subscription status synchronization

## Technology Stack

| Category | Technologies |
| --- | --- |
| Frontend | React 19, JavaScript, React Router, CSS |
| Build Tool | Vite 8 |
| Backend | Ruby 4.0.10, Rails 8.1 |
| Database | PostgreSQL 18 |
| Payments | Stripe Checkout, Billing, Webhooks |
| Frontend Testing | Vitest, React Testing Library |
| Backend Testing | Minitest |
| Code Quality | ESLint, RuboCop, Zeitwerk |
| Security Analysis | Brakeman, Bundler Audit, npm audit |
| CI | GitHub Actions |
| Deployment | Render |

## Architecture

```mermaid
flowchart TD
    Customer[Customer Browser]
    Frontend[React Storefront]
    API[Rails REST API]
    DB[(PostgreSQL)]
    Stripe[Stripe Sandbox]

    Customer --> Frontend
    Frontend -->|JSON over HTTPS| API
    API --> DB
    API -->|Checkout and Billing API| Stripe
    Customer -->|Hosted Checkout and Portal| Stripe
    Stripe -->|Signed Webhook Events| API
```

The React frontend and Rails API are deployed as separate
Render services. PostgreSQL provides persistent storage for
products, orders, subscriptions, and processed webhook events.

The Rails backend is the authoritative source for pricing,
payment verification, and subscription state.

## API Endpoints

| Method | Endpoint | Purpose |
| --- | --- | --- |
| GET | /api/health | API health |
| GET | /api/products | Product catalog |
| GET | /api/products/featured | Featured products |
| GET | /api/products/:slug | Product details |
| POST | /api/checkout | Create checkout session |
| GET | /api/orders/:public_id | Authorized order retrieval |
| POST | /api/subscriptions/checkout | Membership checkout |
| GET | /api/subscriptions/:public_id | Membership details |
| POST | /api/subscriptions/:public_id/portal | Billing portal |
| POST | /api/webhooks/stripe | Stripe webhook processing |

## Security Controls

- Server-side price and quantity validation
- Integer-based monetary calculations
- Database constraints and unique indexes
- Secure random guest access tokens
- SHA-256 access token digest storage
- Constant-time token digest comparison
- Bearer token authorization
- Stripe webhook signature verification
- Duplicate webhook event protection
- Rejection of live-mode Stripe events
- Restricted cross-origin access
- Environment-based secret management
- Dedicated application database credentials

Payment card information is handled by Stripe-hosted Checkout
rather than the application.

## Automated Testing

Release verification performed on December 16, 2026.

| Verification | Result |
| --- | --- |
| Frontend automated tests | 810 passed |
| Frontend test files | 46 passed |
| Backend automated tests | 496 passed |
| Backend assertions | 1,344 |
| Combined automated tests | 1,306 passed |
| ESLint | Passed |
| RuboCop | Zero offenses |
| Zeitwerk | Passed |
| Production frontend build | Passed |
| npm dependency audit | Zero reported vulnerabilities |
| Brakeman | Zero security warnings |
| Bundler Audit | Zero reported vulnerabilities |
| Sandbox payment information manual checks | 8/8 passed |

End-to-end sandbox verification includes successful payments,
declined payments, checkout expiration, unauthorized record
access, webhook replay, subscription renewal, billing portal
management, and automatic membership expiration.

## Local Development

### Prerequisites

- Node.js 24
- Ruby 4.0.10
- Bundler
- PostgreSQL
- Stripe Sandbox account for payment functionality

### Clone the Repository

```bash
git clone https://github.com/jameshsims91/shopping-cart.git
cd shopping-cart
```

### Frontend Setup

```bash
npm ci
cp .env.example .env
npm run dev
```

The frontend environment variable is:

```dotenv
VITE_API_BASE_URL=http://localhost:3000/api
```

### Backend Setup

In a separate terminal:

```bash
cd backend
bundle install
cp .env.example .env
```

Configure PostgreSQL for local development and create the
required databases:

```bash
bin/rails db:prepare
bin/rails db:seed
bin/rails server
```

Run database preparation and seeding only against your intended
local development database.

Configure the following backend environment variables for full
Stripe Sandbox functionality:

```dotenv
FRONTEND_URL=http://localhost:5173,http://127.0.0.1:5173
CHECKOUT_FRONTEND_URL=http://localhost:5173
STRIPE_SECRET_KEY=
STRIPE_WEBHOOK_SECRET=
STRIPE_SUBSCRIPTION_PRICE_ID=
STRIPE_BILLING_PORTAL_CONFIGURATION_ID=
```

Use your own sandbox credentials and Stripe webhook forwarding
configuration. Never commit actual secrets or database passwords.

## Running Tests

### Frontend

```bash
npm run lint
npm test -- --run
npm run build
npm audit
```

### Backend

```bash
cd backend
bin/rails test
bundle exec rubocop
bin/rails zeitwerk:check
bin/brakeman --no-pager --exit-on-warn --exit-on-error
bin/bundler-audit check --update
```

GitHub Actions runs frontend and backend quality checks on
feature branch pushes and pull requests targeting main.

## Deployment

The application is hosted on Render:

- React frontend: Static Site
- Rails backend: Web Service
- PostgreSQL: Managed database

The frontend uses root-based routing with an SPA rewrite rule.
The backend uses a single production database configuration,
a bounded in-memory cache, and a lightweight Puma configuration.

## Project Scope and Limitations

STACK / SUPPLY is an educational portfolio demonstration,
not an operational retail business.

- Payments and subscriptions operate in Stripe Sandbox.
- No physical products are shipped.
- Guest record access depends on browser session credentials.
- Automated tests and security scans do not constitute a
  comprehensive security certification.

## Author

James Sims

Full-Stack Developer

[GitHub Profile](https://github.com/jameshsims91)
