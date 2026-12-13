module Api
  class ProductsController < ApplicationController
    PRODUCT_FIELDS = %i[
      id
      name
      slug
      description
      price_cents
      category
      image_url
      featured
    ].freeze

    def index
      products = Product.active.order(:id)

      if params.key?(:category)
        unless Product::CATEGORIES.include?(params[:category])
          return render json: {
            error: "Invalid product category"
          }, status: :bad_request
        end

        products = products.where(category: params[:category])
      end

      render json: products.as_json(only: PRODUCT_FIELDS)
    end

    def featured
      products = Product.active.featured.order(:id)

      render json: products.as_json(only: PRODUCT_FIELDS)
    end

    def show
      product = Product.active.find_by(slug: params[:slug])

      if product
        render json: product.as_json(only: PRODUCT_FIELDS)
      else
        render json: {
          error: "Product not found"
        }, status: :not_found
      end
    end
  end
end
