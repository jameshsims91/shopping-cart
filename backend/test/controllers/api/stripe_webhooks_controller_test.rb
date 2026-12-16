require "test_helper"
require "openssl"

class Api::StripeWebhooksControllerTest < ActionDispatch::IntegrationTest
  setup do
    @previous_secret = ENV["STRIPE_WEBHOOK_SECRET"]
    @secret = "test-webhook-signing-secret"

    ENV["STRIPE_WEBHOOK_SECRET"] = @secret

    @order = orders(:pending_order)

    @order.update!(
      stripe_session_id: "cs_test_webhook"
    )
  end

  teardown do
    ENV["STRIPE_WEBHOOK_SECRET"] = @previous_secret
  end

  test "processes a completed checkout event" do
    assert_difference("StripeWebhookEvent.count", 1) do
      post_event(event_payload)
    end

    assert_response :ok

    assert_equal "paid", @order.reload.status

    event = StripeWebhookEvent.find_by!(
      stripe_event_id: "evt_test_webhook"
    )

    assert_equal "checkout.session.completed", event.event_type
    assert_equal @order.stripe_session_id, event.stripe_session_id
  end

  test "processes an expired checkout event" do
    assert_difference("StripeWebhookEvent.count", 1) do
      post_event(
        event_payload(type: "checkout.session.expired")
      )
    end

    assert_response :ok

    assert_equal "expired", @order.reload.status
  end

  test "ignores a valid unsupported event" do
    assert_no_difference("StripeWebhookEvent.count") do
      post_event(
        event_payload(type: "payment_intent.succeeded")
      )
    end

    assert_response :ok
  end

  test "rejects a missing signature" do
    post api_stripe_webhook_url,
         params: event_payload,
         headers: {
           "CONTENT_TYPE" => "application/json"
         }

    assert_response :bad_request
  end

  test "rejects an invalid signature" do
    payload = event_payload

    signature = sign_payload(
      payload,
      secret: "incorrect-signing-secret"
    )

    post_event(payload, signature: signature)

    assert_response :bad_request
  end

  test "rejects a modified payload" do
    original_payload = event_payload
    signature = sign_payload(original_payload)

    modified_payload = original_payload.sub(
      "cs_test_webhook",
      "cs_test_modified"
    )

    post_event(modified_payload, signature: signature)

    assert_response :bad_request
  end

  test "rejects an outdated signature" do
    payload = event_payload

    signature = sign_payload(
      payload,
      timestamp: 10.minutes.ago.to_i
    )

    post_event(payload, signature: signature)

    assert_response :bad_request
  end

  test "rejects a live mode event" do
    post_event(event_payload(livemode: true))

    assert_response :bad_request
  end

  test "rejects an event without a mode" do
    event = JSON.parse(event_payload)
    event.delete("livemode")

    post_event(event.to_json)

    assert_response :bad_request
  end

  test "handles a missing webhook secret" do
    ENV.delete("STRIPE_WEBHOOK_SECRET")

    post_event(event_payload)

    assert_response :service_unavailable
  end

  test "handles a blank webhook secret" do
    ENV["STRIPE_WEBHOOK_SECRET"] = ""

    post_event(event_payload)

    assert_response :service_unavailable
  end

  test "rejects malformed JSON" do
    payload = "{invalid-json"

    post api_stripe_webhook_url,
         params: payload,
         headers: {
           "CONTENT_TYPE" => "text/plain",
           "Stripe-Signature" => sign_payload(payload)
         }

    assert_response :bad_request
  end

  test "acknowledges duplicate events without processing twice" do
    post_event(event_payload)

    assert_response :ok

    assert_no_difference("StripeWebhookEvent.count") do
      post_event(event_payload)
    end

    assert_response :ok
    assert_equal "paid", @order.reload.status
  end

  test "rejects a mismatched payment amount" do
    assert_no_difference("StripeWebhookEvent.count") do
      post_event(
        event_payload(session_overrides: {
          amount_total: 100
        })
      )
    end

    assert_response :bad_request
    assert_equal "pending", @order.reload.status
  end

  test "allows retry after the session association is saved" do
    @order.update!(stripe_session_id: nil)

    assert_no_difference("StripeWebhookEvent.count") do
      post_event(event_payload)
    end

    assert_response :service_unavailable
    assert_equal "pending", @order.reload.status

    @order.update!(
      stripe_session_id: "cs_test_webhook"
    )

    assert_difference("StripeWebhookEvent.count", 1) do
      post_event(event_payload)
    end

    assert_response :ok
    assert_equal "paid", @order.reload.status
  end

  test "does not process an unknown order" do
    assert_no_difference("StripeWebhookEvent.count") do
      post_event(
        event_payload(session_overrides: {
          client_reference_id: "unknown-order",
          metadata: {
            order_public_id: "unknown-order"
          }
        })
      )
    end

    assert_response :service_unavailable
    assert_equal "pending", @order.reload.status
  end

  test "does not downgrade a paid order after expiration" do
    post_event(event_payload)

    assert_response :ok

    assert_difference("StripeWebhookEvent.count", 1) do
      post_event(
        event_payload(
          event_id: "evt_test_lateexpiration",
          type: "checkout.session.expired"
        )
      )
    end

    assert_response :ok
    assert_equal "paid", @order.reload.status
  end

  test "rolls back payment when event persistence fails" do
    failing_callback = lambda do |record|
      raise ActiveRecord::RecordInvalid.new(record)
    end

    StripeWebhookEvent.set_callback(
      :create,
      :before,
      failing_callback
    )

    begin
      assert_no_difference("StripeWebhookEvent.count") do
        post_event(event_payload)
      end

      assert_response :service_unavailable
      assert_equal "pending", @order.reload.status
    ensure
      StripeWebhookEvent.skip_callback(
        :create,
        :before,
        failing_callback
      )
    end

    assert_difference("StripeWebhookEvent.count", 1) do
      post_event(event_payload)
    end

    assert_response :ok
    assert_equal "paid", @order.reload.status
  end

  private

  def event_payload(
    event_id: "evt_test_webhook",
    type: "checkout.session.completed",
    livemode: false,
    session_overrides: {}
  )
    expired = type == "checkout.session.expired"

    session = {
      id: "cs_test_webhook",
      object: "checkout.session",
      livemode: false,
      mode: "payment",
      status: expired ? "expired" : "complete",
      payment_status: expired ? "unpaid" : "paid",
      amount_total: @order.total_cents,
      currency: @order.currency,
      client_reference_id: @order.public_id,
      metadata: {
        order_public_id: @order.public_id
      }
    }.merge(session_overrides)

    {
      id: event_id,
      object: "event",
      type: type,
      livemode: livemode,
      data: {
        object: session
      }
    }.to_json
  end

  def sign_payload(
    payload,
    timestamp: Time.current.to_i,
    secret: @secret
  )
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
