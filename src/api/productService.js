const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL ||
  'http://localhost:3000/api'
).replace(/\/+$/, '')

const PRODUCTS_URL = `${API_BASE_URL}/products`

function resolveImageUrl(imageUrl) {
  const baseUrl = import.meta.env.BASE_URL

  return `${baseUrl}${imageUrl.replace(/^\/+/, '')}`
}

function normalizeProduct(product) {
  return {
    id: product.id,
    name: product.name,
    slug: product.slug,
    price: product.price_cents / 100,
    priceCents: product.price_cents,
    description: product.description,
    category: product.category,
    image: resolveImageUrl(product.image_url),
    featured: product.featured,
  }
}

async function fetchProductList(url) {
  const response = await fetch(url)

  if (!response.ok) {
    throw new Error(`Failed to fetch products: ${response.status}`)
  }

  const products = await response.json()

  if (!Array.isArray(products)) {
    throw new Error('Invalid product data: expected an array')
  }

  return products.map(normalizeProduct)
}

export async function getProducts() {
  return fetchProductList(PRODUCTS_URL)
}

export async function getFeaturedProducts() {
  return fetchProductList(`${PRODUCTS_URL}/featured`)
}

export async function getProductBySlug(slug) {
  const response = await fetch(
    `${PRODUCTS_URL}/${encodeURIComponent(slug)}`
  )

  if (response.status === 404) {
    return null
  }

  if (!response.ok) {
    throw new Error(
      `Failed to fetch product: ${response.status}`
    )
  }

  const product = await response.json()

  if (
    !product ||
    typeof product !== 'object' ||
    Array.isArray(product)
  ) {
    throw new Error(
      'Invalid product data: expected an object'
    )
  }

  return normalizeProduct(product)
}
