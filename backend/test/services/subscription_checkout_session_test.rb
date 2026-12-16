require "test_helper"

class SubscriptionCheckoutSessionTest < ActiveSupport::TestCase
  class FakeStripeClient
    attr_reader :received_parameters, :received_options

    def v1
      self
    end

    def checkout
      self
    end

    def sessions
      self
    end

    def create(parameters, options)
      @received_parameters = parameters
      @received_options = options

      {
        id: "cs_test_example",
        url: "https://checkout.stripe.com/example",
        livemode: false
      }
    end
  end

  setup do
    @subscription = subscriptions(:pending_subscription)
    @client = FakeStripeClient.new

    @original_frontend_url = ENV["CHECKOUT_FRONTEND_URL"]

    ENV["CHECKOUT_FRONTEND_URL"] =
      "http://127.0.0.1:5173/shopping-cart"
  end

  teardown do
    ENV["CHECKOUT_FRONTEND_URL"] = @original_frontend_url
  end

  test "creates a subscription checkout session" do
    session = create_session

    assert_equal "cs_test_example", session[:id]
    assert_equal false, session[:livemode]
  end

  test "returns the hosted checkout URL" do
    session = create_session

    assert_equal "https://checkout.stripe.com/example",
                 session[:url]
  end

  test "uses subscription mode" do
    assert_equal "subscription", session_parameters[:mode]
  end

  test "restricts payment methods to cards" do
    parameters = session_parameters

    assert_equal [ "card" ],
                 parameters[:allowed_payment_method_types]

    refute parameters.key?(:payment_method_types)
  end

  test "uses the authoritative subscription price" do
    assert_equal [
      {
        price: @subscription.stripe_price_id,
        quantity: 1
      }
    ], session_parameters[:line_items]
  end

  test "disables promotion codes and automatic tax" do
    parameters = session_parameters

    assert_equal false, parameters[:allow_promotion_codes]
    assert_equal false, parameters[:automatic_tax][:enabled]
  end

  test "includes the subscription public reference" do
    assert_equal @subscription.public_id,
                 session_parameters[:client_reference_id]
  end

  test "includes subscription metadata on the checkout session" do
    assert_equal(
      { subscription_public_id: @subscription.public_id },
      session_parameters[:metadata]
    )
  end

  test "includes metadata on the Stripe subscription" do
    assert_equal(
      { subscription_public_id: @subscription.public_id },
      session_parameters[:subscription_data][:metadata]
    )
  end

  test "generates the membership success URL" do
    assert_equal(
      "http://127.0.0.1:5173/shopping-cart/membership/success?session_id={CHECKOUT_SESSION_ID}&subscription_id=#{@subscription.public_id}",
      session_parameters[:success_url]
    )
  end

  test "generates the membership cancellation URL" do
    assert_equal(
      "http://127.0.0.1:5173/shopping-cart/membership?checkout=cancelled&subscription_id=#{@subscription.public_id}",
      session_parameters[:cancel_url]
    )
  end

  test "normalizes the frontend URL trailing slash" do
    ENV["CHECKOUT_FRONTEND_URL"] =
      "http://127.0.0.1:5173/shopping-cart/"

    assert_equal(
      "http://127.0.0.1:5173/shopping-cart/membership?checkout=cancelled&subscription_id=#{@subscription.public_id}",
      session_parameters[:cancel_url]
    )
  end

  test "uses a stable subscription idempotency key" do
    create_session

    expected_key =
      "checkout-subscription-#{@subscription.public_id}"

    assert_equal expected_key,
                 @client.received_options[:idempotency_key]

    create_session

    assert_equal expected_key,
                 @client.received_options[:idempotency_key]
  end

  test "does not send the access token digest to Stripe" do
    refute_includes session_parameters.inspect,
                    @subscription.access_token_digest
  end

  test "rejects an unpersisted subscription" do
    @subscription = Subscription.new

    assert_raises(
      SubscriptionCheckoutSession::InvalidSubscriptionError
    ) do
      create_session
    end

    assert_nil @client.received_parameters
  end

  test "rejects a completed subscription checkout" do
    @subscription = subscriptions(:active_subscription)

    assert_raises(
      SubscriptionCheckoutSession::InvalidSubscriptionError
    ) do
      create_session
    end
  end

  test "rejects a subscription with an existing checkout session" do
    @subscription.update!(
      stripe_session_id: "cs_test_existing"
    )

    assert_raises(
      SubscriptionCheckoutSession::InvalidSubscriptionError
    ) do
      create_session
    end
  end

  test "rejects an empty frontend URL" do
    ENV["CHECKOUT_FRONTEND_URL"] = ""

    assert_raises(ArgumentError) do
      create_session
    end
  end

  private

  def create_session
    SubscriptionCheckoutSession.new(
      @subscription,
      client: @client
    ).create
  end

  def session_parameters
    create_session
    @client.received_parameters
  end
end
