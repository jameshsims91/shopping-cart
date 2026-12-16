const PUBLIC_ID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

const ACCESS_TOKEN_PATTERN = /^[0-9a-f]{64}$/

export function isValidSubscriptionPublicId(publicId) {
  return (
    typeof publicId === 'string' &&
    publicId.length === 36 &&
    PUBLIC_ID_PATTERN.test(publicId)
  )
}

export function isValidSubscriptionAccessToken(accessToken) {
  return (
    typeof accessToken === 'string' &&
    accessToken.length === 64 &&
    ACCESS_TOKEN_PATTERN.test(accessToken)
  )
}
