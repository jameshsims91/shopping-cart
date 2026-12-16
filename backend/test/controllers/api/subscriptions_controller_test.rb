require "test_helper"

class Api::SubscriptionsControllerTest < ActionDispatch::IntegrationTest
  class FakeResource
    def initialize(record)
      @record = record
    end

    def retrieve(_id)
      @record
    end
  end

  class FakeStripeClient
    attr_accessor :error
    attr_reader :prices, :products, :response_overrides

    def initialize
      @prices = FakeResource.new(
        Stripe::StripeObject.construct_from({
          id: "price_example",
          livemode: false,
          active: true,
          type: "recurring",
          unit_amount: 999,
          currency: "usd",
          billing_scheme: "per_unit",
          recurring: {
            interval: "month",
            interval_count: 1,
            usage_type: "licensed"
          },
          product: "prod_example"
        })
      )

      @products = FakeResource.new(
        Stripe::StripeObject.construct_from({
          id: "prod_example",
          livemode: false,
          active: true,
          name: "STACK / SUPPLY PLUS"
        })
      )

      @response_overrides = {}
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

      {
        object: "checkout.session",
        id: "cs_test_controllersubscription",
        url: "https://checkout.stripe.com/example",
        livemode: false,
        mode: "subscription",
        status: "open",
        payment_status: "unpaid",
        amount_total: 999,
        currency: "usd",
        client_reference_id: parameters[:client_reference_id],
        metadata: parameters[:metadata]
      }.merge(response_overrides)
    end
  end

  setup do
    @original_price_id = ENV["STRIPE_SUBSCRIPTION_PRICE_ID"]
    @original_frontend_url = ENV["CHECKOUT_FRONTEND_URL"]

    ENV["STRIPE_SUBSCRIPTION_PRICE_ID"] = "price_example"

    ENV["CHECKOUT_FRONTEND_URL"] =
      "http://127.0.0.1:5173/shopping-cart"

    @client = FakeStripeClient.new
  end

  teardown do
    ENV["STRIPE_SUBSCRIPTION_PRICE_ID"] = @original_price_id
    ENV["CHECKOUT_FRONTEND_URL"] = @original_frontend_url
  end

  test "creates a subscription checkout session" do
    with_fake_stripe_gateway do
      post api_subscription_checkout_url,
           params: {},
           as: :json

      assert_response :created

      assert_equal "https://checkout.stripe.com/example",
                   response.parsed_body["checkout_url"]
    end
  end

  test "persists a pending subscription" do
    with_fake_stripe_gateway do
      assert_difference("Subscription.count", 1) do
        post api_subscription_checkout_url,
             params: {},
             as: :json
      end

      assert_response :created
      assert_equal "pending", created_subscription.checkout_status
      assert_nil created_subscription.stripe_status
    end
  end

  test "does not create orders or order items" do
    with_fake_stripe_gateway do
      assert_no_difference([ "Order.count", "OrderItem.count" ]) do
        post api_subscription_checkout_url,
             params: {},
             as: :json
      end

      assert_response :created
    end
  end

  test "ignores client supplied pricing and billing configuration" do
    with_fake_stripe_gateway do
      post api_subscription_checkout_url,
           params: {
             amount_cents: 1,
             price_id: "price_manipulated",
             currency: "eur",
             billing_interval: "year",
             quantity: 100
           },
           as: :json

      assert_response :created

      subscription = created_subscription

      assert_equal 999, subscription.amount_cents
      assert_equal "price_example", subscription.stripe_price_id
      assert_equal "usd", subscription.currency
      assert_equal "month", subscription.billing_interval
      assert_equal 1, subscription.interval_count
    end
  end

  test "returns authorized guest access credentials" do
    with_fake_stripe_gateway do
      post api_subscription_checkout_url,
           params: {},
           as: :json

      assert_response :created

      token = response.parsed_body.fetch("access_token")

      assert SubscriptionAccessToken.valid?(token)
      assert created_subscription.authorize_access?(token)
    end
  end

  test "returns only approved checkout response fields" do
    with_fake_stripe_gateway do
      post api_subscription_checkout_url,
           params: {},
           as: :json

      assert_response :created

      assert_equal(
        %w[access_token checkout_url subscription_public_id],
        response.parsed_body.keys.sort
      )

      refute_includes response.body,
                      created_subscription.access_token_digest
    end
  end

  test "prevents caching checkout credentials" do
    with_fake_stripe_gateway do
      post api_subscription_checkout_url,
           params: {},
           as: :json

      assert_response :created
      assert_includes response.headers["Cache-Control"], "no-store"
    end
  end

  test "handles missing subscription configuration" do
    ENV["STRIPE_SUBSCRIPTION_PRICE_ID"] = ""

    with_fake_stripe_gateway do
      assert_no_difference("Subscription.count") do
        post api_subscription_checkout_url,
             params: {},
             as: :json
      end

      assert_response :service_unavailable

      assert_equal(
        "Subscription checkout is currently unavailable.",
        response.parsed_body["error"]
      )
    end
  end

  test "handles Stripe failures without exposing internal details" do
    @client.error = Stripe::APIConnectionError.new(
      "Internal Stripe details"
    )

    with_fake_stripe_gateway do
      post api_subscription_checkout_url,
           params: {},
           as: :json

      assert_response :bad_gateway

      refute_includes response.body, "Internal Stripe details"

      assert_equal(
        "Unable to create subscription checkout. Please try again.",
        response.parsed_body["error"]
      )
    end
  end

  test "handles invalid Stripe session responses" do
    @client.response_overrides[:amount_total] = 1999

    with_fake_stripe_gateway do
      post api_subscription_checkout_url,
           params: {},
           as: :json

      assert_response :bad_gateway

      refute_includes response.body,
                      "Checkout session does not match the subscription"
    end
  end

  test "allows requests from the approved frontend" do
    with_fake_stripe_gateway do
      post api_subscription_checkout_url,
           params: {},
           headers: {
             "Origin" => "http://127.0.0.1:5173"
           },
           as: :json

      assert_response :created

      assert_equal "http://127.0.0.1:5173",
                   response.headers["Access-Control-Allow-Origin"]
    end
  end

  test "allows subscription checkout CORS preflight" do
    options api_subscription_checkout_url, headers: {
      "Origin" => "http://127.0.0.1:5173",
      "Access-Control-Request-Method" => "POST",
      "Access-Control-Request-Headers" => "content-type"
    }

    assert_response :success

    assert_equal "http://127.0.0.1:5173",
                 response.headers["Access-Control-Allow-Origin"]

    assert_includes response.headers["Access-Control-Allow-Methods"],
                    "POST"
  end

  test "does not expose CORS access to unapproved origins" do
    with_fake_stripe_gateway do
      post api_subscription_checkout_url,
           params: {},
           headers: {
             "Origin" => "https://example.com"
           },
           as: :json

      assert_nil response.headers["Access-Control-Allow-Origin"]
    end
  end

  test "retrieves a new subscription with issued credentials" do
    with_fake_stripe_gateway do
      post api_subscription_checkout_url,
           params: {},
           as: :json

      assert_response :created

      credentials = response.parsed_body

      get api_subscription_url(
        public_id: credentials.fetch("subscription_public_id")
      ), headers: {
        "Authorization" =>
          "Bearer #{credentials.fetch('access_token')}"
      }

      assert_response :ok

      assert_equal "pending",
                   response.parsed_body["checkout_status"]

      assert_equal 999,
                   response.parsed_body["amount_cents"]
    end
  end

  private

  def created_subscription
    Subscription.find_by!(
      public_id: response.parsed_body.fetch("subscription_public_id")
    )
  end

  def with_fake_stripe_gateway
    original_method = StripeGateway.method(:client)
    client = @client

    StripeGateway.define_singleton_method(:client) do
      client
    end

    yield
  ensure
    StripeGateway.define_singleton_method(
      :client,
      original_method
    )
  end
end
