require "test_helper"

class Api::SubscriptionPortalTest < ActionDispatch::IntegrationTest
  PORTAL_URL =
    "https://billing.stripe.com/p/session/test_example".freeze

  FakePortal = Struct.new(:url, :error) do
    def create
      raise error if error

      url
    end
  end

  setup do
    @subscription = subscriptions(:active_subscription)
    @token = SubscriptionAccessToken.generate

    @subscription.update!(
      access_token_digest: SubscriptionAccessToken.digest(@token)
    )
  end

  test "creates a portal session for an authorized subscription" do
    calls = with_portal_service do
      post portal_url, headers: authorization_headers
    end

    assert_response :created

    assert_equal(
      { "portal_url" => PORTAL_URL },
      response.parsed_body
    )

    assert_equal [ @subscription.id ], calls

    assert_includes response.headers["Cache-Control"], "no-store"
  end

  test "returns only the approved portal response attribute" do
    with_portal_service do
      post portal_url, headers: authorization_headers
    end

    assert_response :created

    assert_equal(
      [ "portal_url" ],
      response.parsed_body.keys
    )

    refute_includes response.body, @token

    refute_includes response.body,
                    @subscription.access_token_digest
  end

  test "rejects requests without an access token" do
    calls = with_portal_service do
      post portal_url
    end

    assert_subscription_not_found
    assert_empty calls
  end

  test "rejects incorrect access tokens" do
    calls = with_portal_service do
      post portal_url, headers: {
        "Authorization" =>
          "Bearer #{SubscriptionAccessToken.generate}"
      }
    end

    assert_subscription_not_found
    assert_empty calls
  end

  test "rejects malformed access tokens" do
    calls = with_portal_service do
      post portal_url, headers: {
        "Authorization" => "Bearer invalid"
      }
    end

    assert_subscription_not_found
    assert_empty calls
  end

  test "rejects unsupported authorization schemes" do
    calls = with_portal_service do
      post portal_url, headers: {
        "Authorization" => "Basic #{@token}"
      }
    end

    assert_subscription_not_found
    assert_empty calls
  end

  test "rejects nonexistent subscriptions" do
    calls = with_portal_service do
      post api_subscription_portal_url(
        public_id: SecureRandom.uuid
      ), headers: authorization_headers
    end

    assert_subscription_not_found
    assert_empty calls
  end

  test "rejects malformed subscription identifiers" do
    calls = with_portal_service do
      post api_subscription_portal_url(
        public_id: "invalid"
      ), headers: authorization_headers
    end

    assert_subscription_not_found
    assert_empty calls
  end

  test "rejects access to another subscription" do
    other_subscription = subscriptions(:pending_subscription)

    calls = with_portal_service do
      post api_subscription_portal_url(
        public_id: other_subscription.public_id
      ), headers: authorization_headers
    end

    assert_subscription_not_found
    assert_empty calls
  end

  test "does not accept access tokens through query parameters" do
    calls = with_portal_service do
      post api_subscription_portal_url(
        public_id: @subscription.public_id,
        access_token: @token
      )
    end

    assert_subscription_not_found
    assert_empty calls
  end

  test "does not accept access tokens through request bodies" do
    calls = with_portal_service do
      post portal_url, params: {
        access_token: @token
      }, as: :json
    end

    assert_subscription_not_found
    assert_empty calls
  end

  test "ignores customer and return URL overrides supplied by clients" do
    calls = with_portal_service do
      post portal_url,
           headers: authorization_headers,
           params: {
             stripe_customer_id: "cus_untrusted",
             customer: "cus_untrusted",
             configuration: "bpc_untrusted",
             return_url: "https://example.com"
           },
           as: :json
    end

    assert_response :created

    assert_equal [ @subscription.id ], calls

    assert_equal(
      PORTAL_URL,
      response.parsed_body["portal_url"]
    )
  end

  test "rejects a subscription that is not eligible for portal access" do
    pending_subscription = subscriptions(:pending_subscription)

    pending_subscription.update!(
      access_token_digest: SubscriptionAccessToken.digest(@token)
    )

    error = SubscriptionPortalSession::NotEligibleError.new(
      "Internal eligibility information"
    )

    with_portal_service(error: error) do
      post api_subscription_portal_url(
        public_id: pending_subscription.public_id
      ), headers: authorization_headers
    end

    assert_response :unprocessable_entity

    assert_equal(
      {
        "error" => "Subscription is not eligible for portal access."
      },
      response.parsed_body
    )

    refute_includes response.body, error.message

    assert_includes response.headers["Cache-Control"], "no-store"
  end

  test "handles portal configuration errors" do
    error = SubscriptionPortalSession::ConfigurationError.new(
      "Internal configuration information"
    )

    with_portal_service(error: error) do
      post portal_url, headers: authorization_headers
    end

    assert_response :service_unavailable

    assert_equal(
      {
        "error" => "The subscription portal is currently unavailable."
      },
      response.parsed_body
    )

    refute_includes response.body, error.message

    assert_includes response.headers["Cache-Control"], "no-store"
  end

  test "handles Stripe API failures" do
    error = Stripe::StripeError.new(
      "Internal Stripe information"
    )

    with_portal_service(error: error) do
      post portal_url, headers: authorization_headers
    end

    assert_response :bad_gateway

    assert_equal(
      {
        "error" => "Unable to open the subscription portal. Please try again."
      },
      response.parsed_body
    )

    refute_includes response.body, error.message

    assert_includes response.headers["Cache-Control"], "no-store"
  end

  test "handles portal session verification failures" do
    error = SubscriptionPortalSession::VerificationError.new(
      "Internal verification information"
    )

    with_portal_service(error: error) do
      post portal_url, headers: authorization_headers
    end

    assert_response :bad_gateway

    refute_includes response.body, error.message

    assert_includes response.headers["Cache-Control"], "no-store"
  end

  test "allows authorization header in approved portal CORS preflight" do
    options portal_url, headers: {
      "Origin" => "http://127.0.0.1:5173",
      "Access-Control-Request-Method" => "POST",
      "Access-Control-Request-Headers" =>
        "authorization, content-type"
    }

    assert_response :success

    assert_equal(
      "http://127.0.0.1:5173",
      response.headers["Access-Control-Allow-Origin"]
    )

    assert_includes(
      response.headers["Access-Control-Allow-Headers"].downcase,
      "authorization"
    )

    assert_includes(
      response.headers["Access-Control-Allow-Methods"],
      "POST"
    )
  end

  private

  def portal_url
    api_subscription_portal_url(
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

    assert_includes response.headers["Cache-Control"], "no-store"
  end

  def with_portal_service(url: PORTAL_URL, error: nil)
    calls = []

    singleton = SubscriptionPortalSession.singleton_class

    original = SubscriptionPortalSession.method(:new)

    previously_defined =
      singleton.instance_methods(false).include?(:new)

    singleton.define_method(:new) do |subscription|
      calls << subscription.id

      FakePortal.new(url, error)
    end

    yield

    calls
  ensure
    if previously_defined
      singleton.define_method(:new, original)
    else
      singleton.remove_method(:new)
    end
  end
end
