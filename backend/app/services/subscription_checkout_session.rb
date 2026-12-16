class SubscriptionCheckoutSession
  class InvalidSubscriptionError < StandardError; end

  def initialize(subscription, client: nil)
    @subscription = subscription
    @client = client
  end

  def create
    validate_subscription!

    client = @client || StripeGateway.client

    client.v1.checkout.sessions.create(
      session_parameters,
      {
        idempotency_key: "checkout-subscription-#{@subscription.public_id}"
      }
    )
  end

  private

  def validate_subscription!
    unless @subscription.persisted? &&
           @subscription.checkout_status == "pending" &&
           @subscription.stripe_session_id.nil?
      raise InvalidSubscriptionError,
            "Subscription is not available for checkout"
    end
  end

  def session_parameters
    {
      mode: "subscription",

      allowed_payment_method_types: [ "card" ],

      line_items: [
        {
          price: @subscription.stripe_price_id,
          quantity: 1
        }
      ],

      allow_promotion_codes: false,

      automatic_tax: {
        enabled: false
      },

      client_reference_id: @subscription.public_id,

      metadata: {
        subscription_public_id: @subscription.public_id
      },

      subscription_data: {
        metadata: {
          subscription_public_id: @subscription.public_id
        }
      },

      success_url: "#{frontend_url}/membership/success?session_id={CHECKOUT_SESSION_ID}&subscription_id=#{@subscription.public_id}",

      cancel_url: "#{frontend_url}/membership?checkout=cancelled&subscription_id=#{@subscription.public_id}"
    }
  end

  def frontend_url
    url = ENV.fetch("CHECKOUT_FRONTEND_URL")
             .strip
             .delete_suffix("/")

    raise ArgumentError, "Frontend URL is missing" if url.empty?

    url
  end
end
