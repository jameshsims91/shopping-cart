require "test_helper"

class SubscriptionPlanTest < ActiveSupport::TestCase
  Recurring = Struct.new(
    :interval,
    :interval_count,
    :usage_type,
    keyword_init: true
  )

  Price = Struct.new(
    :id,
    :livemode,
    :active,
    :type,
    :unit_amount,
    :currency,
    :billing_scheme,
    :recurring,
    :product,
    keyword_init: true
  )

  ProductRecord = Struct.new(
    :id,
    :livemode,
    :active,
    :name,
    keyword_init: true
  )

  class FakeResource
    attr_reader :requested_id

    def initialize(record)
      @record = record
    end

    def retrieve(id)
      @requested_id = id
      @record
    end
  end

  class FakeStripeClient
    attr_reader :prices, :products

    def initialize(price, product)
      @prices = FakeResource.new(price)
      @products = FakeResource.new(product)
    end

    def v1
      self
    end
  end

  setup do
    @price = Price.new(
      id: "price_example",
      livemode: false,
      active: true,
      type: "recurring",
      unit_amount: 999,
      currency: "usd",
      billing_scheme: "per_unit",
      recurring: Recurring.new(
        interval: "month",
        interval_count: 1,
        usage_type: "licensed"
      ),
      product: "prod_example"
    )

    @product = ProductRecord.new(
      id: "prod_example",
      livemode: false,
      active: true,
      name: "STACK / SUPPLY PLUS"
    )

    @client = FakeStripeClient.new(@price, @product)
  end

  test "returns verified subscription plan attributes" do
    assert_equal({
      price_id: "price_example",
      amount_cents: 999,
      currency: "usd",
      billing_interval: "month",
      interval_count: 1
    }, fetch_plan)
  end

  test "retrieves the configured price and associated product" do
    fetch_plan

    assert_equal "price_example", @client.prices.requested_id
    assert_equal "prod_example", @client.products.requested_id
  end

  test "rejects a missing configured price" do
    assert_raises(SubscriptionPlan::InvalidPlanError) do
      SubscriptionPlan.new(
        client: @client,
        price_id: nil
      ).fetch
    end

    assert_nil @client.prices.requested_id
  end

  test "rejects malformed configured price identifiers" do
    assert_raises(SubscriptionPlan::InvalidPlanError) do
      SubscriptionPlan.new(
        client: @client,
        price_id: "invalid"
      ).fetch
    end

    assert_nil @client.prices.requested_id
  end

  test "rejects a mismatched price identifier" do
    @price.id = "price_other"

    assert_invalid_plan
  end

  test "rejects a live price" do
    @price.livemode = true

    assert_invalid_plan
  end

  test "rejects an inactive price" do
    @price.active = false

    assert_invalid_plan
  end

  test "rejects a one time price" do
    @price.type = "one_time"

    assert_invalid_plan
  end

  test "rejects an incorrect recurring amount" do
    @price.unit_amount = 1999

    assert_invalid_plan
  end

  test "rejects an unsupported currency" do
    @price.currency = "eur"

    assert_invalid_plan
  end

  test "rejects an unsupported billing scheme" do
    @price.billing_scheme = "tiered"

    assert_invalid_plan
  end

  test "rejects missing recurring configuration" do
    @price.recurring = nil

    assert_invalid_plan
  end

  test "rejects an unsupported billing interval" do
    @price.recurring.interval = "year"

    assert_invalid_plan
  end

  test "rejects an incorrect interval count" do
    @price.recurring.interval_count = 3

    assert_invalid_plan
  end

  test "rejects metered recurring prices" do
    @price.recurring.usage_type = "metered"

    assert_invalid_plan
  end

  test "rejects malformed product identifiers" do
    @price.product = "invalid"

    assert_invalid_plan
  end

  test "rejects a mismatched product" do
    @product.id = "prod_other"

    assert_invalid_plan
  end

  test "rejects a live product" do
    @product.livemode = true

    assert_invalid_plan
  end

  test "rejects an inactive product" do
    @product.active = false

    assert_invalid_plan
  end

  test "rejects an incorrect membership product" do
    @product.name = "Other Membership"

    assert_invalid_plan
  end

  private

  def fetch_plan
    SubscriptionPlan.new(
      client: @client,
      price_id: "price_example"
    ).fetch
  end

  def assert_invalid_plan
    assert_raises(SubscriptionPlan::InvalidPlanError) do
      fetch_plan
    end
  end
end
