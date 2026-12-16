export const ORDER_STORAGE_PREFIX = 'stack-supply-order-v1:'

const PUBLIC_ID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

const ACCESS_TOKEN_PATTERN = /^[0-9a-f]{64}$/

export function isValidOrderPublicId(publicId) {
  return (
    typeof publicId === 'string' &&
    publicId.length === 36 &&
    PUBLIC_ID_PATTERN.test(publicId)
  )
}

export function isValidOrderAccessToken(accessToken) {
  return (
    typeof accessToken === 'string' &&
    accessToken.length === 64 &&
    ACCESS_TOKEN_PATTERN.test(accessToken)
  )
}

function storageKey(publicId) {
  return `${ORDER_STORAGE_PREFIX}${publicId.toLowerCase()}`
}

export function saveOrderCredentials(publicId, accessToken) {
  if (
    !isValidOrderPublicId(publicId) ||
    !isValidOrderAccessToken(accessToken)
  ) {
    return false
  }

  try {
    sessionStorage.setItem(
      storageKey(publicId),
      accessToken
    )

    return true
  } catch {
    return false
  }
}

export function loadOrderCredentials(publicId) {
  if (!isValidOrderPublicId(publicId)) {
    return null
  }

  try {
    const accessToken = sessionStorage.getItem(
      storageKey(publicId)
    )

    if (!isValidOrderAccessToken(accessToken)) {
      return null
    }

    return {
      publicId: publicId.toLowerCase(),
      accessToken,
    }
  } catch {
    return null
  }
}

export function clearOrderCredentials(publicId) {
  if (!isValidOrderPublicId(publicId)) {
    return false
  }

  try {
    sessionStorage.removeItem(
      storageKey(publicId)
    )

    return true
  } catch {
    return false
  }
}
