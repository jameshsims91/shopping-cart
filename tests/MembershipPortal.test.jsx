import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react'

import userEvent from '@testing-library/user-event'

import {
  afterEach,
  beforeEach,
  describe,
  expect,
  test,
  vi,
} from 'vitest'

import { MemoryRouter, useLocation } from 'react-router'

import Membership from '../src/subscriptions/Membership'

import {
  createSubscriptionCheckout,
  createSubscriptionPortal,
  getSubscription,
} from '../src/api/subscriptionService'

import {
  redirectToCheckout,
} from '../src/api/checkoutService'

import {
  saveSubscriptionCredentials,
  setCurrentSubscription,
  loadCurrentSubscriptionCredentials,
  SUBSCRIPTION_STORAGE_PREFIX,
} from '../src/subscriptions/subscriptionStorage'

vi.mock('../src/api/subscriptionService', () => ({
  createSubscriptionCheckout: vi.fn(),
  createSubscriptionPortal: vi.fn(),
  getSubscription: vi.fn(),
}))

vi.mock('../src/api/checkoutService', () => ({
  redirectToCheckout: vi.fn(),
}))

const PUBLIC_ID =
  '123e4567-e89b-12d3-a456-426614174000'

const ACCESS_TOKEN = 'a'.repeat(64)

const PORTAL_URL =
  'https://billing.stripe.com/p/session/test_example'

const ACTIVE_SUBSCRIPTION = {
  public_id: PUBLIC_ID,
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

function LocationDisplay() {
  const { pathname, search } = useLocation()

  return (
    <output data-testid="current-route">
      {pathname}{search}
    </output>
  )
}

function renderMembership(path = '/membership') {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Membership />
      <LocationDisplay />
    </MemoryRouter>
  )
}

function dispatchPageShow(persisted) {
  const event = new Event('pageshow')

  Object.defineProperty(event, 'persisted', {
    value: persisted,
  })

  fireEvent(window, event)
}

async function findManageButton() {
  return screen.findByRole('button', {
    name: 'Manage Membership',
  })
}

