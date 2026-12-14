module Api
  class CheckoutController < ApplicationController
    def create
      cart = CheckoutCart.new(cart_items)

      session = create_checkout_session(cart)

      render json: {
        checkout_url: session.url
      }, status: :created
    rescue CheckoutCart::InvalidCartError => error
      render json: {
        error: error.message
      }, status: 422
    rescue Stripe::StripeError => error
      Rails.logger.error(
        "Stripe checkout failed: #{error.class}"
      )

      render json: {
        error: "Unable to create checkout session. Please try again."
      }, status: :bad_gateway
    rescue KeyError, ArgumentError => error
      Rails.logger.error(
        "Checkout configuration error: #{error.class}"
      )

      render json: {
        error: "Checkout is currently unavailable."
      }, status: :internal_server_error
    end

    private

    def cart_items
      items = params[:items]

      unless items.is_a?(Array)
        raise CheckoutCart::InvalidCartError,
              "Cart must contain at least one item"
      end

      items.map do |item|
        unless item.is_a?(ActionController::Parameters)
          raise CheckoutCart::InvalidCartError,
                "Invalid cart item"
        end

        item.permit(:product_id, :quantity).to_h
      end
    end

    def create_checkout_session(cart)
      CheckoutSession.new(cart).create
    end
  end
end
