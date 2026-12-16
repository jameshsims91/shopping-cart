class StripeGateway
  def self.client
    secret_key = ENV.fetch("STRIPE_SECRET_KEY", "").strip

    unless secret_key.start_with?("sk_test_")
      raise ArgumentError, "A Stripe sandbox secret key is required"
    end

    Stripe::StripeClient.new(secret_key)
  end
end
