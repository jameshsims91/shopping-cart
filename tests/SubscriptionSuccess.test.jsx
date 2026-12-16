import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import {
  describe,
  test,
  expect,
  vi,
  beforeEach,
  afterEach,
} from 'vitest'
import SubscriptionSuccess from '../src/subscriptions/SubscriptionSuccess'
import { getSubscription } from '../src/api/subscriptionService'
import {
  saveSubscriptionCredentials,
  setCurrentSubscription,
  loadCurrentSubscriptionCredentials,
} from '../src/subscriptions/subscriptionStorage'

vi.mock('../src/api/subscriptionService', () => ({
  getSubscription: vi.fn(),
}))

const publicId = '11111111-1111-4111-8111-111111111111'
const accessToken = 'a'.repeat(64)

const successPath =
  `/membership/success?session_id=cs_test_example&subscription_id=${publicId}`

const activeSubscription = {
  public_id: publicId,
  checkout_status: 'completed',
  stripe_status: 'active',
  amount_cents: 999,
  currency: 'usd',
  billing_interval: 'month',
  interval_count: 1,
  current_period_start: '2026-12-15T00:00:00Z',
  current_period_end: '2027-01-15T00:00:00Z',
  cancel_at_period_end: false,
}

const pendingSubscription = {
  ...activeSubscription,
  checkout_status: 'pending',
  stripe_status: null,
  current_period_start: null,
  current_period_end: null,
}

beforeEach(() => {
  vi.resetAllMocks()
  sessionStorage.clear()

  getSubscription.mockResolvedValue(
    activeSubscription
  )
})

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
  sessionStorage.clear()
})

function renderSuccess(path = successPath) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <SubscriptionSuccess />
    </MemoryRouter>
  )
}

function saveCredentials() {
  saveSubscriptionCredentials(
    publicId,
    accessToken
  )
}

