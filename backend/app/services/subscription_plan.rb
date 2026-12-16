class SubscriptionPlan
  class InvalidPlanError < StandardError; end

  NAME = "STACK / SUPPLY PLUS".freeze
  AMOUNT_CENTS = 999
  CURRENCY = "usd".freeze
  BILLING_INTERVAL = "month".freeze
  INTERVAL_COUNT = 1

  def initialize(
    client: nil,
    price_id: ENV.fetch("STRIPE_SUBSCRIPTION_PRICE_ID", "")
  )
    @client = client
    @price_id = price_id.to_s.strip
  end

  def fetch
    validate_price_id!

    client = @client || StripeGateway.client
    price = client.v1.prices.retrieve(@price_id)

    validate_price!(price)

    product = client.v1.products.retrieve(price.product)

    validate_product!(product, price.product)

    {
      price_id: price.id,
      amount_cents: price.unit_amount,
      currency: price.currency,
      billing_interval: price.recurring.interval,
      interval_count: price.recurring.interval_count
    }
  end

  private

  def validate_price_id!
    unless @price_id.match?(/\Aprice_[a-zA-Z0-9]+\z/)
      raise InvalidPlanError, "Subscription Price is not configured"
    end
  end

  def validate_price!(price)
    unless price.id == @price_id &&
           price.livemode == false &&
           price.active == true &&
           price.type == "recurring" &&
           price.unit_amount == AMOUNT_CENTS &&
           price.currency == CURRENCY &&
           price.billing_scheme == "per_unit" &&
           price.recurring&.interval == BILLING_INTERVAL &&
           price.recurring&.interval_count == INTERVAL_COUNT &&
           price.recurring&.usage_type == "licensed" &&
           price.product.to_s.match?(/\Aprod_[a-zA-Z0-9]+\z/)
      raise InvalidPlanError, "Invalid subscription Price"
    end
  end

  def validate_product!(product, expected_product_id)
    unless product.id == expected_product_id &&
           product.livemode == false &&
           product.active == true &&
           product.name == NAME
      raise InvalidPlanError, "Invalid subscription product"
    end
  end
end
