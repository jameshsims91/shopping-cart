require "test_helper"

class CheckoutSessionTest < ActiveSupport::TestCase
  class FakeStripeClient
    attr_reader :received_parameters

    def v1
      self
    end

    def checkout
      self
    end

    def sessions
      self
    end

    def create(parameters)
      @received_parameters = parameters

      {
        id: "cs_test_example",
        url: "https://checkout.stripe.com/example",
        livemode: false
      }
    end
  end

  setup do
    @original_frontend_url = ENV["CHECKOUT_FRONTEND_URL"]

    ENV["CHECKOUT_FRONTEND_URL"] =
      "http://127.0.0.1:5173/shopping-cart"

    @keyboard = products(:keyboard)
    @desk_mat = products(:desk_mat)

    @cart = CheckoutCart.new([
      { product_id: @keyboard.id, quantity: 2 },
      { product_id: @desk_mat.id, quantity: 1 }
    ])

    @client = FakeStripeClient.new
  end

  teardown do
    ENV["CHECKOUT_FRONTEND_URL"] = @original_frontend_url
  end

  test "creates a checkout session using the supplied client" do
    session = CheckoutSession.new(
      @cart,
      client: @client
    ).create

    assert_equal "cs_test_example", session[:id]
    assert_equal false, session[:livemode]
  end

  test "returns the hosted checkout URL" do
    session = CheckoutSession.new(
      @cart,
      client: @client
    ).create

    assert_equal "https://checkout.stripe.com/example",
                 session[:url]
  end

  test "uses one time payment mode" do
    parameters = create_session_parameters

    assert_equal "payment", parameters[:mode]
  end

  test "restricts payment methods to cards" do
    parameters = create_session_parameters

    assert_equal [ "card" ],
                 parameters[:allowed_payment_method_types]

    refute parameters.key?(:payment_method_types)
  end

  test "creates a line item for each product" do
    parameters = create_session_parameters

    assert_equal 2, parameters[:line_items].length
  end

  test "uses USD for all line items" do
    parameters = create_session_parameters

    parameters[:line_items].each do |item|
      assert_equal "usd", item[:price_data][:currency]
    end
  end

  test "uses authoritative database prices" do
    parameters = create_session_parameters

    amounts = parameters[:line_items].map do |item|
      item[:price_data][:unit_amount]
    end

    assert_equal [ 12999, 3499 ], amounts
  end

  test "preserves validated quantities" do
    parameters = create_session_parameters

    quantities = parameters[:line_items].map do |item|
      item[:quantity]
    end

    assert_equal [ 2, 1 ], quantities
  end

  test "preserves product names" do
    parameters = create_session_parameters

    names = parameters[:line_items].map do |item|
      item[:price_data][:product_data][:name]
    end

    assert_equal [ @keyboard.name, @desk_mat.name ], names
  end

  test "includes database product IDs in metadata" do
    parameters = create_session_parameters

    product_ids = parameters[:line_items].map do |item|
      item[:price_data][:product_data][:metadata][:product_id]
    end

    assert_equal [
      @keyboard.id.to_s,
      @desk_mat.id.to_s
    ], product_ids
  end

  test "generates the correct checkout success URL" do
    parameters = create_session_parameters

    assert_equal(
      "http://127.0.0.1:5173/shopping-cart/checkout/success?session_id={CHECKOUT_SESSION_ID}",
      parameters[:success_url]
    )
  end

  test "generates the correct checkout cancellation URL" do
    parameters = create_session_parameters

    assert_equal(
      "http://127.0.0.1:5173/shopping-cart/cart?checkout=cancelled",
      parameters[:cancel_url]
    )
  end

  test "normalizes a trailing slash in the frontend URL" do
    ENV["CHECKOUT_FRONTEND_URL"] =
      "http://127.0.0.1:5173/shopping-cart/"

    parameters = create_session_parameters

    assert_equal(
      "http://127.0.0.1:5173/shopping-cart/cart?checkout=cancelled",
      parameters[:cancel_url]
    )
  end

  test "line item totals match the validated checkout total" do
    parameters = create_session_parameters

    total = parameters[:line_items].sum do |item|
      item[:price_data][:unit_amount] * item[:quantity]
    end

    assert_equal @cart.total_cents, total
    assert_equal 29497, total
  end

  test "ignores manipulated customer supplied prices" do
    cart = CheckoutCart.new([
      {
        product_id: @keyboard.id,
        quantity: 2,
        price_cents: 1
      }
    ])

    CheckoutSession.new(cart, client: @client).create

    item = @client.received_parameters[:line_items].first

    assert_equal 12999, item[:price_data][:unit_amount]
    assert_equal 2, item[:quantity]
  end

  private

  def create_session_parameters
    CheckoutSession.new(
      @cart,
      client: @client
    ).create

    @client.received_parameters
  end
end
