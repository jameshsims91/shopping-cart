import { useEffect, useState } from 'react'
import {
  getProducts,
  getFeaturedProducts,
} from './api/productService'

export function useProducts({ featured = false } = {}) {
  const [products, setProducts] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [retryCount, setRetryCount] = useState(0)

  function retry() {
    setRetryCount((previousCount) => previousCount + 1)
  }

  useEffect(() => {
    let cancelled = false

    async function loadProducts() {
      try {
        setLoading(true)
        setError(null)

        const data = featured
          ? await getFeaturedProducts()
          : await getProducts()

        if (!cancelled) {
          setProducts(data)
        }
      } catch (err) {
        if (!cancelled) {
          setError(err)
        }
      } finally {
        if (!cancelled) {
          setLoading(false)
        }
      }
    }

    loadProducts()

    return () => {
      cancelled = true
    }
  }, [featured, retryCount])

  return { products, loading, error, retry }
}
