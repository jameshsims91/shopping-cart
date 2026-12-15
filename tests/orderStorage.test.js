import {
  describe,
  it,
  expect,
  beforeEach,
  afterEach,
  vi,
} from 'vitest'
import {
  ORDER_STORAGE_PREFIX,
  isValidOrderPublicId,
  isValidOrderAccessToken,
  saveOrderCredentials,
  loadOrderCredentials,
  clearOrderCredentials,
} from '../src/orders/orderStorage'

const publicId = '11111111-1111-4111-8111-111111111111'
const otherPublicId = '22222222-2222-4222-8222-222222222222'

const accessToken = 'a'.repeat(64)
const otherToken = 'b'.repeat(64)

beforeEach(() => {
  sessionStorage.clear()
})

afterEach(() => {
  vi.restoreAllMocks()
  sessionStorage.clear()
})

describe('order credential storage', () => {
  it('accepts a valid public order identifier', () => {
    expect(isValidOrderPublicId(publicId)).toBe(true)
  })

  it('rejects an invalid public order identifier', () => {
    expect(isValidOrderPublicId('invalid')).toBe(false)
  })

  it('accepts a valid access token', () => {
    expect(isValidOrderAccessToken(accessToken)).toBe(true)
  })

  it('rejects an invalid access token', () => {
    expect(isValidOrderAccessToken('invalid')).toBe(false)
  })

  it('saves order credentials', () => {
    expect(
      saveOrderCredentials(publicId, accessToken)
    ).toBe(true)

    expect(
      sessionStorage.getItem(
        `${ORDER_STORAGE_PREFIX}${publicId}`
      )
    ).toBe(accessToken)
  })

  it('loads previously saved order credentials', () => {
    saveOrderCredentials(publicId, accessToken)

    expect(loadOrderCredentials(publicId)).toEqual({
      publicId,
      accessToken,
    })
  })

  it('returns null for missing credentials', () => {
    expect(loadOrderCredentials(publicId)).toBeNull()
  })

  it('does not save invalid credentials', () => {
    expect(
      saveOrderCredentials(publicId, 'invalid')
    ).toBe(false)

    expect(sessionStorage.length).toBe(0)
  })

  it('rejects malformed stored credentials', () => {
    sessionStorage.setItem(
      `${ORDER_STORAGE_PREFIX}${publicId}`,
      'invalid'
    )

    expect(loadOrderCredentials(publicId)).toBeNull()
  })

  it('stores credentials separately for each order', () => {
    saveOrderCredentials(publicId, accessToken)
    saveOrderCredentials(otherPublicId, otherToken)

    expect(
      loadOrderCredentials(publicId).accessToken
    ).toBe(accessToken)

    expect(
      loadOrderCredentials(otherPublicId).accessToken
    ).toBe(otherToken)
  })

  it('clears credentials for a specific order', () => {
    saveOrderCredentials(publicId, accessToken)
    saveOrderCredentials(otherPublicId, otherToken)

    expect(clearOrderCredentials(publicId)).toBe(true)

    expect(loadOrderCredentials(publicId)).toBeNull()

    expect(
      loadOrderCredentials(otherPublicId).accessToken
    ).toBe(otherToken)
  })

  it('handles storage write failures', () => {
    vi.spyOn(Storage.prototype, 'setItem')
      .mockImplementation(() => {
        throw new Error('Storage unavailable')
      })

    expect(
      saveOrderCredentials(publicId, accessToken)
    ).toBe(false)
  })

  it('handles storage read failures', () => {
    vi.spyOn(Storage.prototype, 'getItem')
      .mockImplementation(() => {
        throw new Error('Storage unavailable')
      })

    expect(loadOrderCredentials(publicId)).toBeNull()
  })

  it('handles storage removal failures', () => {
    vi.spyOn(Storage.prototype, 'removeItem')
      .mockImplementation(() => {
        throw new Error('Storage unavailable')
      })

    expect(clearOrderCredentials(publicId)).toBe(false)
  })
})
