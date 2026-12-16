export const SORT_OPTIONS = [
  { value: 'featured', label: 'Featured' },
  { value: 'price-asc', label: 'Price: Low to High' },
  { value: 'price-desc', label: 'Price: High to Low' },
  { value: 'name-asc', label: 'Name: A–Z' },
  { value: 'name-desc', label: 'Name: Z–A' },
]

export function normalizeSortOption(value) {
  return SORT_OPTIONS.some(
    (option) => option.value === value
  )
    ? value
    : 'featured'
}

export function sortProducts(products, sortOption) {
  const sortedProducts = [...products]

  switch (sortOption) {
    case 'price-asc':
      return sortedProducts.sort(
        (a, b) => a.priceCents - b.priceCents
      )

    case 'price-desc':
      return sortedProducts.sort(
        (a, b) => b.priceCents - a.priceCents
      )

    case 'name-asc':
      return sortedProducts.sort(
        (a, b) => a.name.localeCompare(b.name)
      )

    case 'name-desc':
      return sortedProducts.sort(
        (a, b) => b.name.localeCompare(a.name)
      )

    case 'featured':
    default:
      return sortedProducts.sort(
        (a, b) => Number(b.featured) - Number(a.featured)
      )
  }
}
