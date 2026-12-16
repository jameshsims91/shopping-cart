import { act, render, screen, within, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, test, expect, vi, beforeEach, afterEach } from 'vitest'
import { MemoryRouter, useLocation } from 'react-router'
import Membership from '../src/subscriptions/Membership'
import { createSubscriptionCheckout, getSubscription } from '../src/api/subscriptionService'
import { redirectToCheckout } from '../src/api/checkoutService'
import {
  loadSubscriptionCredentials,
  saveSubscriptionCredentials,
  setCurrentSubscription,
  loadCurrentSubscriptionCredentials,
} from '../src/subscriptions/subscriptionStorage'

vi.mock('../src/api/subscriptionService', () => ({
  createSubscriptionCheckout: vi.fn(),
  getSubscription: vi.fn(),
  createSubscriptionPortal: vi.fn(),
}))

vi.mock('../src/api/checkoutService', () => ({
  redirectToCheckout: vi.fn(),
}))

const publicId = '11111111-1111-4111-8111-111111111111'
const accessToken = 'a'.repeat(64)

const checkoutResponse = {
  checkoutUrl: 'https://checkout.stripe.com/c/pay/cs_test_example',
  publicId,
  accessToken,
}

const activeSubscription = {
  public_id: publicId,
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

function prepareMembership() {
  saveSubscriptionCredentials(publicId, accessToken)
  setCurrentSubscription(publicId)
}

beforeEach(() => {
  vi.resetAllMocks()
  sessionStorage.clear()

  createSubscriptionCheckout.mockResolvedValue(
    checkoutResponse
  )
})

afterEach(() => {
  vi.restoreAllMocks()
  sessionStorage.clear()
})

function LocationDisplay() {
  const { pathname, search } = useLocation()

  return (
    <output data-testid="current-route">
      {pathname}{search}
    </output>
  )
}

function renderMembershipImmediately(path = '/membership') {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Membership />
      <LocationDisplay />
    </MemoryRouter>
  )
}

async function renderMembership(path = '/membership') {
  const view = renderMembershipImmediately(path)

  await waitFor(() => {
    expect(
      screen.queryByText('Retrieving your membership...')
    ).not.toBeInTheDocument()
  })

  return view
}

