require "test_helper"

class Api::OrdersControllerTest < ActionDispatch::IntegrationTest
  setup do
    @order = orders(:pending_order)
    @other_order = orders(:paid_order)

    @token = OrderAccessToken.generate
    @other_token = OrderAccessToken.generate

    @order.update!(
      access_token_digest: OrderAccessToken.digest(@token)
    )

    @other_order.update!(
      access_token_digest: OrderAccessToken.digest(@other_token)
    )
  end

  test "returns an authorized order" do
    get api_order_url(public_id: @order.public_id),
        headers: authorization_headers(@token),
        as: :json

    assert_response :ok
    assert_equal "application/json", response.media_type

    body = response.parsed_body

    assert_equal @order.public_id, body["public_id"]
    assert_equal "pending", body["status"]
    assert_equal 29497, body["total_cents"]
    assert_equal "usd", body["currency"]
  end

  test "returns associated order items" do
    get api_order_url(public_id: @order.public_id),
        headers: authorization_headers(@token),
        as: :json

    assert_response :ok

    items = response.parsed_body["items"]

    assert_equal 2, items.length

    keyboard = items.find do |item|
      item["product_name"] == "Type 75 Mechanical Keyboard"
    end

    assert_equal 2, keyboard["quantity"]
    assert_equal 12999, keyboard["unit_price_cents"]
    assert_equal 25998, keyboard["subtotal_cents"]
  end

  test "returns historical product information" do
    products(:keyboard).update!(
      name: "Updated Keyboard",
      price_cents: 14999
    )

    get api_order_url(public_id: @order.public_id),
        headers: authorization_headers(@token),
        as: :json

    assert_response :ok

    keyboard = response.parsed_body["items"].find do |item|
      item["product_name"] == "Type 75 Mechanical Keyboard"
    end

    assert keyboard.present?
    assert_equal 12999, keyboard["unit_price_cents"]
  end

  test "does not expose private order attributes" do
    get api_order_url(public_id: @order.public_id),
        headers: authorization_headers(@token),
        as: :json

    assert_response :ok

    body = response.parsed_body

    assert_equal(
      %w[currency items public_id status total_cents],
      body.keys.sort
    )

    body["items"].each do |item|
      assert_equal(
        %w[product_name quantity subtotal_cents unit_price_cents],
        item.keys.sort
      )
    end

    refute_includes response.body, @token
    refute_includes response.body, @order.access_token_digest
  end

  test "rejects a missing access token" do
    get api_order_url(public_id: @order.public_id),
        as: :json

    assert_order_not_found
  end

  test "rejects an incorrect access token" do
    get api_order_url(public_id: @order.public_id),
        headers: authorization_headers(
          OrderAccessToken.generate
        ),
        as: :json

    assert_order_not_found
  end

  test "rejects a malformed access token" do
    get api_order_url(public_id: @order.public_id),
        headers: authorization_headers("invalid"),
        as: :json

    assert_order_not_found
  end

  test "rejects unsupported authorization schemes" do
    get api_order_url(public_id: @order.public_id),
        headers: {
          "Authorization" => "Basic #{@token}"
        },
        as: :json

    assert_order_not_found
  end

  test "rejects access to another customers order" do
    get api_order_url(public_id: @other_order.public_id),
        headers: authorization_headers(@token),
        as: :json

    assert_order_not_found
  end

  test "rejects nonexistent orders" do
    get api_order_url(public_id: SecureRandom.uuid),
        headers: authorization_headers(@token),
        as: :json

    assert_order_not_found
  end

  test "rejects malformed public identifiers" do
    get api_order_url(public_id: "invalid"),
        headers: authorization_headers(@token),
        as: :json

    assert_order_not_found
  end

  test "rejects orders without access token digests" do
    @order.update!(access_token_digest: nil)

    get api_order_url(public_id: @order.public_id),
        headers: authorization_headers(@token),
        as: :json

    assert_order_not_found
  end

  test "prevents caching authorized order responses" do
    get api_order_url(public_id: @order.public_id),
        headers: authorization_headers(@token),
        as: :json

    assert_response :ok

    assert_includes response.headers["Cache-Control"],
                    "no-store"
  end

  test "allows authorization header in CORS preflight" do
    options api_order_url(public_id: @order.public_id),
            headers: {
              "Origin" => "http://127.0.0.1:5173",
              "Access-Control-Request-Method" => "GET",
              "Access-Control-Request-Headers" => "authorization"
            }

    assert_response :success

    assert_equal "http://127.0.0.1:5173",
                 response.headers["Access-Control-Allow-Origin"]

    assert_includes(
      response.headers["Access-Control-Allow-Headers"].to_s.downcase,
      "authorization"
    )
  end

  private

  def authorization_headers(token)
    {
      "Authorization" => "Bearer #{token}"
    }
  end

  def assert_order_not_found
    assert_response :not_found

    assert_equal(
      { "error" => "Order not found" },
      response.parsed_body
    )

    assert_includes response.headers["Cache-Control"],
                    "no-store"
  end
end
