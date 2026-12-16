import {
  describe,
  it,
  expect,
  beforeEach,
  afterEach,
  vi,
} from 'vitest'

import {
  isValidSubscriptionPublicId,
  isValidSubscriptionAccessToken,
} from '../src/subscriptions/subscriptionCredentials'

import {
  SUBSCRIPTION_STORAGE_PREFIX,
  CURRENT_SUBSCRIPTION_KEY,
  saveSubscriptionCredentials,
  loadSubscriptionCredentials,
  setCurrentSubscription,
  loadCurrentSubscriptionCredentials,
  clearSubscriptionCredentials,
} from '../src/subscriptions/subscriptionStorage'

const publicId =
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'

const otherPublicId =
  'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'

const accessToken = 'a'.repeat(64)
const otherToken = 'b'.repeat(64)

beforeEach(() => {
  sessionStorage.clear()
  localStorage.clear()
})

afterEach(() => {
  vi.restoreAllMocks()
  sessionStorage.clear()
  localStorage.clear()
})

describe('subscription credential validation', () => {
  it('accepts valid public identifiers', () => {
    expect(
      isValidSubscriptionPublicId(publicId)
    ).toBe(true)

    expect(
      isValidSubscriptionPublicId(publicId.toUpperCase())
    ).toBe(true)
  })

  it('rejects malformed public identifiers', () => {
    expect(
      isValidSubscriptionPublicId('invalid')
    ).toBe(false)

    expect(
      isValidSubscriptionPublicId(`${publicId}\n`)
    ).toBe(false)
  })

  it('accepts valid access tokens', () => {
    expect(
      isValidSubscriptionAccessToken(accessToken)
    ).toBe(true)
  })

  it('rejects malformed access tokens', () => {
    expect(
      isValidSubscriptionAccessToken('invalid')
    ).toBe(false)

    expect(
      isValidSubscriptionAccessToken(`${accessToken}\n`)
    ).toBe(false)
  })
})

