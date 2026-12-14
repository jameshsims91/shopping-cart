import { useParams } from 'react-router'
import { useProduct } from '../../useProduct'
import ProductDetailsContent from './ProductDetailsContent'
import ProductDetailsState from './ProductDetailsState'

function ProductDetails() {
  const { slug } = useParams()

  const {
    product,
    loading,
    error,
    notFound,
    retry,
  } = useProduct(slug)

  if (loading) {
    return (
      <>
        <title>Loading Product | STACK / SUPPLY</title>
        <ProductDetailsState state="loading" />
      </>
    )
  }

  if (error) {
    return (
      <>
        <title>Unable to Load Product | STACK / SUPPLY</title>

        <ProductDetailsState
          state="error"
          onRetry={retry}
        />
      </>
    )
  }

  if (notFound) {
    return (
      <>
        <title>Product Not Found | STACK / SUPPLY</title>
        <ProductDetailsState state="not-found" />
      </>
    )
  }

  return (
    <>
      <title>{`${product.name} | STACK / SUPPLY`}</title>

      <ProductDetailsContent
        key={product.id}
        product={product}
      />
    </>
  )
}

export default ProductDetails
