require "test_helper"

class SubscriptionCheckoutTest < ActiveSupport::TestCase
  class FakePlan
    attr_accessor :error

    def fetch
      raise error if error

      {
        price_id: "price_example",
        amount_cents: 999,
        currency: "usd",
        billing_interval: "month",
        interval_count: 1
      }
    end
  end

  class FakeStripeClient
    attr_accessor :error
    attr_reader :response, :received_parameters

    def initialize
      @response = {
        object: "checkout.session",
        id: "cs_test_example",
        url: "https://checkout.stripe.com/example",
        livemode: false,
        mode: "subscription",
        status: "open",
        payment_status: "unpaid",
        amount_total: 999,
        currency: "usd"
      }
    end

    def v1
      self
    end

    def checkout
      self
    end

    def sessions
      self
    end

    def create(parameters, _options)
      raise error if error

      @received_parameters = parameters

      {
        client_reference_id: parameters[:client_reference_id],
        metadata: parameters[:metadata]
      }.merge(@response)
    end
  end

  setup do
    @original_frontend_url = ENV["CHECKOUT_FRONTEND_URL"]

    ENV["CHECKOUT_FRONTEND_URL"] =
      "http://127.0.0.1:5173/shopping-cart"

    @plan = FakePlan.new
    @client = FakeStripeClient.new

    @checkout = SubscriptionCheckout.new(
      client: @client,
      plan: @plan
    )
  end

  teardown do
    ENV["CHECKOUT_FRONTEND_URL"] = @original_frontend_url
  end

  test "persists a pending subscription" do
    assert_difference("Subscription.count", 1) do
      @checkout.create_checkout
    end

    assert @checkout.subscription.persisted?
    assert_equal "pending", @checkout.subscription.checkout_status
    assert_nil @checkout.subscription.stripe_status
  end

  test "persists authoritative plan attributes" do
    @checkout.create_checkout

    subscription = @checkout.subscription.reload

    assert_equal 999, subscription.amount_cents
    assert_equal "usd", subscription.currency
    assert_equal "month", subscription.billing_interval
    assert_equal 1, subscription.interval_count
    assert_equal "price_example", subscription.stripe_price_id
  end

  test "does not create a one time order" do
    assert_no_difference("Order.count") do
      @checkout.create_checkout
    end
  end

  test "generates an authorized subscription access token" do
    @checkout.create_checkout

    assert SubscriptionAccessToken.valid?(@checkout.access_token)

    assert @checkout.subscription.reload.authorize_access?(
      @checkout.access_token
    )

    assert_not_equal @checkout.access_token,
                     @checkout.subscription.access_token_digest
  end

  test "saves the Stripe checkout session identifier" do
    @checkout.create_checkout

    assert_equal "cs_test_example",
                 @checkout.subscription.reload.stripe_session_id
  end

  test "returns the hosted session" do
    session = @checkout.create_checkout

    assert_equal "https://checkout.stripe.com/example",
                 session[:url]
  end

  test "rejects a live checkout session" do
    @client.response[:livemode] = true

    assert_invalid_session
  end

  test "rejects a malformed checkout session identifier" do
    @client.response[:id] = "invalid"

    assert_invalid_session
  end

  test "rejects an incorrect checkout mode" do
    @client.response[:mode] = "payment"

    assert_invalid_session
  end

  test "rejects a checkout session that is not open" do
    @client.response[:status] = "expired"

    assert_invalid_session
  end

  test "rejects an unexpected payment status" do
    @client.response[:payment_status] = "paid"

    assert_invalid_session
  end

  test "rejects an incorrect checkout amount" do
    @client.response[:amount_total] = 1999

    assert_invalid_session
  end

  test "rejects an incorrect checkout currency" do
    @client.response[:currency] = "eur"

    assert_invalid_session
  end

  test "rejects an incorrect client reference" do
    @client.response[:client_reference_id] = "incorrect"

    assert_invalid_session
  end

  test "rejects missing or incorrect metadata" do
    @client.response[:metadata] = nil

    assert_invalid_session
  end

  test "rejects an untrusted checkout URL" do
    @client.response[:url] = "https://example.com/checkout"

    assert_invalid_session
  end

  test "preserves pending subscription after Stripe failure" do
    @client.error = Stripe::APIConnectionError.new(
      "Simulated connection failure"
    )

    assert_difference("Subscription.count", 1) do
      assert_raises(Stripe::APIConnectionError) do
        @checkout.create_checkout
      end
    end

    assert_equal "pending", @checkout.subscription.reload.checkout_status
    assert_nil @checkout.subscription.stripe_session_id
  end

  test "does not create a subscription when plan validation fails" do
    @plan.error = SubscriptionPlan::InvalidPlanError.new(
      "Invalid subscription plan"
    )

    assert_no_difference("Subscription.count") do
      assert_raises(SubscriptionPlan::InvalidPlanError) do
        @checkout.create_checkout
      end
    end
  end

  test "rejects repeated checkout on the same service instance" do
    @checkout.create_checkout

    assert_no_difference("Subscription.count") do
      assert_raises(SubscriptionCheckout::InvalidSessionError) do
        @checkout.create_checkout
      end
    end
  end

  private

  def assert_invalid_session
    assert_raises(SubscriptionCheckout::InvalidSessionError) do
      @checkout.create_checkout
    end

    assert_equal "pending", @checkout.subscription.reload.checkout_status
    assert_nil @checkout.subscription.stripe_session_id
  end
end
