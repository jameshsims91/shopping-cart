module Api
  class OrdersController < ApplicationController
    PUBLIC_ID_PATTERN = /\A[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\z/i

    def show
      response.headers["Cache-Control"] = "no-store"

      token = access_token

      unless token && valid_public_id?
        return render_order_not_found
      end

      order = Order.find_by(
        public_id: params[:public_id]
      )

      unless order && order.authorize_access?(token)
        return render_order_not_found
      end

      render json: serialize_order(order),
             status: :ok
    end

    private

    def access_token
      authorization = request.headers["Authorization"]

      match = authorization.to_s.match(
        /\ABearer ([0-9a-f]{64})\z/i
      )

      return unless match

      token = match[1]

      token if OrderAccessToken.valid?(token)
    end

    def valid_public_id?
      PUBLIC_ID_PATTERN.match?(
        params[:public_id].to_s
      )
    end

    def render_order_not_found
      render json: {
        error: "Order not found"
      }, status: :not_found
    end

    def serialize_order(order)
      {
        public_id: order.public_id,
        status: order.status,
        total_cents: order.total_cents,
        currency: order.currency,
        items: order.order_items.order(:id).map do |item|
          {
            product_name: item.product_name,
            quantity: item.quantity,
            unit_price_cents: item.unit_price_cents,
            subtotal_cents: item.subtotal_cents
          }
        end
      }
    end
  end
end
