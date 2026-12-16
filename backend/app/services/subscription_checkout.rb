require "uri"

class SubscriptionCheckout
  class InvalidSessionError < StandardError; end

  attr_reader :subscription, :access_token

  def initialize(client: nil, plan: nil)
    @client = client
    @plan = plan
  end

  def create_checkout
    if @subscription
      raise InvalidSessionError,
            "Checkout attempt already started"
    end

    client = @client || StripeGateway.client

    plan = (
      @plan || SubscriptionPlan.new(client: client)
    ).fetch

    create_subscription(plan)

    session = SubscriptionCheckoutSession.new(
      @subscription,
      client: client
    ).create

    validate_session!(session)

    @subscription.update!(
      stripe_session_id: session[:id]
    )

    session
  end

  private

  def create_subscription(plan)
    @access_token = SubscriptionAccessToken.generate

    @subscription = Subscription.create!(
      checkout_status: "pending",
      amount_cents: plan.fetch(:amount_cents),
      currency: plan.fetch(:currency),
      billing_interval: plan.fetch(:billing_interval),
      interval_count: plan.fetch(:interval_count),
      stripe_price_id: plan.fetch(:price_id),
      access_token_digest: SubscriptionAccessToken.digest(
        @access_token
      )
    )
  end

  def validate_session!(session)
    unless session.is_a?(Stripe::StripeObject) ||
           session.is_a?(Hash)
      raise InvalidSessionError, "Invalid Checkout Session"
    end

    metadata = session[:metadata]

    unless session[:object] == "checkout.session" &&
           session[:livemode] == false &&
           session[:id].to_s.match?(/\Acs_test_[a-zA-Z0-9]+\z/) &&
           session[:mode] == "subscription" &&
           session[:status] == "open" &&
           session[:payment_status] == "unpaid" &&
           session[:amount_total] == @subscription.amount_cents &&
           session[:currency] == @subscription.currency &&
           session[:client_reference_id] == @subscription.public_id &&
           valid_metadata?(metadata) &&
           valid_checkout_url?(session[:url])
      raise InvalidSessionError,
            "Checkout session does not match the subscription"
    end
  end

  def valid_metadata?(metadata)
    return false unless metadata.is_a?(Stripe::StripeObject) ||
                        metadata.is_a?(Hash)

    metadata[:subscription_public_id] == @subscription.public_id
  end

  def valid_checkout_url?(url)
    return false unless url.is_a?(String)

    uri = URI.parse(url)

    uri.scheme == "https" &&
      uri.host == "checkout.stripe.com" &&
      uri.port == 443 &&
      uri.userinfo.nil?
  rescue URI::InvalidURIError
    false
  end
end
