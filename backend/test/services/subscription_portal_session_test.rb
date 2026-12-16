require "test_helper"

class SubscriptionPortalSessionTest < ActiveSupport::TestCase
  class FakeEndpoint
    attr_accessor :retrieved, :listed, :created
    attr_reader :calls

    def initialize
      @calls = []
    end

    def retrieve(id)
      @calls << [ :retrieve, id ]
      Stripe::StripeObject.construct_from(@retrieved)
    end

    def list(parameters)
      @calls << [ :list, parameters ]
      Stripe::StripeObject.construct_from(@listed)
    end

    def create(parameters)
      @calls << [ :create, parameters ]
      Stripe::StripeObject.construct_from(@created)
    end
  end

  BillingPortal = Struct.new(:configurations, :sessions)
  StripeApi = Struct.new(:subscriptions, :billing_portal)
  FakeClient = Struct.new(:v1)

  setup do
    @subscription = Subscription.create!(
      checkout_status: "completed",
      stripe_status: "active",
      amount_cents: 999,
      stripe_price_id: "price_portaltest123",
      stripe_customer_id: "cus_portaltest123",
      stripe_subscription_id: "sub_portaltest123",
      stripe_session_id: "cs_test_portaltest123",
      access_token_digest: "a" * 64,
      current_period_start: Time.current,
      current_period_end: 1.month.from_now
    )

    @env = {
      "STRIPE_BILLING_PORTAL_CONFIGURATION_ID" => "bpc_portaltest123",
      "CHECKOUT_FRONTEND_URL" => "http://127.0.0.1:5173/shopping-cart"
    }

    @subscriptions = FakeEndpoint.new
    @configurations = FakeEndpoint.new
    @sessions = FakeEndpoint.new

    @subscriptions.retrieved = {
      id: @subscription.stripe_subscription_id,
      customer: @subscription.stripe_customer_id,
      livemode: false,
      status: "active",
      metadata: {
        subscription_public_id: @subscription.public_id
      },
      items: {
        has_more: false,
        data: [
          {
            quantity: 1,
            price: {
              id: @subscription.stripe_price_id
            }
          }
        ]
      }
    }

    @subscriptions.listed = {
      has_more: false,
      data: [
        {
          id: @subscription.stripe_subscription_id
        }
      ]
    }

    @configurations.retrieved = {
      id: "bpc_portaltest123",
      active: true,
      livemode: false,
      features: {
        customer_update: {
          enabled: false
        },
        invoice_history: {
          enabled: true
        },
        payment_method_update: {
          enabled: true
        },
        subscription_cancel: {
          enabled: true,
          mode: "at_period_end",
          proration_behavior: "none"
        },
        subscription_update: {
          enabled: false
        }
      },
      login_page: {
        enabled: false
      }
    }

    @sessions.created = {
      id: "bps_portaltest123",
      customer: @subscription.stripe_customer_id,
      configuration: "bpc_portaltest123",
      livemode: false,
      return_url: "http://127.0.0.1:5173/shopping-cart/membership?portal=returned",
      url: "https://billing.stripe.com/p/session/test_example"
    }

    billing_portal = BillingPortal.new(
      @configurations,
      @sessions
    )

    @client = FakeClient.new(
      StripeApi.new(@subscriptions, billing_portal)
    )
  end

  test "returns a verified Customer Portal URL" do
    assert_equal(
      "https://billing.stripe.com/p/session/test_example",
      service.create
    )
  end

  test "uses the customer identifier from the local subscription" do
    service.create

    assert_equal(
      @subscription.stripe_customer_id,
      @sessions.calls.first.last.fetch(:customer)
    )
  end

  test "explicitly uses the configured Customer Portal ID" do
    service.create

    assert_equal(
      "bpc_portaltest123",
      @sessions.calls.first.last.fetch(:configuration)
    )
  end

  test "uses the server configured membership return URL" do
    service.create

    assert_equal(
      "http://127.0.0.1:5173/shopping-cart/membership?portal=returned",
      @sessions.calls.first.last.fetch(:return_url)
    )
  end

  test "rejects a pending local subscription" do
    @subscription.checkout_status = "pending"

    assert_raises(
      SubscriptionPortalSession::NotEligibleError
    ) do
      service.create
    end

    assert_empty @sessions.calls
  end

  test "rejects a missing Stripe customer identifier" do
    @subscription.stripe_customer_id = nil

    assert_raises(
      SubscriptionPortalSession::NotEligibleError
    ) do
      service.create
    end

    assert_empty @sessions.calls
  end

  test "rejects a missing Stripe subscription identifier" do
    @subscription.stripe_subscription_id = nil

    assert_raises(
      SubscriptionPortalSession::NotEligibleError
    ) do
      service.create
    end

    assert_empty @sessions.calls
  end

  test "rejects an unexpected remote customer" do
    @subscriptions.retrieved[:customer] = "cus_different"

    assert_verification_failure
  end

  test "rejects mismatched subscription metadata" do
    @subscriptions.retrieved[:metadata] = {
      subscription_public_id: SecureRandom.uuid
    }

    assert_verification_failure
  end

  test "rejects a live mode Stripe subscription" do
    @subscriptions.retrieved[:livemode] = true

    assert_verification_failure
  end

  test "rejects an unexpected subscription price" do
    @subscriptions.retrieved[:items][:data].first[:price][:id] =
      "price_different"

    assert_verification_failure
  end

  test "rejects an unexpected subscription quantity" do
    @subscriptions.retrieved[:items][:data].first[:quantity] = 2

    assert_verification_failure
  end

  test "rejects a customer with multiple subscriptions" do
    @subscriptions.listed[:data] << {
      id: "sub_different"
    }

    assert_verification_failure
  end

  test "rejects a missing portal configuration identifier" do
    @env.delete("STRIPE_BILLING_PORTAL_CONFIGURATION_ID")

    assert_configuration_failure
  end

  test "rejects an inactive portal configuration" do
    @configurations.retrieved[:active] = false

    assert_configuration_failure
  end

  test "rejects a live mode portal configuration" do
    @configurations.retrieved[:livemode] = true

    assert_configuration_failure
  end

  test "rejects unexpected portal subscription update permissions" do
    @configurations.retrieved[:features][:subscription_update][:enabled] =
      true

    assert_configuration_failure
  end

  test "rejects immediate cancellation configuration" do
    @configurations.retrieved[:features][:subscription_cancel][:mode] =
      "immediately"

    assert_configuration_failure
  end

  test "rejects an invalid frontend return URL" do
    @env["CHECKOUT_FRONTEND_URL"] = "http://example.com"

    assert_configuration_failure
  end

  test "rejects a live mode portal session" do
    @sessions.created[:livemode] = true

    assert_raises(
      SubscriptionPortalSession::VerificationError
    ) do
      service.create
    end
  end

  test "rejects an unexpected portal session customer" do
    @sessions.created[:customer] = "cus_different"

    assert_raises(
      SubscriptionPortalSession::VerificationError
    ) do
      service.create
    end
  end

  test "rejects a portal URL with an unexpected host" do
    @sessions.created[:url] = "https://example.com/portal"

    assert_raises(
      SubscriptionPortalSession::VerificationError
    ) do
      service.create
    end
  end

  test "rejects an insecure portal URL" do
    @sessions.created[:url] =
      "http://billing.stripe.com/p/session/test_example"

    assert_raises(
      SubscriptionPortalSession::VerificationError
    ) do
      service.create
    end
  end

  test "does not change the local subscription when creating a portal session" do
    original_attributes = @subscription.attributes

    service.create

    assert_equal(
      original_attributes,
      @subscription.reload.attributes
    )
  end

  private

  def service
    SubscriptionPortalSession.new(
      @subscription,
      client: @client,
      env: @env
    )
  end

  def assert_verification_failure
    assert_raises(
      SubscriptionPortalSession::VerificationError
    ) do
      service.create
    end

    assert_empty @sessions.calls
  end

  def assert_configuration_failure
    assert_raises(
      SubscriptionPortalSession::ConfigurationError
    ) do
      service.create
    end

    assert_empty @sessions.calls
  end
end
