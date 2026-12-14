class CheckoutSession
  def initialize(cart, client: StripeGateway.client)
    @cart = cart
    @client = client
  end

  def create
    @client.v1.checkout.sessions.create(
      session_parameters
    )
  end

  private

  def session_parameters
    {
      mode: "payment",
      allowed_payment_method_types: [ "card" ],
      line_items: line_items,
      success_url: "#{frontend_url}/checkout/success?session_id={CHECKOUT_SESSION_ID}",
      cancel_url: "#{frontend_url}/cart?checkout=cancelled"
    }
  end

  def line_items
    @cart.items.map do |item|
      {
        price_data: {
          currency: "usd",
          product_data: {
            name: item.fetch(:name),
            metadata: {
              product_id: item.fetch(:product_id).to_s
            }
          },
          unit_amount: item.fetch(:unit_amount)
        },
        quantity: item.fetch(:quantity)
      }
    end
  end

  def frontend_url
    ENV.fetch("CHECKOUT_FRONTEND_URL")
       .strip
       .delete_suffix("/")
  end
end