describe('Membership Customer Portal', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    sessionStorage.clear()

    saveSubscriptionCredentials(
      PUBLIC_ID,
      ACCESS_TOKEN,
    )

    setCurrentSubscription(PUBLIC_ID)

    getSubscription.mockResolvedValue(
      ACTIVE_SUBSCRIPTION
    )

    createSubscriptionPortal.mockResolvedValue(
      PORTAL_URL
    )
  })

  afterEach(() => {
    vi.restoreAllMocks()
    sessionStorage.clear()
  })

  test('opens an authorized portal for an active membership', async () => {
    const user = userEvent.setup()

    renderMembership()

    await user.click(await findManageButton())

    expect(
      createSubscriptionPortal
    ).toHaveBeenCalledExactlyOnceWith(
      PUBLIC_ID,
      ACCESS_TOKEN,
    )

    expect(redirectToCheckout).toHaveBeenCalledWith(
      PORTAL_URL
    )

    expect(
      createSubscriptionCheckout
    ).not.toHaveBeenCalled()

    expect(
      loadCurrentSubscriptionCredentials()
    ).toEqual({
      publicId: PUBLIC_ID,
      accessToken: ACCESS_TOKEN,
    })
  })

  test.each([
    'past_due',
    'unpaid',
    'canceled',
    'paused',
  ])('allows portal management for status %s', async (status) => {
    getSubscription.mockResolvedValue({
      ...ACTIVE_SUBSCRIPTION,
      stripe_status: status,
    })

    renderMembership()

    expect(await findManageButton()).toBeEnabled()
  })

  test.each([
    ['completed', 'trialing', 'Trialing'],
    ['completed', 'incomplete', 'Incomplete'],
    ['completed', 'incomplete_expired', 'Expired'],
    ['pending', null, 'Verification pending'],
    ['failed', null, 'Checkout failed'],
    ['expired', null, 'Checkout expired'],
  ])('prevents portal management for %s / %s', async (
    checkoutStatus,
    stripeStatus,
    label,
  ) => {
    getSubscription.mockResolvedValue({
      ...ACTIVE_SUBSCRIPTION,
      checkout_status: checkoutStatus,
      stripe_status: stripeStatus,
    })

    renderMembership()

    expect(
      await screen.findByText(label, { exact: true })
    ).toBeInTheDocument()

    expect(
      screen.queryByRole('button', {
        name: 'Manage Membership',
      })
    ).not.toBeInTheDocument()

    expect(
      createSubscriptionPortal
    ).not.toHaveBeenCalled()
  })

  test('prevents repeated portal requests while loading', async () => {
    const user = userEvent.setup()
    let resolvePortal

    createSubscriptionPortal.mockImplementation(
      () => new Promise(resolve => {
        resolvePortal = resolve
      })
    )

    renderMembership()

    await user.click(await findManageButton())

    const loadingButton = screen.getByRole('button', {
      name: 'Opening membership portal...',
    })

    expect(loadingButton).toBeDisabled()

    expect(
      screen.getByRole('button', {
        name: 'Refresh membership status',
      })
    ).toBeDisabled()

    expect(
      screen.getByText('Preparing your secure membership portal.')
    ).toHaveAttribute('role', 'status')

    await user.click(loadingButton)

    expect(
      createSubscriptionPortal
    ).toHaveBeenCalledTimes(1)

    await act(async () => {
      resolvePortal(PORTAL_URL)
    })

    expect(redirectToCheckout).toHaveBeenCalledTimes(1)
  })

  test('displays portal errors and allows retrying', async () => {
    const user = userEvent.setup()

    createSubscriptionPortal
      .mockRejectedValueOnce(
        new Error('The subscription portal is currently unavailable.')
      )
      .mockResolvedValueOnce(PORTAL_URL)

    renderMembership()

    await user.click(await findManageButton())

    expect(
      await screen.findByRole('alert')
    ).toHaveTextContent(
      'The subscription portal is currently unavailable.'
    )

    expect(
      redirectToCheckout
    ).not.toHaveBeenCalled()

    await user.click(await findManageButton())

    expect(
      createSubscriptionPortal
    ).toHaveBeenCalledTimes(2)

    expect(
      screen.queryByRole('alert')
    ).not.toBeInTheDocument()

    expect(redirectToCheckout).toHaveBeenCalledWith(
      PORTAL_URL
    )
  })

  test('rejects missing credentials before requesting a portal', async () => {
    const user = userEvent.setup()

    renderMembership()

    const manageButton = await findManageButton()

    sessionStorage.removeItem(
      `${SUBSCRIPTION_STORAGE_PREFIX}${PUBLIC_ID}`
    )

    await user.click(manageButton)

    expect(
      await screen.findByRole('alert')
    ).toHaveTextContent(
      'Membership access is unavailable.'
    )

    expect(
      createSubscriptionPortal
    ).not.toHaveBeenCalled()

    expect(
      redirectToCheckout
    ).not.toHaveBeenCalled()
  })

  test('prevents redirection when credentials change during the request', async () => {
    const user = userEvent.setup()
    let resolvePortal

    createSubscriptionPortal.mockImplementation(
      () => new Promise(resolve => {
        resolvePortal = resolve
      })
    )

    renderMembership()

    await user.click(await findManageButton())

    saveSubscriptionCredentials(
      PUBLIC_ID,
      'b'.repeat(64),
    )

    await act(async () => {
      resolvePortal(PORTAL_URL)
    })

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Membership access changed.'
    )

    expect(
      redirectToCheckout
    ).not.toHaveBeenCalled()
  })

  test('does not redirect after leaving the membership page', async () => {
    const user = userEvent.setup()
    let resolvePortal

    createSubscriptionPortal.mockImplementation(
      () => new Promise(resolve => {
        resolvePortal = resolve
      })
    )

    const { unmount } = renderMembership()

    await user.click(await findManageButton())

    unmount()

    await act(async () => {
      resolvePortal(PORTAL_URL)
    })

    expect(
      redirectToCheckout
    ).not.toHaveBeenCalled()
  })

  test('handles portal navigation failures', async () => {
    const user = userEvent.setup()

    redirectToCheckout.mockImplementation(() => {
      throw new Error('Navigation unavailable')
    })

    renderMembership()

    await user.click(await findManageButton())

    expect(
      await screen.findByRole('alert')
    ).toHaveTextContent(
      'Unable to open the subscription portal.'
    )

    await waitFor(() => {
      expect(
        screen.getByRole('button', {
          name: 'Manage Membership',
        })
      ).toBeEnabled()
    })

    expect(
      loadCurrentSubscriptionCredentials()
    ).toEqual({
      publicId: PUBLIC_ID,
      accessToken: ACCESS_TOKEN,
    })
  })

  test('displays the portal return notification', async () => {
    renderMembership('/membership?portal=returned')

    expect(
      screen.getByText('Membership portal return received.')
    ).toBeInTheDocument()

    expect(
      await screen.findByText('Active', { exact: true })
    ).toBeInTheDocument()

    expect(getSubscription).toHaveBeenCalledWith(
      PUBLIC_ID,
      ACCESS_TOKEN,
    )

    expect(
      createSubscriptionPortal
    ).not.toHaveBeenCalled()
  })

  test('displays verified cancellation information after returning', async () => {
    getSubscription.mockResolvedValue({
      ...ACTIVE_SUBSCRIPTION,
      cancel_at_period_end: true,
    })

    renderMembership('/membership?portal=returned')

    expect(
      await screen.findByText('Cancellation scheduled.')
    ).toBeInTheDocument()

    expect(
      screen.getByText('Active', { exact: true })
    ).toBeInTheDocument()

    expect(
      screen.getByText('Disabled')
    ).toBeInTheDocument()

    expect(await findManageButton()).toBeEnabled()
  })

  test('refreshes membership when webhook information becomes available', async () => {
    const user = userEvent.setup()

    getSubscription
      .mockResolvedValueOnce(ACTIVE_SUBSCRIPTION)
      .mockResolvedValueOnce({
        ...ACTIVE_SUBSCRIPTION,
        cancel_at_period_end: true,
      })

    renderMembership('/membership?portal=returned')

    await findManageButton()

    expect(
      screen.queryByText('Cancellation scheduled.')
    ).not.toBeInTheDocument()

    await user.click(
      screen.getByRole('button', {
        name: 'Refresh membership status',
      })
    )

    expect(
      await screen.findByText('Cancellation scheduled.')
    ).toBeInTheDocument()

    expect(getSubscription).toHaveBeenCalledTimes(2)
  })

  test('dismisses the portal notice and preserves unrelated query parameters', async () => {
    const user = userEvent.setup()

    renderMembership(
      '/membership?portal=returned&source=membership'
    )

    await findManageButton()

    await user.click(
      screen.getByRole('button', {
        name: 'Dismiss portal return notice',
      })
    )

    expect(
      screen.queryByText('Membership portal return received.')
    ).not.toBeInTheDocument()

    expect(
      screen.getByTestId('current-route').textContent
    ).toBe('/membership?source=membership')
  })

  test('ignores an invalid portal return parameter', async () => {
    renderMembership('/membership?portal=invalid')

    await findManageButton()

    expect(
      screen.queryByText('Membership portal return received.')
    ).not.toBeInTheDocument()
  })

  test('does not grant membership access based on the portal return parameter', async () => {
    sessionStorage.clear()

    renderMembership('/membership?portal=returned')

    expect(
      await screen.findByRole('button', {
        name: 'Join STACK / SUPPLY PLUS',
      })
    ).toBeEnabled()

    expect(getSubscription).not.toHaveBeenCalled()

    expect(
      screen.queryByRole('button', {
        name: 'Manage Membership',
      })
    ).not.toBeInTheDocument()

    expect(
      screen.queryByText('Active', { exact: true })
    ).not.toBeInTheDocument()
  })

  test('restores portal controls and refreshes status after cached navigation', async () => {
    const user = userEvent.setup()

    getSubscription
      .mockResolvedValueOnce(ACTIVE_SUBSCRIPTION)
      .mockResolvedValueOnce({
        ...ACTIVE_SUBSCRIPTION,
        cancel_at_period_end: true,
      })

    renderMembership()

    await user.click(await findManageButton())

    expect(
      screen.getByRole('button', {
        name: 'Opening membership portal...',
      })
    ).toBeDisabled()

    dispatchPageShow(true)

    expect(
      await screen.findByText('Cancellation scheduled.')
    ).toBeInTheDocument()

    expect(await findManageButton()).toBeEnabled()

    expect(getSubscription).toHaveBeenCalledTimes(2)
  })

  test('does not duplicate retrieval on a normal pageshow event', async () => {
    renderMembership()

    await findManageButton()

    dispatchPageShow(false)

    expect(getSubscription).toHaveBeenCalledTimes(1)
  })

  test('ignores outdated portal responses after cached navigation', async () => {
    const user = userEvent.setup()
    let resolvePortal

    createSubscriptionPortal.mockImplementation(
      () => new Promise(resolve => {
        resolvePortal = resolve
      })
    )

    renderMembership()

    await user.click(await findManageButton())

    dispatchPageShow(true)

    await waitFor(() => {
      expect(getSubscription).toHaveBeenCalledTimes(2)
    })

    expect(await findManageButton()).toBeEnabled()

    await act(async () => {
      resolvePortal(PORTAL_URL)
    })

    expect(
      redirectToCheckout
    ).not.toHaveBeenCalled()
  })
})