describe('Membership', () => {
  test('renders the membership brand', async () => {
    await renderMembership()

    expect(
      screen.getByText('STACK / SUPPLY PLUS')
    ).toBeInTheDocument()
  })

  test('renders the main membership heading', async () => {
    await renderMembership()

    expect(
      screen.getByRole('heading', {
        level: 1,
        name: 'Your workspace. Plus more.',
      })
    ).toBeInTheDocument()
  })

  test('renders the monthly membership plan', async () => {
    await renderMembership()

    expect(
      screen.getByRole('region', {
        name: 'Monthly membership',
      })
    ).toBeInTheDocument()
  })

  test('displays the correct monthly price', async () => {
    await renderMembership()

    expect(
      screen.getByText('$9.99')
    ).toBeInTheDocument()

    expect(
      screen.getByText('USD / month')
    ).toBeInTheDocument()
  })

  test('displays all subscription features', async () => {
    await renderMembership()

    const plan = screen.getByRole('region', {
      name: 'Monthly membership',
    })

    expect(
      within(plan).getAllByRole('listitem')
    ).toHaveLength(4)

    expect(
      within(plan).getByText('Monthly recurring billing')
    ).toBeInTheDocument()

    expect(
      within(plan).getByText('Stripe-hosted checkout')
    ).toBeInTheDocument()

    expect(
      within(plan).getByText('Sandbox payments only')
    ).toBeInTheDocument()

    expect(
      within(plan).getByText('Subscription cancellation')
    ).toBeInTheDocument()
  })

  test('explains that the membership is a demonstration', async () => {
    await renderMembership()

    expect(
      screen.getByText(/no real payments or membership benefits/i)
    ).toBeInTheDocument()
  })

  test('enables membership checkout', async () => {
    await renderMembership()

    expect(
      screen.getByRole('button', {
        name: 'Join STACK / SUPPLY PLUS',
      })
    ).toBeEnabled()
  })

  test('associates the checkout button with its recurring billing notice', async () => {
    await renderMembership()

    expect(
      screen.getByRole('button', {
        name: 'Join STACK / SUPPLY PLUS',
      })
    ).toHaveAccessibleDescription(
      'Simulated recurring billing of $9.99 USD per month. No real charges will be made.'
    )
  })

  test('renders accessible breadcrumb navigation', async () => {
    await renderMembership()

    const breadcrumb = screen.getByRole('navigation', {
      name: 'Breadcrumb',
    })

    expect(breadcrumb).toBeInTheDocument()

    expect(
      within(breadcrumb).getByText('Membership')
    ).toHaveAttribute('aria-current', 'page')
  })

  test('links the Home breadcrumb to the homepage', async () => {
    await renderMembership()

    expect(
      screen.getByRole('link', {
        name: 'Home',
      })
    ).toHaveAttribute('href', '/')
  })

  test('links Explore Collection to the Shop page', async () => {
    await renderMembership()

    expect(
      screen.getByRole('link', {
        name: 'Explore Collection',
      })
    ).toHaveAttribute('href', '/shop')
  })

  test('explains how the subscription process works', async () => {
    await renderMembership()

    const process = screen.getByRole('region', {
      name: 'How it works',
    })

    expect(
      within(process).getByRole('heading', {
        level: 3,
        name: 'Subscribe',
      })
    ).toBeInTheDocument()

    expect(
      within(process).getByRole('heading', {
        level: 3,
        name: 'Verify',
      })
    ).toBeInTheDocument()

    expect(
      within(process).getByRole('heading', {
        level: 3,
        name: 'Manage',
      })
    ).toBeInTheDocument()
  })

  test('creates a subscription checkout when Join is clicked', async () => {
    const user = userEvent.setup()

    await renderMembership()

    await user.click(
      screen.getByRole('button', {
        name: 'Join STACK / SUPPLY PLUS',
      })
    )

    expect(createSubscriptionCheckout).toHaveBeenCalledTimes(1)
    expect(createSubscriptionCheckout).toHaveBeenCalledWith()
  })

  test('saves subscription credentials before redirecting', async () => {
    const user = userEvent.setup()

    redirectToCheckout.mockImplementation(() => {
      expect(
        loadSubscriptionCredentials(publicId)
      ).toEqual({
        publicId,
        accessToken,
      })
    })

    await renderMembership()

    await user.click(
      screen.getByRole('button', {
        name: 'Join STACK / SUPPLY PLUS',
      })
    )

    expect(
      loadSubscriptionCredentials(publicId)
    ).toEqual({
      publicId,
      accessToken,
    })

    expect(redirectToCheckout).toHaveBeenCalledWith(
      checkoutResponse.checkoutUrl
    )
  })

  test('disables checkout while the request is pending', async () => {
    const user = userEvent.setup()

    let resolveCheckout

    createSubscriptionCheckout.mockReturnValue(
      new Promise((resolve) => {
        resolveCheckout = resolve
      })
    )

    await renderMembership()

    await user.click(
      screen.getByRole('button', {
        name: 'Join STACK / SUPPLY PLUS',
      })
    )

    const loadingButton = screen.getByRole('button', {
      name: 'Preparing checkout...',
    })

    expect(loadingButton).toBeDisabled()

    expect(
      screen.getByText(
        'Preparing your sandbox subscription checkout.'
      )
    ).toHaveAttribute('role', 'status')

    await user.click(loadingButton)

    expect(createSubscriptionCheckout).toHaveBeenCalledTimes(1)

    await act(async () => {
      resolveCheckout(checkoutResponse)
    })

    expect(redirectToCheckout).toHaveBeenCalledTimes(1)
  })

  test('displays an error when checkout creation fails', async () => {
    const user = userEvent.setup()

    createSubscriptionCheckout.mockRejectedValue(
      new Error('Unable to start subscription checkout.')
    )

    await renderMembership()

    await user.click(
      screen.getByRole('button', {
        name: 'Join STACK / SUPPLY PLUS',
      })
    )

    expect(
      await screen.findByRole('alert')
    ).toHaveTextContent(
      'Unable to start subscription checkout.'
    )

    expect(
      screen.getByRole('button', {
        name: 'Join STACK / SUPPLY PLUS',
      })
    ).toBeEnabled()

    expect(redirectToCheckout).not.toHaveBeenCalled()
  })

  test('allows checkout to be retried after failure', async () => {
    const user = userEvent.setup()

    createSubscriptionCheckout
      .mockRejectedValueOnce(
        new Error('Checkout temporarily unavailable.')
      )
      .mockResolvedValueOnce(checkoutResponse)

    await renderMembership()

    await user.click(
      screen.getByRole('button', {
        name: 'Join STACK / SUPPLY PLUS',
      })
    )

    expect(
      await screen.findByRole('alert')
    ).toBeInTheDocument()

    await user.click(
      screen.getByRole('button', {
        name: 'Join STACK / SUPPLY PLUS',
      })
    )

    expect(createSubscriptionCheckout).toHaveBeenCalledTimes(2)

    expect(
      screen.queryByRole('alert')
    ).not.toBeInTheDocument()

    expect(redirectToCheckout).toHaveBeenCalledTimes(1)
  })

  test('prevents redirect when subscription credentials cannot be saved', async () => {
    const user = userEvent.setup()

    vi.spyOn(
      Storage.prototype,
      'setItem'
    ).mockImplementation(() => {
      throw new Error('Storage unavailable')
    })

    await renderMembership()

    await user.click(
      screen.getByRole('button', {
        name: 'Join STACK / SUPPLY PLUS',
      })
    )

    expect(
      await screen.findByRole('alert')
    ).toHaveTextContent(
      'Unable to save subscription access.'
    )

    expect(redirectToCheckout).not.toHaveBeenCalled()

    expect(
      screen.getByRole('button', {
        name: 'Join STACK / SUPPLY PLUS',
      })
    ).toBeEnabled()
  })

  test('handles a checkout redirect failure', async () => {
    const user = userEvent.setup()

    redirectToCheckout.mockImplementation(() => {
      throw new Error('Navigation unavailable')
    })

    await renderMembership()

    await user.click(
      screen.getByRole('button', {
        name: 'Join STACK / SUPPLY PLUS',
      })
    )

    expect(
      await screen.findByRole('alert')
    ).toHaveTextContent(
      'Unable to open Stripe Checkout. Please try again.'
    )

    expect(
      screen.getByRole('button', {
        name: 'Join STACK / SUPPLY PLUS',
      })
    ).toBeEnabled()
  })

  test('displays the subscription checkout cancellation notice', async () => {
    await renderMembership(
      `/membership?checkout=cancelled&subscription_id=${publicId}`
    )

    expect(
      screen.getByText('Subscription checkout cancelled.')
    ).toBeInTheDocument()

    expect(
      screen.getByRole('button', {
        name: 'Join STACK / SUPPLY PLUS',
      })
    ).toBeEnabled()
  })

  test('dismisses cancellation and removes its URL parameters', async () => {
    const user = userEvent.setup()

    await renderMembership(
      `/membership?checkout=cancelled&subscription_id=${publicId}`
    )

    await user.click(
      screen.getByRole('button', {
        name: 'Dismiss',
      })
    )

    expect(
      screen.queryByText('Subscription checkout cancelled.')
    ).not.toBeInTheDocument()

    expect(
      screen.getByTestId('current-route').textContent
    ).toBe('/membership')
  })

  test('preserves cancellation recovery when checkout is restarted', async () => {
    const user = userEvent.setup()

    await renderMembership(
      `/membership?checkout=cancelled&subscription_id=${publicId}`
    )

    await user.click(
      screen.getByRole('button', {
        name: 'Join STACK / SUPPLY PLUS',
      })
    )

    expect(
      screen.queryByText('Subscription checkout cancelled.')
    ).not.toBeInTheDocument()

    expect(createSubscriptionCheckout).toHaveBeenCalledTimes(1)

    expect(redirectToCheckout).toHaveBeenCalledTimes(1)
  })

  test('prevents a new checkout when an active membership exists', async () => {
    prepareMembership()

    getSubscription.mockResolvedValue(activeSubscription)

    await renderMembership()

    expect(
      screen.getByRole('heading', {
        name: 'Your membership',
      })
    ).toBeInTheDocument()

    expect(
      screen.getByText('Active', { exact: true })
    ).toBeInTheDocument()

    expect(
      screen.queryByRole('button', {
        name: 'Join STACK / SUPPLY PLUS',
      })
    ).not.toBeInTheDocument()

    expect(getSubscription).toHaveBeenCalledWith(
      publicId,
      accessToken,
    )

    expect(createSubscriptionCheckout).not.toHaveBeenCalled()

    expect(redirectToCheckout).not.toHaveBeenCalled()

    expect(
      loadCurrentSubscriptionCredentials()
    ).toEqual({
      publicId,
      accessToken,
    })
  })

  test('does not redirect after leaving the membership page during checkout preparation', async () => {
    const user = userEvent.setup()

    let resolveCheckout

    createSubscriptionCheckout.mockReturnValue(
      new Promise((resolve) => {
        resolveCheckout = resolve
      })
    )

    const { unmount } = await renderMembership()

    await user.click(
      screen.getByRole('button', {
        name: 'Join STACK / SUPPLY PLUS',
      })
    )

    expect(createSubscriptionCheckout).toHaveBeenCalledTimes(1)

    unmount()

    await act(async () => {
      resolveCheckout(checkoutResponse)
    })

    expect(redirectToCheckout).not.toHaveBeenCalled()

    expect(
      loadSubscriptionCredentials(publicId)
    ).toBeNull()
  })

  test('does not display checkout while membership is loading', async () => {
    prepareMembership()

    getSubscription.mockImplementation(
      () => new Promise(() => {})
    )

    renderMembershipImmediately()

    await waitFor(() => {
      expect(getSubscription).toHaveBeenCalledTimes(1)
    })

    expect(
      screen.getByText('Retrieving your membership...')
    ).toBeInTheDocument()

    expect(
      screen.queryByRole('button', {
        name: 'Join STACK / SUPPLY PLUS',
      })
    ).not.toBeInTheDocument()
  })

  test('prevents checkout while a membership is pending', async () => {
    prepareMembership()

    getSubscription.mockResolvedValue({
      ...activeSubscription,
      checkout_status: 'pending',
      stripe_status: null,
      current_period_start: null,
      current_period_end: null,
    })

    await renderMembership()

    expect(
      screen.getByText('Verification pending')
    ).toBeInTheDocument()

    expect(
      screen.queryByRole('button', {
        name: 'Join STACK / SUPPLY PLUS',
      })
    ).not.toBeInTheDocument()
  })

  test('supports retrying a failed membership retrieval', async () => {
    const user = userEvent.setup()

    prepareMembership()

    getSubscription
      .mockRejectedValueOnce(
        new Error('Unable to retrieve your membership.')
      )
      .mockResolvedValueOnce(activeSubscription)

    await renderMembership()

    expect(
      screen.getByRole('alert')
    ).toHaveTextContent(
      'Unable to retrieve your membership.'
    )

    expect(
      screen.queryByRole('button', {
        name: 'Join STACK / SUPPLY PLUS',
      })
    ).not.toBeInTheDocument()

    await user.click(
      screen.getByRole('button', { name: 'Try again' })
    )

    expect(
      await screen.findByText('Active', { exact: true })
    ).toBeInTheDocument()

    expect(getSubscription).toHaveBeenCalledTimes(2)
  })

  test('prevents checkout when stored membership access is unavailable', async () => {
    prepareMembership()

    sessionStorage.removeItem(
      `stack-supply-subscription-v1:${publicId}`
    )

    await renderMembership()

    expect(
      screen.getByRole('alert')
    ).toHaveTextContent(
      'Membership access is unavailable'
    )

    expect(
      screen.queryByRole('button', {
        name: 'Join STACK / SUPPLY PLUS',
      })
    ).not.toBeInTheDocument()

    expect(getSubscription).not.toHaveBeenCalled()
    expect(createSubscriptionCheckout).not.toHaveBeenCalled()
  })

  test('refreshes membership information and displays scheduled cancellation', async () => {
    const user = userEvent.setup()

    prepareMembership()

    getSubscription
      .mockResolvedValueOnce(activeSubscription)
      .mockResolvedValueOnce({
        ...activeSubscription,
        cancel_at_period_end: true,
      })

    await renderMembership()

    await user.click(
      screen.getByRole('button', {
        name: 'Refresh membership status',
      })
    )

    expect(
      await screen.findByText('Cancellation scheduled.')
    ).toBeInTheDocument()

    expect(
      screen.getByText('Active', { exact: true })
    ).toBeInTheDocument()

    expect(getSubscription).toHaveBeenCalledTimes(2)
  })

  test('preserves a canceled membership instead of starting checkout automatically', async () => {
    prepareMembership()

    getSubscription.mockResolvedValue({
      ...activeSubscription,
      stripe_status: 'canceled',
    })

    await renderMembership()

    expect(
      screen.getByText('Canceled', { exact: true })
    ).toBeInTheDocument()

    expect(
      screen.queryByRole('button', {
        name: 'Join STACK / SUPPLY PLUS',
      })
    ).not.toBeInTheDocument()

    expect(
      loadCurrentSubscriptionCredentials()
    ).toEqual({
      publicId,
      accessToken,
    })

    expect(createSubscriptionCheckout).not.toHaveBeenCalled()
  })
})
