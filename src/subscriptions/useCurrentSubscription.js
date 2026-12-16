import {
  useCallback,
  useEffect,
  useState,
} from 'react'

import { getSubscription } from '../api/subscriptionService'

import {
  readCurrentSubscriptionAccess,
} from './subscriptionStorage'

export function useCurrentSubscription() {
  const [requestId, setRequestId] = useState(0)
  const [result, setResult] = useState(null)

  const refresh = useCallback(() => {
    setRequestId(previous => previous + 1)
  }, [])

  useEffect(() => {
    let active = true

    async function loadSubscription() {
      await Promise.resolve()

      if (!active) {
        return
      }

      const access = readCurrentSubscriptionAccess()

      if (access.status === 'none') {
        setResult({
          requestId,
          status: 'none',
          subscription: null,
          error: '',
        })

        return
      }

      if (access.status === 'unavailable') {
        setResult({
          requestId,
          status: 'error',
          subscription: null,
          error: 'Membership access is unavailable in this browser session.',
        })

        return
      }

      try {
        const subscription = await getSubscription(
          access.credentials.publicId,
          access.credentials.accessToken,
        )

        if (!active) {
          return
        }

        setResult({
          requestId,
          status: 'success',
          subscription,
          error: '',
        })
      } catch (error) {
        if (!active) {
          return
        }

        setResult({
          requestId,
          status: 'error',
          subscription: null,
          error:
            error instanceof Error
              ? error.message
              : 'Unable to retrieve your membership. Please try again.',
        })
      }
    }

    loadSubscription()

    return () => {
      active = false
    }
  }, [requestId])

  if (!result || result.requestId !== requestId) {
    return {
      status: 'loading',
      subscription: null,
      error: '',
      refresh,
    }
  }

  return {
    status: result.status,
    subscription: result.subscription,
    error: result.error,
    refresh,
  }
}
