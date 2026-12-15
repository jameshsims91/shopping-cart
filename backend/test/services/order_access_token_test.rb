require "test_helper"

class OrderAccessTokenTest < ActiveSupport::TestCase
  test "generates a 64 character hexadecimal token" do
    token = OrderAccessToken.generate

    assert_equal 64, token.length
    assert_match(/\A[0-9a-f]{64}\z/, token)
  end

  test "generates different tokens" do
    assert_not_equal OrderAccessToken.generate,
                     OrderAccessToken.generate
  end

  test "generates a SHA256 digest" do
    token = OrderAccessToken.generate

    digest = OrderAccessToken.digest(token)

    assert_equal 64, digest.length
    assert_not_equal token, digest
  end

  test "generates the same digest for the same token" do
    token = OrderAccessToken.generate

    assert_equal OrderAccessToken.digest(token),
                 OrderAccessToken.digest(token)
  end

  test "accepts a correctly formatted token" do
    assert OrderAccessToken.valid?(
      OrderAccessToken.generate
    )
  end

  test "rejects malformed tokens" do
    [ nil, "", "invalid", 123, "z" * 64 ].each do |token|
      assert_not OrderAccessToken.valid?(token)
    end
  end

  test "matches the correct token" do
    token = OrderAccessToken.generate
    digest = OrderAccessToken.digest(token)

    assert OrderAccessToken.matches?(token, digest)
  end

  test "rejects an incorrect token" do
    token = OrderAccessToken.generate
    digest = OrderAccessToken.digest(token)

    assert_not OrderAccessToken.matches?(
      OrderAccessToken.generate,
      digest
    )
  end

  test "rejects a missing token" do
    digest = OrderAccessToken.digest(
      OrderAccessToken.generate
    )

    assert_not OrderAccessToken.matches?(nil, digest)
  end

  test "rejects a missing stored digest" do
    assert_not OrderAccessToken.matches?(
      OrderAccessToken.generate,
      nil
    )
  end

  test "rejects a malformed stored digest" do
    assert_not OrderAccessToken.matches?(
      OrderAccessToken.generate,
      "invalid"
    )
  end

  test "does not accept the digest as the original token" do
    token = OrderAccessToken.generate
    digest = OrderAccessToken.digest(token)

    assert_not OrderAccessToken.matches?(digest, digest)
  end
end
