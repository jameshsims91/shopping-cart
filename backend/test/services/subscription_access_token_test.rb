require "test_helper"

class SubscriptionAccessTokenTest < ActiveSupport::TestCase
  test "generates a valid access token" do
    token = SubscriptionAccessToken.generate

    assert_match(/\A[0-9a-f]{64}\z/, token)
  end

  test "generates different access tokens" do
    assert_not_equal SubscriptionAccessToken.generate,
                     SubscriptionAccessToken.generate
  end

  test "creates a deterministic digest distinct from the token" do
    token = SubscriptionAccessToken.generate
    digest = SubscriptionAccessToken.digest(token)

    assert_equal digest, SubscriptionAccessToken.digest(token)
    assert_match(/\A[0-9a-f]{64}\z/, digest)
    assert_not_equal token, digest
  end

  test "rejects invalid token formats" do
    [ nil, "", 123, "invalid", "a" * 63, "g" * 64 ].each do |token|
      assert_not SubscriptionAccessToken.valid?(token)
    end
  end

  test "matches the correct token with its digest" do
    token = SubscriptionAccessToken.generate
    digest = SubscriptionAccessToken.digest(token)

    assert SubscriptionAccessToken.matches?(token, digest)
  end

  test "rejects an incorrect token" do
    token = SubscriptionAccessToken.generate
    digest = SubscriptionAccessToken.digest(token)

    assert_not SubscriptionAccessToken.matches?(
      SubscriptionAccessToken.generate,
      digest
    )
  end

  test "rejects malformed tokens during authorization" do
    digest = SubscriptionAccessToken.digest(
      SubscriptionAccessToken.generate
    )

    [ nil, "", 123, "invalid" ].each do |token|
      assert_not SubscriptionAccessToken.matches?(token, digest)
    end
  end

  test "rejects malformed stored digests" do
    token = SubscriptionAccessToken.generate

    [ nil, "", 123, "invalid", "a" * 63 ].each do |digest|
      assert_not SubscriptionAccessToken.matches?(token, digest)
    end
  end
end
