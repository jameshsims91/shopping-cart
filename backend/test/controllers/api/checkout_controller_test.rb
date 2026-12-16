require "test_helper"

class Api::CheckoutControllerTest < ActionDispatch::IntegrationTest
  class FakeOrderStripeClient
    Session = Struct.new(
      :id,
      :url,
      :livemode,
      :amount_total,
      :currency,
      keyword_init: true
    )

    def v1
      self
    end

    def checkout
      self
    end

    def sessions
      self
    end

    def create(parameters, _options = {})
      total = parameters.fetch(:line_items).sum do |item|
        item.fetch(:price_data).fetch(:unit_amount) *
          item.fetch(:quantity)
      end

      Session.new(
        id: "cs_test_controllerorder",
        url: "https://checkout.stripe.com/example",
        livemode: false,
        amount_total: total,
        currency: "usd"
      )
    end
  end

  setup do
    @keyboard = products(:keyboard)
    @desk_mat = products(:desk_mat)
    @archived_product = products(:archived_product)

    @checkout_url = "https://checkout.stripe.com/example"
  end

  test "creates a checkout session for a valid cart" do
    with_fake_checkout do
      post api_checkout_url, params: valid_cart, as: :json

      assert_response :created
      assert_equal "application/json", response.media_type
      assert_equal @checkout_url,
                   response.parsed_body["checkout_url"]
    end
  end

  test "calculates prices using the database" do
    with_fake_checkout do
      post api_checkout_url, params: valid_cart, as: :json

      assert_response :created
      assert_equal 29497, @received_cart.total_cents
    end
  end

  test "ignores customer supplied prices" do
    with_fake_checkout do
      post api_checkout_url, params: {
        items: [
          {
            product_id: @keyboard.id,
            quantity: 2,
            price_cents: 1,
            unit_amount: 1
          }
        ]
      }, as: :json

      assert_response :created
      assert_equal 25998, @received_cart.total_cents
    end
  end

  test "rejects an empty cart" do
    post api_checkout_url, params: {
      items: []
    }, as: :json

    assert_response 422
    assert_equal "Cart must contain at least one item",
                 response.parsed_body["error"]
  end

  test "rejects missing cart items" do
    post api_checkout_url, params: {}, as: :json

    assert_response 422
  end

  test "rejects cart items that are not an array" do
    post api_checkout_url, params: {
      items: { product_id: @keyboard.id, quantity: 1 }
    }, as: :json

    assert_response 422
  end

  test "rejects invalid cart entries" do
    post api_checkout_url, params: {
      items: [ "invalid-item" ]
    }, as: :json

    assert_response 422
  end

  test "rejects invalid quantities" do
    post api_checkout_url, params: {
      items: [
        { product_id: @keyboard.id, quantity: 0 }
      ]
    }, as: :json

    assert_response 422
    assert_equal "Invalid product quantity",
                 response.parsed_body["error"]
  end

  test "rejects inactive products" do
    post api_checkout_url, params: {
      items: [
        { product_id: @archived_product.id, quantity: 1 }
      ]
    }, as: :json

    assert_response 422
    assert_equal "Product is unavailable",
                 response.parsed_body["error"]
  end

  test "rejects nonexistent products" do
    post api_checkout_url, params: {
      items: [
        { product_id: Product.maximum(:id) + 1, quantity: 1 }
      ]
    }, as: :json

    assert_response 422
    assert_equal "Product is unavailable",
                 response.parsed_body["error"]
  end

  test "handles Stripe failures without exposing internal details" do
    with_fake_checkout(
      error: Stripe::APIConnectionError.new("Internal Stripe details")
    ) do
      post api_checkout_url, params: valid_cart, as: :json

      assert_response :bad_gateway
      assert_equal(
        "Unable to create checkout session. Please try again.",
        response.parsed_body["error"]
      )

      refute_includes response.body, "Internal Stripe details"
    end
  end

  test "handles missing checkout configuration safely" do
    with_fake_checkout(
      error: KeyError.new("Missing internal configuration")
    ) do
      post api_checkout_url, params: valid_cart, as: :json

      assert_response :internal_server_error
      assert_equal "Checkout is currently unavailable.",
                   response.parsed_body["error"]

      refute_includes response.body, "Missing internal configuration"
    end
  end

  test "allows checkout requests from the approved frontend" do
    with_fake_checkout do
      post api_checkout_url,
           params: valid_cart,
           headers: {
             "Origin" => "http://127.0.0.1:5173"
           },
           as: :json

      assert_response :created
      assert_equal "http://127.0.0.1:5173",
                   response.headers["Access-Control-Allow-Origin"]
    end
  end

  test "allows checkout CORS preflight requests" do
    options api_checkout_url, headers: {
      "Origin" => "http://127.0.0.1:5173",
      "Access-Control-Request-Method" => "POST",
      "Access-Control-Request-Headers" => "content-type"
    }

    assert_response :success

    assert_equal "http://127.0.0.1:5173",
                 response.headers["Access-Control-Allow-Origin"]

    assert_includes(
      response.headers["Access-Control-Allow-Methods"],
      "POST"
    )
  end

  test "does not expose CORS access to an unapproved origin" do
    with_fake_checkout do
      post api_checkout_url,
           params: valid_cart,
           headers: {
             "Origin" => "https://example.com"
           },
           as: :json

      assert_nil response.headers["Access-Control-Allow-Origin"]
    end
  end

    test "persists an order and its items during checkout" do
    with_fake_stripe_gateway do
      assert_difference("Order.count", 1) do
        assert_difference("OrderItem.count", 2) do
          post api_checkout_url,
               params: valid_cart,
               as: :json
        end
      end

      assert_response :created

      order = Order.find_by!(
        stripe_session_id: "cs_test_controllerorder"
      )

      assert_equal "pending", order.status
      assert_equal 29497, order.total_cents
      assert_equal 2, order.order_items.count

      assert_equal @checkout_url,
                   response.parsed_body["checkout_url"]
    end
  end

  test "does not persist orders for invalid carts" do
    assert_no_difference([
      "Order.count",
      "OrderItem.count"
    ]) do
      post api_checkout_url,
           params: { items: [] },
           as: :json
    end

    assert_response 422
  end

  test "persists authoritative prices during checkout" do
    with_fake_stripe_gateway do
      post api_checkout_url, params: {
        items: [
          {
            product_id: @keyboard.id,
            quantity: 2,
            price_cents: 1,
            unit_amount: 1
          }
        ]
      }, as: :json

      assert_response :created

      order = Order.find_by!(
        stripe_session_id: "cs_test_controllerorder"
      )

      assert_equal 25998, order.total_cents
      assert_equal 12999,
                   order.order_items.first.unit_price_cents
    end
  end

  test "handles invalid Stripe sessions safely" do
    with_fake_checkout(
      error: OrderCheckout::InvalidSessionError.new(
        "Internal session mismatch"
      )
    ) do
      post api_checkout_url,
           params: valid_cart,
           as: :json

      assert_response :bad_gateway

      refute_includes response.body,
                      "Internal session mismatch"
    end
  end

  test "handles order persistence failures safely" do
    with_fake_checkout(
      error: ActiveRecord::RecordInvalid.new(
        Order.new
      )
    ) do
      post api_checkout_url,
           params: valid_cart,
           as: :json

      assert_response :internal_server_error

      assert_equal(
        "Unable to save your order. Please try again.",
        response.parsed_body["error"]
      )
    end
  end

    test "returns guest order access credentials" do
    with_fake_stripe_gateway do
      post api_checkout_url,
           params: valid_cart,
           as: :json

      assert_response :created

      body = response.parsed_body

      order = Order.find_by!(
        public_id: body.fetch("order_public_id")
      )

      assert OrderAccessToken.valid?(
        body.fetch("access_token")
      )

      assert order.authorize_access?(
        body.fetch("access_token")
      )
    end
  end

  test "returns only approved checkout response attributes" do
    with_fake_stripe_gateway do
      post api_checkout_url,
           params: valid_cart,
           as: :json

      assert_response :created

      assert_equal(
        %w[access_token checkout_url order_public_id],
        response.parsed_body.keys.sort
      )
    end
  end

  test "does not expose the stored token digest" do
    with_fake_stripe_gateway do
      post api_checkout_url,
           params: valid_cart,
           as: :json

      assert_response :created

      order = Order.find_by!(
        public_id: response.parsed_body["order_public_id"]
      )

      refute_includes response.body,
                      order.access_token_digest
    end
  end

  test "prevents caching checkout credentials" do
    with_fake_stripe_gateway do
      post api_checkout_url,
           params: valid_cart,
           as: :json

      assert_response :created

      assert_includes response.headers["Cache-Control"],
                      "no-store"
    end
  end

  test "allows retrieving an order with issued credentials" do
    with_fake_stripe_gateway do
      post api_checkout_url,
           params: valid_cart,
           as: :json

      assert_response :created

      credentials = response.parsed_body

      get api_order_url(
        public_id: credentials.fetch("order_public_id")
      ),
          headers: {
            "Authorization" =>
              "Bearer #{credentials.fetch('access_token')}"
          },
          as: :json

      assert_response :ok

      body = response.parsed_body

      assert_equal "pending", body["status"]
      assert_equal 29497, body["total_cents"]
      assert_equal 2, body["items"].length
    end
  end

  test "rejects retrieving a new order without credentials" do
    with_fake_stripe_gateway do
      post api_checkout_url,
           params: valid_cart,
           as: :json

      assert_response :created

      public_id = response.parsed_body.fetch(
        "order_public_id"
      )

      get api_order_url(public_id: public_id),
          as: :json

      assert_response :not_found

      assert_equal(
        { "error" => "Order not found" },
        response.parsed_body
      )
    end
  end

  private

  def valid_cart
    {
      items: [
        { product_id: @keyboard.id, quantity: 2 },
        { product_id: @desk_mat.id, quantity: 1 }
      ]
    }
  end

  def with_fake_checkout(error: nil)
    controller_class = Api::CheckoutController

    original_method = controller_class.instance_method(
      :create_checkout_session
    )

    test_case = self
    checkout_url = @checkout_url

    controller_class.define_method(:create_checkout_session) do |cart|
      test_case.instance_variable_set(:@received_cart, cart)

      raise error if error

      {
        checkout_url: checkout_url,
        order_public_id: "11111111-1111-4111-8111-111111111111",
        access_token: "a" * 64
      }
    end

    controller_class.send(:private, :create_checkout_session)

    yield
  ensure
    controller_class.define_method(
      :create_checkout_session,
      original_method
    )

    controller_class.send(:private, :create_checkout_session)
  end

  def with_fake_stripe_gateway
    original_method = StripeGateway.method(:client)

    client = FakeOrderStripeClient.new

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