describe('SubscriptionSuccess', () => {
  test.each([
    '/membership/success',
    `/membership/success?session_id=cs_live_example&subscription_id=${publicId}`,
    '/membership/success?session_id=cs_test_example',
    '/membership/success?session_id=cs_test_example&subscription_id=invalid',
  ])('rejects an invalid return reference: %s', (path) => {
    renderSuccess(path)

    expect(
      screen.getByRole('heading', {
        name: 'Subscription session unavailable.',
      })
    ).toBeInTheDocument()

    expect(getSubscription).not.toHaveBeenCalled()
  })

  test('requires saved subscription access credentials', async () => {
    renderSuccess()

    expect(
      await screen.findByRole('alert')
    ).toHaveTextContent(
      'Subscription access is unavailable in this browser tab.'
    )

    expect(getSubscription).not.toHaveBeenCalled()
  })

  test('displays pending status without activating membership', async () => {
    saveCredentials()

    getSubscription.mockResolvedValue(
      pendingSubscription
    )

    renderSuccess()

    expect(
      await screen.findByText(
        'Subscription verification pending'
      )
    ).toBeInTheDocument()

    expect(
      loadCurrentSubscriptionCredentials()
    ).toBeNull()

    expect(
      screen.queryByText('Sandbox membership active')
    ).not.toBeInTheDocument()
  })

  test('retrieves and saves a verified active subscription', async () => {
    saveCredentials()

    renderSuccess()

    expect(
      await screen.findByText('Sandbox membership active')
    ).toBeInTheDocument()

    expect(getSubscription).toHaveBeenCalledWith(
      publicId,
      accessToken
    )

    expect(
      screen.getByText(/\$9\.99 USD \/ month/)
    ).toBeInTheDocument()

    expect(
      loadCurrentSubscriptionCredentials()
    ).toEqual({
      publicId,
      accessToken,
    })
  })

  test.each([
    ['failed', null, 'Subscription checkout unsuccessful'],
    ['expired', null, 'Subscription checkout expired'],
    ['completed', 'past_due', 'Subscription is not currently active'],
    ['completed', 'canceled', 'Subscription is not currently active'],
  ])(
    'handles checkout status %s and subscription status %s',
    async (checkoutStatus, stripeStatus, message) => {
      saveCredentials()

      getSubscription.mockResolvedValue({
        ...pendingSubscription,
        checkout_status: checkoutStatus,
        stripe_status: stripeStatus,
      })

      renderSuccess()

      expect(
        await screen.findByText(message)
      ).toBeInTheDocument()

      expect(
        loadCurrentSubscriptionCredentials()
      ).toBeNull()
    }
  )

  test('preserves a different existing current membership', async () => {
    const existingId =
      '22222222-2222-4222-8222-222222222222'

    const existingToken = 'b'.repeat(64)

    saveSubscriptionCredentials(
      existingId,
      existingToken
    )

    setCurrentSubscription(existingId)

    saveCredentials()
    renderSuccess()

    expect(
      await screen.findByText(
        'Sandbox membership active'
      )
    ).toBeInTheDocument()

    expect(
      screen.getByText(
        'Another subscription is already saved as your current membership.'
      )
    ).toBeInTheDocument()

    expect(
      loadCurrentSubscriptionCredentials()
    ).toEqual({
      publicId: existingId,
      accessToken: existingToken,
    })
  })

  test('allows subscription retrieval to be retried', async () => {
    const user = userEvent.setup()

    saveCredentials()

    getSubscription
      .mockRejectedValueOnce(
        new Error('Subscription service unavailable.')
      )
      .mockResolvedValueOnce(activeSubscription)

    renderSuccess()

    expect(
      await screen.findByRole('alert')
    ).toHaveTextContent(
      'Subscription service unavailable.'
    )

    await user.click(
      screen.getByRole('button', {
        name: 'Check subscription status',
      })
    )

    expect(
      await screen.findByText('Sandbox membership active')
    ).toBeInTheDocument()
  })

  test('automatically checks pending status until membership is active', async () => {
    vi.useFakeTimers()

    saveCredentials()

    getSubscription
      .mockResolvedValueOnce(pendingSubscription)
      .mockResolvedValueOnce(activeSubscription)

    renderSuccess()

    await act(async () => {})

    expect(
      screen.getByText(
        'Subscription verification pending'
      )
    ).toBeInTheDocument()

    await act(async () => {
      await vi.advanceTimersByTimeAsync(2000)
    })

    expect(
      screen.getByText('Sandbox membership active')
    ).toBeInTheDocument()

    expect(getSubscription).toHaveBeenCalledTimes(2)

    await act(async () => {
      await vi.advanceTimersByTimeAsync(10000)
    })

    expect(getSubscription).toHaveBeenCalledTimes(2)
  })

  test('ignores a late subscription response after unmounting', async () => {
    saveCredentials()

    let resolveSubscription

    getSubscription.mockReturnValue(
      new Promise((resolve) => {
        resolveSubscription = resolve
      })
    )

    const { unmount } = renderSuccess()

    unmount()

    await act(async () => {
      resolveSubscription(activeSubscription)
    })

    expect(
      loadCurrentSubscriptionCredentials()
    ).toBeNull()
  })

  test('stops automatic polling after the maximum number of attempts', async () => {
    vi.useFakeTimers()

    saveCredentials()

    getSubscription.mockResolvedValue(
      pendingSubscription
    )

    renderSuccess()

    await act(async () => {})

    expect(getSubscription).toHaveBeenCalledTimes(1)

    await act(async () => {
      await vi.advanceTimersByTimeAsync(10000)
    })

    expect(getSubscription).toHaveBeenCalledTimes(6)

    expect(
      screen.getByText(
        'Automatic checks have paused. You can check again.'
      )
    ).toBeInTheDocument()

    await act(async () => {
      await vi.advanceTimersByTimeAsync(20000)
    })

    expect(getSubscription).toHaveBeenCalledTimes(6)

    expect(
      loadCurrentSubscriptionCredentials()
    ).toBeNull()
  })

  test('cancels scheduled polling when the component unmounts', async () => {
    vi.useFakeTimers()

    saveCredentials()

    getSubscription.mockResolvedValue(
      pendingSubscription
    )

    const { unmount } = renderSuccess()

    await act(async () => {})

    expect(getSubscription).toHaveBeenCalledTimes(1)

    unmount()

    await act(async () => {
      await vi.advanceTimersByTimeAsync(10000)
    })

    expect(getSubscription).toHaveBeenCalledTimes(1)
  })

  test('reports membership storage failure without hiding verified status', async () => {
    saveCredentials()

    vi.spyOn(
      Storage.prototype,
      'setItem'
    ).mockImplementation(() => {
      throw new Error('Storage unavailable')
    })

    renderSuccess()

    expect(
      await screen.findByText('Sandbox membership active')
    ).toBeInTheDocument()

    expect(
      screen.getByText(
        'Your subscription was verified, but current membership access could not be saved.'
      )
    ).toBeInTheDocument()

    expect(
      loadCurrentSubscriptionCredentials()
    ).toBeNull()
  })

  test('displays scheduled cancellation and UTC billing dates', async () => {
    saveCredentials()

    getSubscription.mockResolvedValue({
      ...activeSubscription,
      cancel_at_period_end: true,
    })

    renderSuccess()

    expect(
      await screen.findByText('Sandbox membership active')
    ).toBeInTheDocument()

    expect(
      screen.getByText('Cancel at period end:').parentElement
    ).toHaveTextContent('Cancel at period end: Yes')

    expect(
      screen.getByText('Billing period starts (UTC):').parentElement
    ).toHaveTextContent('Dec 15, 2026')

    expect(
      screen.getByText('Billing period ends (UTC):').parentElement
    ).toHaveTextContent('Jan 15, 2027')
  })
})
