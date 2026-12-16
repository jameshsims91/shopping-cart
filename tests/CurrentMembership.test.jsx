import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, test, vi } from 'vitest'

import CurrentMembership from
  '../src/subscriptions/CurrentMembership'

const ACTIVE_SUBSCRIPTION = {
  public_id: '123e4567-e89b-12d3-a456-426614174000',
  checkout_status: 'completed',
  stripe_status: 'active',
  amount_cents: 999,
  currency: 'usd',
  billing_interval: 'month',
  interval_count: 1,
  current_period_start: '2026-12-16T01:00:00Z',
  current_period_end: '2027-01-16T01:00:00Z',
  cancel_at_period_end: false,
}

function renderMembership(overrides = {}) {
  return render(
    <CurrentMembership
      status="success"
      subscription={ACTIVE_SUBSCRIPTION}
      error=""
      onRefresh={vi.fn()}
      {...overrides}
    />
  )
}

describe('CurrentMembership', () => {
  test('renders nothing when no membership exists', () => {
    const { container } = renderMembership({
      status: 'none',
      subscription: null,
    })

    expect(container).toBeEmptyDOMElement()
  })

  test('displays an accessible loading state', () => {
    renderMembership({
      status: 'loading',
      subscription: null,
    })

    expect(screen.getByRole('status')).toHaveTextContent(
      'Retrieving your membership...'
    )
  })

  test('displays an error and supports retrying', async () => {
    const user = userEvent.setup()
    const onRefresh = vi.fn()

    renderMembership({
      status: 'error',
      subscription: null,
      error: 'Membership access is unavailable.',
      onRefresh,
    })

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Membership access is unavailable.'
    )

    await user.click(
      screen.getByRole('button', { name: 'Try again' })
    )

    expect(onRefresh).toHaveBeenCalledTimes(1)
  })

  test('displays the active membership status', () => {
    renderMembership()

    expect(
      screen.getByRole('heading', {
        name: 'Your membership',
      })
    ).toBeInTheDocument()

    expect(
      screen.getByText('Active', { exact: true })
    ).toBeInTheDocument()
  })

  test('displays the authoritative membership price', () => {
    renderMembership()

    expect(
      screen.getByText('$9.99')
    ).toBeInTheDocument()

    expect(
      screen.getByText('USD / month')
    ).toBeInTheDocument()
  })

  test('displays UTC billing period dates', () => {
    renderMembership()

    expect(
      screen.getByText('Dec 16, 2026')
    ).toBeInTheDocument()

    expect(
      screen.getByText('Jan 16, 2027')
    ).toBeInTheDocument()
  })

  test('displays automatic renewal when enabled', () => {
    renderMembership()

    expect(
      screen.getByText('Automatic renewal')
    ).toBeInTheDocument()

    expect(
      screen.getByText('Enabled')
    ).toBeInTheDocument()
  })

  test('displays scheduled cancellation without changing active status', () => {
    renderMembership({
      subscription: {
        ...ACTIVE_SUBSCRIPTION,
        cancel_at_period_end: true,
      },
    })

    expect(
      screen.getByText('Active', { exact: true })
    ).toBeInTheDocument()

    expect(
      screen.getByText('Disabled')
    ).toBeInTheDocument()

    expect(
      screen.getByText('Cancellation scheduled.')
    ).toBeInTheDocument()

    expect(
      screen.getByText(
        'Scheduled end date: Jan 16, 2027'
      )
    ).toBeInTheDocument()
  })

  test('displays the pending verification state', () => {
    renderMembership({
      subscription: {
        ...ACTIVE_SUBSCRIPTION,
        checkout_status: 'pending',
        stripe_status: null,
        current_period_start: null,
        current_period_end: null,
      },
    })

    expect(
      screen.getByText('Verification pending')
    ).toBeInTheDocument()

    expect(
      screen.queryByText('Active', { exact: true })
    ).not.toBeInTheDocument()
  })

  test.each([
    ['trialing', 'Trialing'],
    ['past_due', 'Past due'],
    ['unpaid', 'Unpaid'],
    ['canceled', 'Canceled'],
    ['paused', 'Paused'],
    ['incomplete', 'Incomplete'],
    ['incomplete_expired', 'Expired'],
  ])('displays the Stripe status %s', (stripeStatus, label) => {
    renderMembership({
      subscription: {
        ...ACTIVE_SUBSCRIPTION,
        stripe_status: stripeStatus,
      },
    })

    expect(
      screen.getByText(label, { exact: true })
    ).toBeInTheDocument()
  })

  test.each([
    ['failed', 'Checkout failed'],
    ['expired', 'Checkout expired'],
  ])('displays checkout status %s', (checkoutStatus, label) => {
    renderMembership({
      subscription: {
        ...ACTIVE_SUBSCRIPTION,
        checkout_status: checkoutStatus,
        stripe_status: null,
      },
    })

    expect(
      screen.getByText(label)
    ).toBeInTheDocument()

    expect(
      screen.queryByText('Active', { exact: true })
    ).not.toBeInTheDocument()
  })

  test('supports refreshing membership information', async () => {
    const user = userEvent.setup()
    const onRefresh = vi.fn()

    renderMembership({ onRefresh })

    await user.click(
      screen.getByRole('button', {
        name: 'Refresh membership status',
      })
    )

    expect(onRefresh).toHaveBeenCalledTimes(1)
  })

  test('handles unavailable billing dates', () => {
    renderMembership({
      subscription: {
        ...ACTIVE_SUBSCRIPTION,
        current_period_start: null,
        current_period_end: null,
      },
    })

    expect(
      screen.getAllByText('Not available')
    ).toHaveLength(2)
  })
})