describe('subscription credential storage', () => {
  it('saves credentials in session storage only', () => {
    expect(
      saveSubscriptionCredentials(publicId, accessToken)
    ).toBe(true)

    const key = `${SUBSCRIPTION_STORAGE_PREFIX}${publicId}`

    expect(sessionStorage.getItem(key)).toBe(accessToken)
    expect(localStorage.getItem(key)).toBeNull()
  })

  it('loads previously saved subscription credentials', () => {
    saveSubscriptionCredentials(publicId, accessToken)

    expect(
      loadSubscriptionCredentials(publicId)
    ).toEqual({
      publicId,
      accessToken,
    })
  })

  it('normalizes public identifiers to lowercase', () => {
    saveSubscriptionCredentials(
      publicId.toUpperCase(),
      accessToken
    )

    expect(
      loadSubscriptionCredentials(publicId)
    ).toEqual({
      publicId,
      accessToken,
    })
  })

  it('returns null for missing credentials', () => {
    expect(
      loadSubscriptionCredentials(publicId)
    ).toBeNull()
  })

  it('does not save invalid public identifiers', () => {
    expect(
      saveSubscriptionCredentials('invalid', accessToken)
    ).toBe(false)

    expect(sessionStorage.length).toBe(0)
  })

  it('does not save invalid access tokens', () => {
    expect(
      saveSubscriptionCredentials(publicId, 'invalid')
    ).toBe(false)

    expect(sessionStorage.length).toBe(0)
  })

  it('rejects malformed stored credentials', () => {
    sessionStorage.setItem(
      `${SUBSCRIPTION_STORAGE_PREFIX}${publicId}`,
      'invalid'
    )

    expect(
      loadSubscriptionCredentials(publicId)
    ).toBeNull()
  })

  it('stores multiple subscriptions independently', () => {
    saveSubscriptionCredentials(publicId, accessToken)

    saveSubscriptionCredentials(
      otherPublicId,
      otherToken
    )

    expect(
      loadSubscriptionCredentials(publicId).accessToken
    ).toBe(accessToken)

    expect(
      loadSubscriptionCredentials(otherPublicId).accessToken
    ).toBe(otherToken)
  })

  it('does not interfere with existing order credentials', () => {
    const orderKey = `stack-supply-order-v1:${publicId}`

    sessionStorage.setItem(orderKey, otherToken)

    saveSubscriptionCredentials(publicId, accessToken)
    clearSubscriptionCredentials(publicId)

    expect(
      sessionStorage.getItem(orderKey)
    ).toBe(otherToken)
  })

  it('clears only the requested subscription credentials', () => {
    saveSubscriptionCredentials(publicId, accessToken)

    saveSubscriptionCredentials(
      otherPublicId,
      otherToken
    )

    expect(
      clearSubscriptionCredentials(publicId)
    ).toBe(true)

    expect(
      loadSubscriptionCredentials(publicId)
    ).toBeNull()

    expect(
      loadSubscriptionCredentials(otherPublicId)
    ).toEqual({
      publicId: otherPublicId,
      accessToken: otherToken,
    })
  })

  it('does not set a current subscription without credentials', () => {
    expect(
      setCurrentSubscription(publicId)
    ).toBe(false)

    expect(
      sessionStorage.getItem(CURRENT_SUBSCRIPTION_KEY)
    ).toBeNull()
  })

  it('remembers the current subscription', () => {
    saveSubscriptionCredentials(publicId, accessToken)

    expect(
      setCurrentSubscription(publicId)
    ).toBe(true)

    expect(
      loadCurrentSubscriptionCredentials()
    ).toEqual({
      publicId,
      accessToken,
    })
  })

  it('does not replace the current subscription with a new checkout', () => {
    saveSubscriptionCredentials(publicId, accessToken)
    setCurrentSubscription(publicId)

    saveSubscriptionCredentials(
      otherPublicId,
      otherToken
    )

    expect(
      loadCurrentSubscriptionCredentials()
    ).toEqual({
      publicId,
      accessToken,
    })
  })

  it('clears the current reference when its credentials are removed', () => {
    saveSubscriptionCredentials(publicId, accessToken)
    setCurrentSubscription(publicId)

    clearSubscriptionCredentials(publicId)

    expect(
      sessionStorage.getItem(CURRENT_SUBSCRIPTION_KEY)
    ).toBeNull()

    expect(
      loadCurrentSubscriptionCredentials()
    ).toBeNull()
  })

  it('rejects an invalid current subscription reference', () => {
    sessionStorage.setItem(
      CURRENT_SUBSCRIPTION_KEY,
      'invalid'
    )

    expect(
      loadCurrentSubscriptionCredentials()
    ).toBeNull()
  })

  it('returns null when current subscription credentials are missing', () => {
    sessionStorage.setItem(
      CURRENT_SUBSCRIPTION_KEY,
      publicId
    )

    expect(
      loadCurrentSubscriptionCredentials()
    ).toBeNull()
  })

  it('handles storage write failures', () => {
    vi.spyOn(Storage.prototype, 'setItem')
      .mockImplementation(() => {
        throw new Error('Storage unavailable')
      })

    expect(
      saveSubscriptionCredentials(publicId, accessToken)
    ).toBe(false)
  })

  it('handles storage read failures', () => {
    vi.spyOn(Storage.prototype, 'getItem')
      .mockImplementation(() => {
        throw new Error('Storage unavailable')
      })

    expect(
      loadSubscriptionCredentials(publicId)
    ).toBeNull()

    expect(
      loadCurrentSubscriptionCredentials()
    ).toBeNull()
  })

  it('handles storage removal failures', () => {
    vi.spyOn(Storage.prototype, 'removeItem')
      .mockImplementation(() => {
        throw new Error('Storage unavailable')
      })

    expect(
      clearSubscriptionCredentials(publicId)
    ).toBe(false)
  })

  it('rejects invalid identifiers when removing credentials', () => {
    expect(
      clearSubscriptionCredentials('invalid')
    ).toBe(false)
  })
})
