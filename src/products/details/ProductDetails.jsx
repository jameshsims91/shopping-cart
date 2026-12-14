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
    return <ProductDetailsState state="loading" />
  }

  if (error) {
    return (
      <ProductDetailsState
        state="error"
        onRetry={retry}
      />
    )
  }

  if (notFound) {
    return <ProductDetailsState state="not-found" />
  }

  return (
    <ProductDetailsContent
      key={product.id}
      product={product}
    />
  )
}

export default ProductDetails
