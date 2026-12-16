require "test_helper"

class Api::SubscriptionRetrievalTest < ActionDispatch::IntegrationTest
  setup do
    @subscription = subscriptions(:active_subscription)
    @token = SubscriptionAccessToken.generate

    @subscription.update!(
      access_token_digest: SubscriptionAccessToken.digest(@token)
    )
  end

  test "retrieves an authorized subscription" do
    get subscription_url, headers: authorization_headers

    assert_response :ok

    body = response.parsed_body

    assert_equal @subscription.public_id, body["public_id"]
    assert_equal "completed", body["checkout_status"]
    assert_equal "active", body["stripe_status"]
    assert_equal 999, body["amount_cents"]
    assert_equal "usd", body["currency"]
    assert_equal "month", body["billing_interval"]
    assert_equal 1, body["interval_count"]
  end

  test "returns only approved subscription response attributes" do
    get subscription_url, headers: authorization_headers

    assert_response :ok

    assert_equal(
      %w[
        amount_cents
        billing_interval
        cancel_at_period_end
        checkout_status
        currency
        current_period_end
        current_period_start
        interval_count
        public_id
        stripe_status
      ],
      response.parsed_body.keys.sort
    )

    refute_includes response.body, @token

    refute_includes response.body,
                    @subscription.access_token_digest
  end

  test "returns billing periods and cancellation preference" do
    get subscription_url, headers: authorization_headers

    assert_response :ok

    assert_equal @subscription.current_period_start.iso8601,
                 response.parsed_body["current_period_start"]

    assert_equal @subscription.current_period_end.iso8601,
                 response.parsed_body["current_period_end"]

    assert_equal false,
                 response.parsed_body["cancel_at_period_end"]
  end

  test "retrieves an authorized pending subscription" do
    pending_subscription = subscriptions(:pending_subscription)

    pending_subscription.update!(
      access_token_digest: SubscriptionAccessToken.digest(@token)
    )

    get api_subscription_url(
      public_id: pending_subscription.public_id
    ), headers: authorization_headers

    assert_response :ok

    assert_equal "pending",
                 response.parsed_body["checkout_status"]

    assert_nil response.parsed_body["stripe_status"]
    assert_nil response.parsed_body["current_period_start"]
    assert_nil response.parsed_body["current_period_end"]
  end

  test "rejects requests without access tokens" do
    get subscription_url

    assert_subscription_not_found
  end

  test "rejects incorrect access tokens" do
    get subscription_url, headers: {
      "Authorization" =>
        "Bearer #{SubscriptionAccessToken.generate}"
    }

    assert_subscription_not_found
  end

  test "rejects malformed access tokens" do
    get subscription_url, headers: {
      "Authorization" => "Bearer invalid"
    }

    assert_subscription_not_found
  end

  test "rejects unsupported authorization schemes" do
    get subscription_url, headers: {
      "Authorization" => "Basic #{@token}"
    }

    assert_subscription_not_found
  end

  test "rejects nonexistent subscriptions" do
    get api_subscription_url(
      public_id: SecureRandom.uuid
    ), headers: authorization_headers

    assert_subscription_not_found
  end

  test "rejects malformed public identifiers" do
    get api_subscription_url(
      public_id: "invalid"
    ), headers: authorization_headers

    assert_subscription_not_found
  end

  test "rejects access to another subscription" do
    other_subscription = subscriptions(:pending_subscription)

    get api_subscription_url(
      public_id: other_subscription.public_id
    ), headers: authorization_headers

    assert_subscription_not_found
  end

  test "does not authorize tokens supplied as query parameters" do
    get subscription_url, params: {
      access_token: @token
    }

    assert_subscription_not_found
  end

  test "prevents caching authorized and unauthorized responses" do
    get subscription_url, headers: authorization_headers

    assert_response :ok
    assert_includes response.headers["Cache-Control"], "no-store"

    get subscription_url

    assert_response :not_found
    assert_includes response.headers["Cache-Control"], "no-store"
  end

  test "allows authorization header in approved CORS preflight" do
    options subscription_url, headers: {
      "Origin" => "http://127.0.0.1:5173",
      "Access-Control-Request-Method" => "GET",
      "Access-Control-Request-Headers" => "authorization"
    }

    assert_response :success

    assert_equal "http://127.0.0.1:5173",
                 response.headers["Access-Control-Allow-Origin"]

    assert_includes response.headers["Access-Control-Allow-Headers"].downcase,
                    "authorization"
  end

  private

  def subscription_url
    api_subscription_url(
      public_id: @subscription.public_id
    )
  end

  def authorization_headers
    {
      "Authorization" => "Bearer #{@token}"
    }
  end

  def assert_subscription_not_found
    assert_response :not_found

    assert_equal(
      { "error" => "Subscription not found" },
      response.parsed_body
    )
  end
end
