import {
  isValidSubscriptionPublicId,
  isValidSubscriptionAccessToken,
} from './subscriptionCredentials'

export const SUBSCRIPTION_STORAGE_PREFIX =
  'stack-supply-subscription-v1:'

export const CURRENT_SUBSCRIPTION_KEY =
  'stack-supply-current-subscription-v1'

function storageKey(publicId) {
  return `${SUBSCRIPTION_STORAGE_PREFIX}${publicId.toLowerCase()}`
}

export function saveSubscriptionCredentials(publicId, accessToken) {
  if (
    !isValidSubscriptionPublicId(publicId) ||
    !isValidSubscriptionAccessToken(accessToken)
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

export function loadSubscriptionCredentials(publicId) {
  if (!isValidSubscriptionPublicId(publicId)) {
    return null
  }

  try {
    const accessToken = sessionStorage.getItem(
      storageKey(publicId)
    )

    if (!isValidSubscriptionAccessToken(accessToken)) {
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

export function setCurrentSubscription(publicId) {
  const credentials = loadSubscriptionCredentials(publicId)

  if (!credentials) {
    return false
  }

  try {
    sessionStorage.setItem(
      CURRENT_SUBSCRIPTION_KEY,
      credentials.publicId
    )

    return true
  } catch {
    return false
  }
}

export function loadCurrentSubscriptionCredentials() {
  try {
    const publicId = sessionStorage.getItem(
      CURRENT_SUBSCRIPTION_KEY
    )

    return loadSubscriptionCredentials(publicId)
  } catch {
    return null
  }
}

export function readCurrentSubscriptionAccess() {
  try {
    const publicId = sessionStorage.getItem(
      CURRENT_SUBSCRIPTION_KEY
    )

    if (publicId === null) {
      return {
        status: 'none',
      }
    }

    const credentials = loadSubscriptionCredentials(
      publicId
    )

    if (!credentials) {
      return {
        status: 'unavailable',
      }
    }

    return {
      status: 'available',
      credentials,
    }
  } catch {
    return {
      status: 'unavailable',
    }
  }
}

export function clearSubscriptionCredentials(publicId) {
  if (!isValidSubscriptionPublicId(publicId)) {
    return false
  }

  try {
    sessionStorage.removeItem(
      storageKey(publicId)
    )

    if (
      sessionStorage.getItem(
        CURRENT_SUBSCRIPTION_KEY
      ) === publicId.toLowerCase()
    ) {
      sessionStorage.removeItem(
        CURRENT_SUBSCRIPTION_KEY
      )
    }

    return true
  } catch {
    return false
  }
}
