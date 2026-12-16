require "test_helper"
require "openssl"

class Api::SubscriptionWebhooksControllerTest <
  ActionDispatch::IntegrationTest
  class FakeStripeClient
    attr_accessor :failure
    attr_reader :requested_ids

    def initialize(subscription, session)
      @subscription = subscription
      @session = session
      @requested_ids = []
    end

    def v1
      self
    end

    def subscriptions
      self
    end

    def checkout
      self
    end

    def sessions
      self
    end

    def retrieve(identifier)
      @requested_ids << identifier

      raise failure if failure

      response = if identifier.start_with?("cs_test_")
        @session
      else
        @subscription
      end

      Stripe::StripeObject.construct_from(response)
    end
  end

  setup do
    @previous_secret = ENV["STRIPE_WEBHOOK_SECRET"]
    @secret = "test-subscription-webhook-signing-secret"

    ENV["STRIPE_WEBHOOK_SECRET"] = @secret

    @subscription = Subscription.create!(
      amount_cents: 999,
      stripe_price_id: "price_example",
      stripe_session_id: "cs_test_membershipwebhook",
      access_token_digest: "a" * 64
    )

    @session = {
      object: "checkout.session",
      id: @subscription.stripe_session_id,
      livemode: false,
      mode: "subscription",
      status: "complete",
      payment_status: "paid",
      amount_total: 999,
      currency: "usd",
      customer: "cus_example",
      subscription: "sub_example",
      client_reference_id: @subscription.public_id,
      metadata: {
        subscription_public_id: @subscription.public_id
      }
    }

    @remote_subscription = {
      object: "subscription",
      id: "sub_example",
      customer: "cus_example",
      currency: "usd",
      livemode: false,
      status: "active",
      cancel_at_period_end: false,
      metadata: {
        subscription_public_id: @subscription.public_id
      },
      items: {
        has_more: false,
        data: [
          {
            quantity: 1,
            current_period_start: Time.current.to_i,
            current_period_end: 1.month.from_now.to_i,
            price: {
              id: "price_example",
              livemode: false,
              unit_amount: 999,
              currency: "usd",
              type: "recurring",
              recurring: {
                interval: "month",
                interval_count: 1
              }
            }
          }
        ]
      }
    }

    @client = FakeStripeClient.new(
      @remote_subscription,
      @session
    )

    @original_client_method = StripeGateway.method(:client)

    client = @client

    StripeGateway.define_singleton_method(:client) do
      client
    end
  end

  teardown do
    ENV["STRIPE_WEBHOOK_SECRET"] = @previous_secret

    StripeGateway.define_singleton_method(
      :client,
      @original_client_method
    )
  end

  test "processes a completed subscription checkout" do
    assert_no_difference("Order.count") do
      assert_difference("StripeWebhookEvent.count", 1) do
        post_event(checkout_payload)
      end
    end

    assert_response :ok

    assert_equal "completed", @subscription.reload.checkout_status
    assert_equal "active", @subscription.stripe_status
    assert_equal "sub_example", @subscription.stripe_subscription_id
  end

  test "processes an expired subscription checkout" do
    @session[:status] = "expired"
    @session[:payment_status] = "unpaid"
    @session[:customer] = nil
    @session[:subscription] = nil

    post_event(
      checkout_payload(type: "checkout.session.expired")
    )

    assert_response :ok

    assert_equal "expired", @subscription.reload.checkout_status
    assert_nil @subscription.stripe_status
  end

  test "acknowledges duplicate subscription checkout events" do
    post_event(checkout_payload)

    assert_response :ok

    assert_no_difference("StripeWebhookEvent.count") do
      post_event(checkout_payload)
    end

    assert_response :ok

    assert_equal 1, @client.requested_ids.length
  end

  test "processes a successful recurring invoice" do
    complete_checkout

    assert_difference("StripeWebhookEvent.count", 1) do
      post_event(
        lifecycle_payload("invoice.paid")
      )
    end

    assert_response :ok
    assert_equal "active", @subscription.reload.stripe_status
  end

  test "processes a failed recurring invoice" do
    complete_checkout

    @remote_subscription[:status] = "past_due"

    post_event(
      lifecycle_payload("invoice.payment_failed")
    )

    assert_response :ok
    assert_equal "past_due", @subscription.reload.stripe_status
  end

  test "processes subscription creation before checkout completion event" do
    post_event(
      lifecycle_payload("customer.subscription.created")
    )

    assert_response :ok

    assert_equal "completed", @subscription.reload.checkout_status
    assert_equal "active", @subscription.stripe_status
  end

  test "processes a subscription update" do
    complete_checkout

    @remote_subscription[:cancel_at_period_end] = true

    post_event(
      lifecycle_payload("customer.subscription.updated")
    )

    assert_response :ok
    assert @subscription.reload.cancel_at_period_end
  end

  test "processes subscription cancellation" do
    complete_checkout

    @remote_subscription[:status] = "canceled"

    post_event(
      lifecycle_payload("customer.subscription.deleted")
    )

    assert_response :ok
    assert_equal "canceled", @subscription.reload.stripe_status
  end

  test "rejects an invalid subscription webhook signature" do
    payload = checkout_payload

    assert_no_difference("StripeWebhookEvent.count") do
      post_event(
        payload,
        signature: sign_payload(
          payload,
          secret: "incorrect-secret"
        )
      )
    end

    assert_response :bad_request

    assert_equal "pending", @subscription.reload.checkout_status
    assert_empty @client.requested_ids
  end

  test "rejects live mode subscription events" do
    post_event(
      checkout_payload(livemode: true)
    )

    assert_response :bad_request

    assert_equal "pending", @subscription.reload.checkout_status
  end

  test "rejects mismatched subscription payment amounts" do
    @session[:amount_total] = 1

    assert_no_difference("StripeWebhookEvent.count") do
      post_event(checkout_payload)
    end

    assert_response :bad_request

    assert_equal "pending", @subscription.reload.checkout_status
  end

  test "allows subscription webhook retry after checkout is ready" do
    @subscription.update!(stripe_session_id: nil)

    assert_no_difference("StripeWebhookEvent.count") do
      post_event(checkout_payload)
    end

    assert_response :service_unavailable

    @subscription.update!(
      stripe_session_id: @session[:id]
    )

    assert_difference("StripeWebhookEvent.count", 1) do
      post_event(checkout_payload)
    end

    assert_response :ok

    assert_equal "completed", @subscription.reload.checkout_status
  end

  test "ignores invoices unrelated to subscriptions" do
    payload = event_payload(
      type: "invoice.paid",
      event_id: "evt_unrelatedinvoice",
      object: {
        object: "invoice",
        livemode: false,
        parent: nil
      }
    )

    assert_no_difference("StripeWebhookEvent.count") do
      post_event(payload)
    end

    assert_response :ok
    assert_empty @client.requested_ids
  end

  test "handles a temporary Stripe API failure" do
    @client.failure = Stripe::APIConnectionError.new(
      "Simulated Stripe connection failure"
    )

    assert_no_difference("StripeWebhookEvent.count") do
      post_event(checkout_payload)
    end

    assert_response :service_unavailable
    assert_equal "pending", @subscription.reload.checkout_status

    @client.failure = nil

    assert_difference("StripeWebhookEvent.count", 1) do
      post_event(checkout_payload)
    end

    assert_response :ok
    assert_equal "completed", @subscription.reload.checkout_status
  end

  test "rejects an unsupported Checkout Session mode" do
    @session[:mode] = "setup"

    assert_no_difference("StripeWebhookEvent.count") do
      post_event(checkout_payload)
    end

    assert_response :bad_request
  end

  test "rejects malformed Checkout Session event data" do
    payload = event_payload(
      type: "checkout.session.completed",
      event_id: "evt_malformedcheckout",
      object: nil
    )

    assert_no_difference("StripeWebhookEvent.count") do
      post_event(payload)
    end

    assert_response :bad_request
  end

  private

  def complete_checkout
    post_event(checkout_payload)

    assert_response :ok
  end

  def checkout_payload(
    type: "checkout.session.completed",
    livemode: false
  )
    event_payload(
      type: type,
      event_id: "evt_membershipcheckout",
      object: @session,
      livemode: livemode
    )
  end

  def lifecycle_payload(type)
    object = if type.start_with?("invoice.")
      {
        object: "invoice",
        id: "in_example",
        livemode: false,
        customer: "cus_example",
        parent: {
          type: "subscription_details",
          subscription_details: {
            subscription: "sub_example",
            metadata: {
              subscription_public_id: @subscription.public_id
            }
          }
        }
      }
    else
      {
        object: "subscription",
        id: "sub_example",
        customer: "cus_example",
        livemode: false,
        metadata: {
          subscription_public_id: @subscription.public_id
        }
      }
    end

    event_payload(
      type: type,
      event_id: "evt_membershiplifecycle",
      object: object
    )
  end

  def event_payload(
    type:,
    event_id:,
    object:,
    livemode: false
  )
    {
      id: event_id,
      object: "event",
      type: type,
      livemode: livemode,
      data: {
        object: object
      }
    }.to_json
  end

  def sign_payload(payload, secret: @secret)
    timestamp = Time.current.to_i

    digest = OpenSSL::HMAC.hexdigest(
      "SHA256",
      secret,
      "#{timestamp}.#{payload}"
    )

    "t=#{timestamp},v1=#{digest}"
  end

  def post_event(payload, signature: sign_payload(payload))
    post api_stripe_webhook_url,
         params: payload,
         headers: {
           "CONTENT_TYPE" => "application/json",
           "Stripe-Signature" => signature
         }
  end
end
