require "test_helper"

class OrderCheckoutTest < ActiveSupport::TestCase
  class FakeStripeClient
    FakeSession = Struct.new(
      :id,
      :url,
      :livemode,
      :amount_total,
      :currency,
      keyword_init: true
    )

    attr_reader :parameters, :options

    def initialize(session_overrides = {}, error: nil)
      @session_overrides = session_overrides
      @error = error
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

    def create(parameters, options = {})
      @parameters = parameters
      @options = options

      raise @error if @error

      attributes = {
        id: "cs_test_orderexample",
        url: "https://checkout.stripe.com/example",
        livemode: false,
        amount_total: 29497,
        currency: "usd"
      }

      FakeSession.new(
        **attributes.merge(@session_overrides)
      )
    end
  end

  setup do
    @keyboard = products(:keyboard)
    @desk_mat = products(:desk_mat)

    @cart = CheckoutCart.new([
      {
        product_id: @keyboard.id,
        quantity: 2
      },
      {
        product_id: @desk_mat.id,
        quantity: 1
      }
    ])

    @service = OrderCheckout.new(@cart)
  end

  test "creates one persistent order" do
    assert_difference("Order.count", 1) do
      @service.create_order
    end
  end

  test "creates an order item for each distinct product" do
    assert_difference("OrderItem.count", 2) do
      @service.create_order
    end
  end

  test "returns the persisted order" do
    order = @service.create_order

    assert_instance_of Order, order
    assert order.persisted?
  end

  test "creates an order with pending status" do
    order = @service.create_order

    assert_equal "pending", order.status
  end

  test "creates an order with usd currency" do
    order = @service.create_order

    assert_equal "usd", order.currency
  end

  test "uses the authoritative cart total" do
    order = @service.create_order

    assert_equal 29497, order.total_cents
    assert_equal @cart.total_cents, order.total_cents
  end

  test "generates a public order identifier" do
    order = @service.create_order

    assert order.public_id.present?
  end

  test "initially creates an order without a Stripe session" do
    order = @service.create_order

    assert_nil order.stripe_session_id
  end

  test "associates order items with the saved order" do
    order = @service.create_order

    assert_equal 2, order.order_items.count

    order.order_items.each do |item|
      assert_equal order.id, item.order_id
    end
  end

  test "preserves the keyboard snapshot" do
    order = @service.create_order

    item = order.order_items.find_by!(
      product_id: @keyboard.id
    )

    assert_equal @keyboard.name, item.product_name
    assert_equal 2, item.quantity
    assert_equal 12999, item.unit_price_cents
    assert_equal 25998, item.subtotal_cents
  end

  test "preserves the desk mat snapshot" do
    order = @service.create_order

    item = order.order_items.find_by!(
      product_id: @desk_mat.id
    )

    assert_equal @desk_mat.name, item.product_name
    assert_equal 1, item.quantity
    assert_equal 3499, item.unit_price_cents
    assert_equal 3499, item.subtotal_cents
  end

  test "order total equals the sum of item subtotals" do
    order = @service.create_order

    assert_equal order.total_cents,
                 order.order_items.sum(:subtotal_cents)
  end

  test "does not use client supplied prices" do
    cart = CheckoutCart.new([
      {
        product_id: @keyboard.id,
        quantity: 2,
        price_cents: 1,
        subtotal_cents: 2
      }
    ])

    order = OrderCheckout.new(cart).create_order

    assert_equal 25998, order.total_cents
    assert_equal 12999,
                 order.order_items.first.unit_price_cents
  end

  test "creates one item for duplicate products" do
    cart = CheckoutCart.new([
      {
        product_id: @keyboard.id,
        quantity: 1
      },
      {
        product_id: @keyboard.id,
        quantity: 2
      }
    ])

    order = OrderCheckout.new(cart).create_order

    assert_equal 1, order.order_items.count
    assert_equal 3, order.order_items.first.quantity
    assert_equal 38997, order.total_cents
  end

  test "preserves the order when catalog prices change" do
    order = @service.create_order

    @keyboard.update!(price_cents: 14999)

    assert_equal 29497, order.reload.total_cents

    item = order.order_items.find_by!(
      product_id: @keyboard.id
    )

    assert_equal 12999, item.unit_price_cents
    assert_equal 25998, item.subtotal_cents
  end

  test "rolls back the order when an item cannot be saved" do
    @cart.items.last[:quantity] = 0

    assert_no_difference([
      "Order.count",
      "OrderItem.count"
    ]) do
      assert_raises(ActiveRecord::RecordInvalid) do
        @service.create_order
      end
    end
  end

    test "creates checkout and associates the Stripe session" do
    client = FakeStripeClient.new

    service = OrderCheckout.new(@cart, client: client)

    session = service.create_checkout

    order = Order.find_by!(
      stripe_session_id: session.id
    )

    assert_equal "cs_test_orderexample",
                 order.stripe_session_id

    assert_equal 29497, order.total_cents
    assert_equal 2, order.order_items.count
  end

  test "returns the created Stripe session" do
    client = FakeStripeClient.new

    session = OrderCheckout.new(
      @cart,
      client: client
    ).create_checkout

    assert_equal "cs_test_orderexample", session.id

    assert_equal "https://checkout.stripe.com/example",
                 session.url
  end

  test "includes the order public ID in Stripe metadata" do
    client = FakeStripeClient.new

    OrderCheckout.new(
      @cart,
      client: client
    ).create_checkout

    order = Order.find_by!(
      stripe_session_id: "cs_test_orderexample"
    )

    assert_equal order.public_id,
                 client.parameters[:metadata][:order_public_id]
  end

  test "includes the order client reference ID" do
    client = FakeStripeClient.new

    OrderCheckout.new(
      @cart,
      client: client
    ).create_checkout

    order = Order.find_by!(
      stripe_session_id: "cs_test_orderexample"
    )

    assert_equal order.public_id,
                 client.parameters[:client_reference_id]
  end

  test "uses an order-specific idempotency key" do
    client = FakeStripeClient.new

    OrderCheckout.new(
      @cart,
      client: client
    ).create_checkout

    order = Order.find_by!(
      stripe_session_id: "cs_test_orderexample"
    )

    assert_equal "checkout-order-#{order.public_id}",
                 client.options[:idempotency_key]
  end

  test "keeps the order pending after session creation" do
    client = FakeStripeClient.new

    OrderCheckout.new(
      @cart,
      client: client
    ).create_checkout

    order = Order.find_by!(
      stripe_session_id: "cs_test_orderexample"
    )

    assert_equal "pending", order.status
  end

  test "preserves the pending order when Stripe is unavailable" do
    client = FakeStripeClient.new(
      error: Stripe::APIConnectionError.new(
        "Simulated connection failure"
      )
    )

    service = OrderCheckout.new(@cart, client: client)

    assert_difference("Order.count", 1) do
      assert_difference("OrderItem.count", 2) do
        assert_raises(Stripe::APIConnectionError) do
          service.create_checkout
        end
      end
    end

    order = Order.find_by!(
      public_id: client.parameters[:client_reference_id]
    )

    assert_equal "pending", order.status
    assert_nil order.stripe_session_id
  end

  test "rejects a live mode Stripe session" do
    client = FakeStripeClient.new(
      { livemode: true }
    )

    assert_raises(OrderCheckout::InvalidSessionError) do
      OrderCheckout.new(
        @cart,
        client: client
      ).create_checkout
    end
  end

  test "rejects a mismatched Stripe session amount" do
    client = FakeStripeClient.new(
      { amount_total: 100 }
    )

    assert_raises(OrderCheckout::InvalidSessionError) do
      OrderCheckout.new(
        @cart,
        client: client
      ).create_checkout
    end

    order = Order.find_by!(
      public_id: client.parameters[:client_reference_id]
    )

    assert_nil order.stripe_session_id
    assert_equal "pending", order.status
  end

  test "rejects a mismatched Stripe session currency" do
    client = FakeStripeClient.new(
      { currency: "eur" }
    )

    assert_raises(OrderCheckout::InvalidSessionError) do
      OrderCheckout.new(
        @cart,
        client: client
      ).create_checkout
    end
  end

  test "rejects a malformed Stripe session identifier" do
    client = FakeStripeClient.new(
      { id: "invalid_session" }
    )

    assert_raises(OrderCheckout::InvalidSessionError) do
      OrderCheckout.new(
        @cart,
        client: client
      ).create_checkout
    end
  end

    test "generates a guest access token during order creation" do
    @service.create_order

    assert OrderAccessToken.valid?(
      @service.access_token
    )
  end

  test "stores the access token digest on the order" do
    order = @service.create_order

    assert_equal(
      OrderAccessToken.digest(@service.access_token),
      order.reload.access_token_digest
    )
  end

  test "does not store the original access token" do
    order = @service.create_order

    assert_not_equal @service.access_token,
                     order.reload.access_token_digest
  end

  test "authorizes access using the generated token" do
    order = @service.create_order

    assert order.reload.authorize_access?(
      @service.access_token
    )
  end

  test "generates different tokens for different orders" do
    first_service = OrderCheckout.new(@cart)
    second_service = OrderCheckout.new(@cart)

    first_service.create_order
    second_service.create_order

    assert_not_equal first_service.access_token,
                     second_service.access_token
  end

  test "exposes the associated order after checkout creation" do
    client = FakeStripeClient.new

    service = OrderCheckout.new(
      @cart,
      client: client
    )

    session = service.create_checkout

    assert service.order.persisted?

    assert_equal session.id,
                 service.order.reload.stripe_session_id

    assert service.order.authorize_access?(
      service.access_token
    )
  end

  test "includes the public order identifier in the return URL" do
    client = FakeStripeClient.new

    service = OrderCheckout.new(
      @cart,
      client: client
    )

    service.create_checkout

    assert_includes(
      client.parameters[:success_url],
      "order_id=#{service.order.public_id}"
    )

    assert_includes(
      client.parameters[:success_url],
      "session_id={CHECKOUT_SESSION_ID}"
    )
  end

  test "does not include access credentials in return URLs" do
    client = FakeStripeClient.new

    service = OrderCheckout.new(
      @cart,
      client: client
    )

    service.create_checkout

    refute_includes(
      client.parameters[:success_url],
      service.access_token
    )

    refute_includes(
      client.parameters[:cancel_url],
      service.access_token
    )

    refute_includes(
      client.parameters[:success_url],
      service.order.access_token_digest
    )

    refute_includes(
      client.parameters[:cancel_url],
      service.order.access_token_digest
    )
  end
end
