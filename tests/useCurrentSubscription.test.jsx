import {
  act,
  renderHook,
  waitFor,
} from '@testing-library/react'

import {
  afterEach,
  beforeEach,
  describe,
  expect,
  test,
  vi,
} from 'vitest'

import {
  useCurrentSubscription,
} from '../src/subscriptions/useCurrentSubscription'

import {
  getSubscription,
} from '../src/api/subscriptionService'

import {
  CURRENT_SUBSCRIPTION_KEY,
  SUBSCRIPTION_STORAGE_PREFIX,
  saveSubscriptionCredentials,
  setCurrentSubscription,
} from '../src/subscriptions/subscriptionStorage'

vi.mock('../src/api/subscriptionService', () => ({
  getSubscription: vi.fn(),
}))

const PUBLIC_ID =
  '123e4567-e89b-12d3-a456-426614174000'

const ACCESS_TOKEN = 'a'.repeat(64)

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

function prepareCredentials() {
  saveSubscriptionCredentials(
    PUBLIC_ID,
    ACCESS_TOKEN,
  )

  setCurrentSubscription(PUBLIC_ID)
}

describe('useCurrentSubscription', () => {
  beforeEach(() => {
    sessionStorage.clear()
    getSubscription.mockReset()
  })

  afterEach(() => {
    vi.restoreAllMocks()
    sessionStorage.clear()
  })

  test('returns none when no current membership exists', async () => {
    const { result } = renderHook(
      () => useCurrentSubscription()
    )

    await waitFor(() => {
      expect(result.current.status).toBe('none')
    })

    expect(result.current.subscription).toBeNull()

    expect(getSubscription).not.toHaveBeenCalled()
  })

  test('starts in the loading state', async () => {
    prepareCredentials()

    getSubscription.mockImplementation(
      () => new Promise(() => {})
    )

    const { result } = renderHook(
      () => useCurrentSubscription()
    )

    expect(result.current.status).toBe('loading')

    await waitFor(() => {
      expect(getSubscription).toHaveBeenCalledTimes(1)
    })

    expect(result.current.status).toBe('loading')
  })

  test('retrieves an authorized active membership', async () => {
    prepareCredentials()

    getSubscription.mockResolvedValue(
      ACTIVE_SUBSCRIPTION
    )

    const { result } = renderHook(
      () => useCurrentSubscription()
    )

    await waitFor(() => {
      expect(result.current.status).toBe('success')
    })

    expect(getSubscription).toHaveBeenCalledWith(
      PUBLIC_ID,
      ACCESS_TOKEN,
    )

    expect(result.current.subscription).toEqual(
      ACTIVE_SUBSCRIPTION
    )

    expect(result.current.error).toBe('')

    expect(result.current).not.toHaveProperty(
      'accessToken'
    )
  })

  test('preserves scheduled cancellation information', async () => {
    prepareCredentials()

    getSubscription.mockResolvedValue({
      ...ACTIVE_SUBSCRIPTION,
      cancel_at_period_end: true,
    })

    const { result } = renderHook(
      () => useCurrentSubscription()
    )

    await waitFor(() => {
      expect(result.current.status).toBe('success')
    })

    expect(
      result.current.subscription.cancel_at_period_end
    ).toBe(true)

    expect(
      result.current.subscription.stripe_status
    ).toBe('active')
  })

  test('preserves pending subscription information', async () => {
    prepareCredentials()

    getSubscription.mockResolvedValue({
      ...ACTIVE_SUBSCRIPTION,
      checkout_status: 'pending',
      stripe_status: null,
      current_period_start: null,
      current_period_end: null,
    })

    const { result } = renderHook(
      () => useCurrentSubscription()
    )

    await waitFor(() => {
      expect(result.current.status).toBe('success')
    })

    expect(
      result.current.subscription.checkout_status
    ).toBe('pending')
  })

  test('handles a missing subscription access token', async () => {
    sessionStorage.setItem(
      CURRENT_SUBSCRIPTION_KEY,
      PUBLIC_ID,
    )

    const { result } = renderHook(
      () => useCurrentSubscription()
    )

    await waitFor(() => {
      expect(result.current.status).toBe('error')
    })

    expect(result.current.error).toMatch(
      /membership access is unavailable/i
    )

    expect(getSubscription).not.toHaveBeenCalled()
  })

  test('handles a malformed current subscription reference', async () => {
    sessionStorage.setItem(
      CURRENT_SUBSCRIPTION_KEY,
      'invalid',
    )

    const { result } = renderHook(
      () => useCurrentSubscription()
    )

    await waitFor(() => {
      expect(result.current.status).toBe('error')
    })

    expect(getSubscription).not.toHaveBeenCalled()
  })

  test('handles a malformed stored access token', async () => {
    sessionStorage.setItem(
      CURRENT_SUBSCRIPTION_KEY,
      PUBLIC_ID,
    )

    sessionStorage.setItem(
      `${SUBSCRIPTION_STORAGE_PREFIX}${PUBLIC_ID}`,
      'invalid-token',
    )

    const { result } = renderHook(
      () => useCurrentSubscription()
    )

    await waitFor(() => {
      expect(result.current.status).toBe('error')
    })

    expect(getSubscription).not.toHaveBeenCalled()
  })

  test('handles browser storage failures', async () => {
    vi.spyOn(
      Storage.prototype,
      'getItem',
    ).mockImplementation(() => {
      throw new Error('Storage unavailable')
    })

    const { result } = renderHook(
      () => useCurrentSubscription()
    )

    await waitFor(() => {
      expect(result.current.status).toBe('error')
    })

    expect(getSubscription).not.toHaveBeenCalled()
  })

  test('handles failed membership retrieval', async () => {
    prepareCredentials()

    getSubscription.mockRejectedValue(
      new Error('Unable to retrieve your subscription.')
    )

    const { result } = renderHook(
      () => useCurrentSubscription()
    )

    await waitFor(() => {
      expect(result.current.status).toBe('error')
    })

    expect(result.current.subscription).toBeNull()

    expect(result.current.error).toBe(
      'Unable to retrieve your subscription.'
    )

    expect(
      sessionStorage.getItem(CURRENT_SUBSCRIPTION_KEY)
    ).toBe(PUBLIC_ID)
  })

  test('allows retrying a failed retrieval', async () => {
    prepareCredentials()

    getSubscription
      .mockRejectedValueOnce(
        new Error('Connection failed')
      )
      .mockResolvedValueOnce(ACTIVE_SUBSCRIPTION)

    const { result } = renderHook(
      () => useCurrentSubscription()
    )

    await waitFor(() => {
      expect(result.current.status).toBe('error')
    })

    act(() => {
      result.current.refresh()
    })

    await waitFor(() => {
      expect(result.current.status).toBe('success')
    })

    expect(getSubscription).toHaveBeenCalledTimes(2)
  })

  test('retrieves updated membership information on refresh', async () => {
    prepareCredentials()

    getSubscription
      .mockResolvedValueOnce(ACTIVE_SUBSCRIPTION)
      .mockResolvedValueOnce({
        ...ACTIVE_SUBSCRIPTION,
        cancel_at_period_end: true,
      })

    const { result } = renderHook(
      () => useCurrentSubscription()
    )

    await waitFor(() => {
      expect(result.current.status).toBe('success')
    })

    act(() => {
      result.current.refresh()
    })

    await waitFor(() => {
      expect(
        result.current.subscription?.cancel_at_period_end
      ).toBe(true)
    })

    expect(getSubscription).toHaveBeenCalledTimes(2)
  })

  test('ignores outdated subscription responses', async () => {
    prepareCredentials()

    let resolveFirstRequest

    getSubscription
      .mockImplementationOnce(
        () => new Promise(resolve => {
          resolveFirstRequest = resolve
        })
      )
      .mockResolvedValueOnce({
        ...ACTIVE_SUBSCRIPTION,
        cancel_at_period_end: true,
      })

    const { result } = renderHook(
      () => useCurrentSubscription()
    )

    await waitFor(() => {
      expect(getSubscription).toHaveBeenCalledTimes(1)
    })

    act(() => {
      result.current.refresh()
    })

    await waitFor(() => {
      expect(
        result.current.subscription?.cancel_at_period_end
      ).toBe(true)
    })

    await act(async () => {
      resolveFirstRequest(ACTIVE_SUBSCRIPTION)
    })

    expect(
      result.current.subscription.cancel_at_period_end
    ).toBe(true)
  })
})
