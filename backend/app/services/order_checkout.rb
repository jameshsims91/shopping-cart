class OrderCheckout
  class InvalidSessionError < StandardError; end
  attr_reader :order, :access_token

  def initialize(cart, client: nil)
    @cart = cart
    @client = client
  end

  def create_order
    @access_token = OrderAccessToken.generate

    @order = Order.transaction(requires_new: true) do
      order = Order.create!(
        status: "pending",
        total_cents: @cart.total_cents,
        currency: "usd",
        access_token_digest: OrderAccessToken.digest(@access_token)
      )

      @cart.items.each do |item|
        order.order_items.create!(
          product_id: item.fetch(:product_id),
          product_name: item.fetch(:name),
          quantity: item.fetch(:quantity),
          unit_price_cents: item.fetch(:unit_amount),
          subtotal_cents: item.fetch(:subtotal_cents)
        )
      end

      order
    end
  end

  def create_checkout
    order = create_order

    session = CheckoutSession.new(
      @cart,
      order: order,
      client: @client || StripeGateway.client
    ).create

    validate_session!(session, order)

    order.update!(
      stripe_session_id: session.id
    )

    session
  end

  private

  def validate_session!(session, order)
    unless session.livemode == false &&
           session.id.to_s.match?(/\Acs_test_[a-zA-Z0-9]+\z/) &&
           session.amount_total == order.total_cents &&
           session.currency == order.currency
      raise InvalidSessionError,
            "Checkout session does not match the order"
    end
  end
end
