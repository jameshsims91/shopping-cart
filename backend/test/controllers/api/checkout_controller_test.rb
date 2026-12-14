require "test_helper"

class Api::CheckoutControllerTest < ActionDispatch::IntegrationTest
  FakeSession = Struct.new(:url)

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

      FakeSession.new(checkout_url)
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
end
