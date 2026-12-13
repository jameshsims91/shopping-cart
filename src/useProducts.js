import { useEffect, useState } from 'react'
import {
  getProducts,
  getFeaturedProducts,
} from './api/productService'

export function useProducts({ featured = false } = {}) {
  const [products, setProducts] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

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
  }, [featured])

  return { products, loading, error }
}
