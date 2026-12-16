import { useEffect, useState } from 'react'
import { getProductBySlug } from './api/productService'

export function useProduct(slug) {
  const [request, setRequest] = useState(null)
  const [retryCount, setRetryCount] = useState(0)

  function retry() {
    setRetryCount((previousCount) => previousCount + 1)
  }

  useEffect(() => {
    let cancelled = false

    async function fetchProduct() {
      try {
        const product = await getProductBySlug(slug)

        if (!cancelled) {
          setRequest({
            slug,
            retryCount,
            product,
            error: null,
          })
        }
      } catch (error) {
        if (!cancelled) {
          setRequest({
            slug,
            retryCount,
            product: null,
            error,
          })
        }
      }
    }

    if (slug) {
      fetchProduct()
    }

    return () => {
      cancelled = true
    }
  }, [slug, retryCount])

  const isCurrentRequest =
    request?.slug === slug &&
    request?.retryCount === retryCount

  const loading = Boolean(slug) && !isCurrentRequest

  const product = isCurrentRequest
    ? request.product
    : null

  const error = isCurrentRequest
    ? request.error
    : null

  const notFound =
    !loading && !error && product === null

  return {
    product,
    loading,
    error,
    notFound,
    retry,
  }
}
