require "test_helper"

class OrderTest < ActiveSupport::TestCase
  setup do
    @order = Order.new(total_cents: 29497)
  end

  test "is valid with required attributes" do
    assert @order.valid?
  end

  test "defaults to pending status" do
    assert_equal "pending", @order.status
  end

  test "defaults to usd currency" do
    assert_equal "usd", @order.currency
  end

  test "generates a public UUID" do
    @order.save!

    assert_match(
      /\A[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\z/,
      @order.public_id
    )
  end

  test "generates different public identifiers" do
    @order.save!

    another_order = Order.create!(total_cents: 12999)

    assert_not_equal @order.public_id,
                     another_order.public_id
  end

  test "rejects duplicate public identifiers" do
    @order.public_id = orders(:pending_order).public_id

    assert_not @order.valid?
    assert @order.errors[:public_id].any?
  end

  test "requires a total" do
    @order.total_cents = nil

    assert_not @order.valid?
    assert @order.errors[:total_cents].any?
  end

  test "rejects zero totals" do
    @order.total_cents = 0

    assert_not @order.valid?
  end

  test "rejects negative totals" do
    @order.total_cents = -100

    assert_not @order.valid?
  end

  test "rejects fractional cent totals" do
    @order.total_cents = 10.5

    assert_not @order.valid?
  end

  test "accepts supported statuses" do
    Order::STATUSES.each do |status|
      @order.status = status

      assert @order.valid?,
             "#{status} should be valid"
    end
  end

  test "rejects unsupported statuses" do
    @order.status = "unknown"

    assert_not @order.valid?
    assert @order.errors[:status].any?
  end

  test "rejects unsupported currencies" do
    @order.currency = "eur"

    assert_not @order.valid?
    assert @order.errors[:currency].any?
  end

  test "allows a missing Stripe session identifier" do
    @order.stripe_session_id = nil

    assert @order.valid?
  end

  test "accepts a sandbox Stripe session identifier" do
    @order.stripe_session_id = "cs_test_example"

    assert @order.valid?
  end

  test "rejects a live Stripe session identifier" do
    @order.stripe_session_id = "cs_live_example"

    assert_not @order.valid?
  end

  test "rejects malformed Stripe session identifiers" do
    @order.stripe_session_id = "invalid_session"

    assert_not @order.valid?
  end

  test "rejects duplicate Stripe session identifiers" do
    @order.stripe_session_id =
      orders(:paid_order).stripe_session_id

    assert_not @order.valid?
    assert @order.errors[:stripe_session_id].any?
  end

  test "persists the total in integer cents" do
    @order.save!

    assert_equal 29497, @order.reload.total_cents
  end

  test "persists an order without a checkout session" do
    @order.save!

    assert @order.persisted?
    assert_nil @order.reload.stripe_session_id
    assert_equal "pending", @order.status
  end

    test "has many order items" do
    order = orders(:pending_order)

    assert_equal 2, order.order_items.count

    assert_includes order.order_items,
                    order_items(:pending_keyboard)

    assert_includes order.order_items,
                    order_items(:pending_desk_mat)
  end

  test "order item subtotals match fixture order total" do
    order = orders(:pending_order)

    assert_equal order.total_cents,
                 order.order_items.sum(:subtotal_cents)
  end

  test "restricts deletion when order items exist" do
    order = orders(:pending_order)

    assert_not order.destroy
    assert Order.exists?(order.id)
  end

    test "authorizes the correct access token" do
    token = OrderAccessToken.generate

    @order.access_token_digest =
      OrderAccessToken.digest(token)

    @order.save!

    assert @order.reload.authorize_access?(token)
  end

  test "rejects an incorrect access token" do
    @order.access_token_digest =
      OrderAccessToken.digest(
        OrderAccessToken.generate
      )

    assert_not @order.authorize_access?(
      OrderAccessToken.generate
    )
  end

  test "rejects access to orders without a token digest" do
    @order.access_token_digest = nil

    assert_not @order.authorize_access?(
      OrderAccessToken.generate
    )
  end

  test "rejects a malformed access token digest" do
    @order.access_token_digest = "invalid"

    assert_not @order.valid?

    assert @order.errors[:access_token_digest].any?
  end

  test "does not store the original access token" do
    token = OrderAccessToken.generate

    @order.access_token_digest =
      OrderAccessToken.digest(token)

    @order.save!

    assert_not_equal token,
                     @order.reload.access_token_digest
  end
end
