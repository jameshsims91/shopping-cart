require "uri"

class SubscriptionPortalSession
  class Error < StandardError; end
  class NotEligibleError < Error; end
  class ConfigurationError < Error; end
  class VerificationError < Error; end

  MANAGEABLE_STATUSES = %w[
    active
    past_due
    unpaid
    canceled
    paused
  ].freeze

  def initialize(subscription, client: StripeGateway.client, env: ENV)
    @subscription = subscription
    @client = client
    @env = env
  end

  def create
    validate_local_subscription!
    validate_remote_subscription!
    validate_customer_scope!
    validate_configuration!

    session = @client.v1.billing_portal.sessions.create(
      {
        customer: @subscription.stripe_customer_id,
        configuration: configuration_id,
        return_url: return_url
      }
    )

    validate_session!(session)

    session[:url]
  end

  private

  def validate_local_subscription!
    unless @subscription.persisted? &&
           @subscription.checkout_status == "completed" &&
           @subscription.stripe_customer_id.present? &&
           @subscription.stripe_subscription_id.present?
      raise NotEligibleError, "Subscription is not eligible for portal access."
    end
  end

  def validate_remote_subscription!
    remote = @client.v1.subscriptions.retrieve(
      @subscription.stripe_subscription_id
    )

    metadata = remote[:metadata]
    items = remote[:items]
    item_data = items&.[](:data)

    unless remote[:livemode] == false &&
           remote[:id] == @subscription.stripe_subscription_id &&
           remote[:customer] == @subscription.stripe_customer_id &&
           metadata&.[](:subscription_public_id) == @subscription.public_id &&
           MANAGEABLE_STATUSES.include?(remote[:status]) &&
           items&.[](:has_more) == false &&
           item_data&.size == 1
      raise VerificationError, "Stripe subscription verification failed."
    end

    item = item_data.first

    unless item[:price]&.[](:id) == @subscription.stripe_price_id &&
           item[:quantity] == 1
      raise VerificationError, "Stripe subscription plan verification failed."
    end
  end

  def validate_customer_scope!
    subscriptions = @client.v1.subscriptions.list(
      {
        customer: @subscription.stripe_customer_id,
        status: "all",
        limit: 2
      }
    )

    records = subscriptions[:data]

    unless subscriptions[:has_more] == false &&
           records&.size == 1 &&
           records.first[:id] == @subscription.stripe_subscription_id
      raise VerificationError, "Stripe customer subscription scope could not be verified."
    end
  end

  def configuration_id
    value = @env.fetch(
      "STRIPE_BILLING_PORTAL_CONFIGURATION_ID",
      ""
    ).strip

    unless value.match?(/\Abpc_[a-zA-Z0-9]+\z/)
      raise ConfigurationError, "Invalid Customer Portal configuration."
    end

    value
  end

  def validate_configuration!
    configuration = @client.v1.billing_portal.configurations.retrieve(
      configuration_id
    )

    features = configuration[:features]
    cancellation = features&.[](:subscription_cancel)

    unless configuration[:id] == configuration_id &&
           configuration[:livemode] == false &&
           configuration[:active] == true &&
           features&.[](:invoice_history)&.[](:enabled) == true &&
           features&.[](:payment_method_update)&.[](:enabled) == true &&
           cancellation&.[](:enabled) == true &&
           cancellation&.[](:mode) == "at_period_end" &&
           cancellation&.[](:proration_behavior) == "none" &&
           features&.[](:subscription_update)&.[](:enabled) == false &&
           features&.[](:customer_update)&.[](:enabled) == false &&
           configuration[:login_page]&.[](:enabled) == false
      raise ConfigurationError, "Customer Portal configuration verification failed."
    end
  end

  def return_url
    base = @env.fetch(
      "CHECKOUT_FRONTEND_URL",
      ""
    ).strip.delete_suffix("/")

    uri = URI.parse(base)

    local_http =
      uri.scheme == "http" &&
      %w[localhost 127.0.0.1].include?(uri.host)

    unless uri.is_a?(URI::HTTP) &&
           uri.host.present? &&
           (uri.scheme == "https" || local_http) &&
           uri.userinfo.nil? &&
           uri.query.nil? &&
           uri.fragment.nil?
      raise ConfigurationError, "Invalid frontend return URL."
    end

    "#{base}/membership?portal=returned"
  rescue URI::InvalidURIError
    raise ConfigurationError, "Invalid frontend return URL."
  end

  def validate_session!(session)
    unless session[:livemode] == false &&
           session[:customer] == @subscription.stripe_customer_id &&
           session[:configuration] == configuration_id &&
           session[:return_url] == return_url &&
           valid_portal_url?(session[:url])
      raise VerificationError, "Customer Portal session verification failed."
    end
  end

  def valid_portal_url?(value)
    return false unless value.is_a?(String)

    uri = URI.parse(value)

    uri.is_a?(URI::HTTPS) &&
      uri.host == "billing.stripe.com" &&
      uri.port == 443 &&
      uri.userinfo.nil?
  rescue URI::InvalidURIError
    false
  end
end
