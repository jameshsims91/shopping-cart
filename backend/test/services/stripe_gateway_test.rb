require "test_helper"

class StripeGatewayTest < ActiveSupport::TestCase
  setup do
    @original_secret_key = ENV["STRIPE_SECRET_KEY"]
  end

  teardown do
    ENV["STRIPE_SECRET_KEY"] = @original_secret_key
  end

  test "initializes a Stripe client with a sandbox key" do
    ENV["STRIPE_SECRET_KEY"] = "sk_test_example"

    assert_instance_of Stripe::StripeClient, StripeGateway.client
  end

  test "rejects a missing secret key" do
    ENV.delete("STRIPE_SECRET_KEY")

    assert_raises(ArgumentError) do
      StripeGateway.client
    end
  end

  test "rejects an empty secret key" do
    ENV["STRIPE_SECRET_KEY"] = ""

    assert_raises(ArgumentError) do
      StripeGateway.client
    end
  end

  test "rejects a live secret key" do
    ENV["STRIPE_SECRET_KEY"] = "sk_live_example"

    assert_raises(ArgumentError) do
      StripeGateway.client
    end
  end

  test "rejects a publishable key" do
    ENV["STRIPE_SECRET_KEY"] = "pk_test_example"

    assert_raises(ArgumentError) do
      StripeGateway.client
    end
  end

  test "accepts a sandbox key with surrounding whitespace" do
    ENV["STRIPE_SECRET_KEY"] = "  sk_test_example  "

    assert_instance_of Stripe::StripeClient, StripeGateway.client
  end
end
