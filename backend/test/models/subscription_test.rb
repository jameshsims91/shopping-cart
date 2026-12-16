require "test_helper"

class SubscriptionTest < ActiveSupport::TestCase
  setup do
    @token = SubscriptionAccessToken.generate

    @subscription = Subscription.new(
      amount_cents: 999,
      stripe_price_id: "price_example",
      access_token_digest: SubscriptionAccessToken.digest(@token)
    )
  end

  test "is valid with required attributes" do
    assert @subscription.valid?
  end

  test "assigns correct subscription defaults" do
    assert_equal "pending", @subscription.checkout_status
    assert_nil @subscription.stripe_status
    assert_equal "usd", @subscription.currency
    assert_equal "month", @subscription.billing_interval
    assert_equal 1, @subscription.interval_count
    assert_equal false, @subscription.cancel_at_period_end
  end

  test "generates a public UUID" do
    @subscription.save!

    assert_match(
      /\A[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\z/,
      @subscription.reload.public_id
    )
  end

  test "generates different public identifiers" do
    @subscription.save!

    another_subscription = Subscription.create!(
      amount_cents: 999,
      stripe_price_id: "price_example",
      access_token_digest: SubscriptionAccessToken.digest(
        SubscriptionAccessToken.generate
      )
    )

    assert_not_equal @subscription.public_id,
                     another_subscription.public_id
  end

  test "rejects duplicate public identifiers" do
    @subscription.public_id =
      subscriptions(:pending_subscription).public_id

    assert_not @subscription.valid?
    assert @subscription.errors[:public_id].any?
  end

  test "accepts supported checkout statuses" do
    assign_stripe_details

    Subscription::CHECKOUT_STATUSES.each do |status|
      @subscription.checkout_status = status

      assert @subscription.valid?,
             "#{status} should be valid"
    end
  end

  test "rejects unsupported checkout statuses" do
    @subscription.checkout_status = "unknown"

    assert_not @subscription.valid?
    assert @subscription.errors[:checkout_status].any?
  end

  test "accepts supported Stripe statuses" do
    assign_stripe_details

    Subscription::STRIPE_STATUSES.each do |status|
      @subscription.stripe_status = status

      assert @subscription.valid?,
             "#{status} should be valid"
    end
  end

  test "rejects unsupported Stripe statuses" do
    assign_stripe_details
    @subscription.stripe_status = "unknown"

    assert_not @subscription.valid?
    assert @subscription.errors[:stripe_status].any?
  end

  test "requires Stripe identifiers when Stripe status is present" do
    @subscription.stripe_status = "active"

    assert_not @subscription.valid?
    assert @subscription.errors[:stripe_customer_id].any?
    assert @subscription.errors[:stripe_subscription_id].any?
  end

  test "requires Stripe details for completed checkout" do
    @subscription.checkout_status = "completed"

    assert_not @subscription.valid?
    assert @subscription.errors[:stripe_session_id].any?
    assert @subscription.errors[:stripe_customer_id].any?
    assert @subscription.errors[:stripe_subscription_id].any?
    assert @subscription.errors[:stripe_status].any?
  end

  test "accepts a completed checkout with Stripe details" do
    assign_stripe_details
    @subscription.checkout_status = "completed"

    assert @subscription.valid?
  end

  test "rejects invalid recurring amounts" do
    [ nil, 0, -999, 10.5 ].each do |amount|
      @subscription.amount_cents = amount

      assert_not @subscription.valid?
      assert @subscription.errors[:amount_cents].any?
    end
  end

  test "rejects unsupported currencies and billing intervals" do
    @subscription.currency = "eur"
    @subscription.billing_interval = "year"
    @subscription.interval_count = 2

    assert_not @subscription.valid?
    assert @subscription.errors[:currency].any?
    assert @subscription.errors[:billing_interval].any?
    assert @subscription.errors[:interval_count].any?
  end

  test "rejects invalid Stripe price identifiers" do
    [ nil, "", "invalid", "prod_example" ].each do |price_id|
      @subscription.stripe_price_id = price_id

      assert_not @subscription.valid?
      assert @subscription.errors[:stripe_price_id].any?
    end
  end

  test "rejects malformed Stripe identifiers" do
    @subscription.stripe_customer_id = "invalid"
    @subscription.stripe_subscription_id = "invalid"
    @subscription.stripe_session_id = "cs_live_example"

    assert_not @subscription.valid?
    assert @subscription.errors[:stripe_customer_id].any?
    assert @subscription.errors[:stripe_subscription_id].any?
    assert @subscription.errors[:stripe_session_id].any?
  end

  test "allows missing Stripe identifiers before checkout" do
    assert_nil @subscription.stripe_customer_id
    assert_nil @subscription.stripe_subscription_id
    assert_nil @subscription.stripe_session_id
    assert @subscription.valid?
  end

  test "rejects duplicate Stripe session identifiers" do
    @subscription.stripe_session_id =
      subscriptions(:active_subscription).stripe_session_id

    assert_not @subscription.valid?
    assert @subscription.errors[:stripe_session_id].any?
  end

  test "rejects duplicate Stripe subscription identifiers" do
    @subscription.stripe_subscription_id =
      subscriptions(:active_subscription).stripe_subscription_id

    assert_not @subscription.valid?
    assert @subscription.errors[:stripe_subscription_id].any?
  end

  test "allows subscriptions to share a Stripe customer identifier" do
    @subscription.stripe_customer_id =
      subscriptions(:active_subscription).stripe_customer_id

    assert @subscription.valid?
  end

  test "rejects missing or malformed access token digests" do
    [ nil, "", "invalid", "a" * 63 ].each do |digest|
      @subscription.access_token_digest = digest

      assert_not @subscription.valid?
      assert @subscription.errors[:access_token_digest].any?
    end
  end

  test "authorizes the correct token after persistence" do
    @subscription.save!
    subscription = @subscription.reload

    assert subscription.authorize_access?(@token)
    assert_not subscription.authorize_access?(nil)
    assert_not subscription.authorize_access?("invalid")
    assert_not_equal @token, subscription.access_token_digest
  end

  test "rejects a token belonging to another subscription" do
    another_token = SubscriptionAccessToken.generate

    another_subscription = Subscription.create!(
      amount_cents: 999,
      stripe_price_id: "price_example",
      access_token_digest: SubscriptionAccessToken.digest(another_token)
    )

    assert_not @subscription.authorize_access?(another_token)
    assert_not another_subscription.authorize_access?(@token)
  end

  test "accepts a valid billing period" do
    @subscription.current_period_start = Time.current
    @subscription.current_period_end =
      @subscription.current_period_start + 1.month

    assert @subscription.valid?
  end

  test "requires both billing period timestamps" do
    @subscription.current_period_start = Time.current

    assert_not @subscription.valid?

    @subscription.current_period_start = nil
    @subscription.current_period_end = Time.current

    assert_not @subscription.valid?
  end

  test "rejects reversed or equal billing period timestamps" do
    @subscription.current_period_start = Time.current

    @subscription.current_period_end =
      @subscription.current_period_start - 1.day

    assert_not @subscription.valid?

    @subscription.current_period_end =
      @subscription.current_period_start

    assert_not @subscription.valid?
  end

  test "allows a billing period to be absent before activation" do
    assert_nil @subscription.current_period_start
    assert_nil @subscription.current_period_end
    assert @subscription.valid?
  end

  test "requires a cancellation preference" do
    @subscription.cancel_at_period_end = nil

    assert_not @subscription.valid?

    @subscription.cancel_at_period_end = true

    assert @subscription.valid?
  end

  private

  def assign_stripe_details
    @subscription.assign_attributes(
      stripe_customer_id: "cus_example",
      stripe_subscription_id: "sub_example",
      stripe_session_id: "cs_test_example",
      stripe_status: "active"
    )
  end
end
