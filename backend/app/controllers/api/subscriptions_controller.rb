module Api
  class SubscriptionsController < ApplicationController
    PUBLIC_ID_PATTERN = /\A[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\z/i

    def create
      response.headers["Cache-Control"] = "no-store"

      checkout = SubscriptionCheckout.new
      session = checkout.create_checkout

      render json: {
        checkout_url: session[:url],
        subscription_public_id: checkout.subscription.public_id,
        access_token: checkout.access_token
      }, status: :created

    rescue Stripe::StripeError,
           SubscriptionCheckout::InvalidSessionError,
           SubscriptionCheckoutSession::InvalidSubscriptionError => error

      Rails.logger.error(
        "Subscription checkout failed: #{error.class}"
      )

      render json: {
        error: "Unable to create subscription checkout. Please try again."
      }, status: :bad_gateway

    rescue SubscriptionPlan::InvalidPlanError,
           KeyError,
           ArgumentError => error

      Rails.logger.error(
        "Subscription configuration error: #{error.class}"
      )

      render json: {
        error: "Subscription checkout is currently unavailable."
      }, status: :service_unavailable

    rescue ActiveRecord::RecordInvalid,
           ActiveRecord::RecordNotUnique => error

      Rails.logger.error(
        "Subscription persistence failed: #{error.class}"
      )

      render json: {
        error: "Unable to save your subscription. Please try again."
      }, status: :internal_server_error
    end

    def show
      response.headers["Cache-Control"] = "no-store"

      subscription = authorized_subscription

      return render_subscription_not_found unless subscription

      render json: serialize_subscription(subscription),
            status: :ok
    end

    def portal
      response.headers["Cache-Control"] = "no-store"

      subscription = authorized_subscription

      return render_subscription_not_found unless subscription

      portal_url = SubscriptionPortalSession.new(
        subscription
      ).create

      render json: {
        portal_url: portal_url
      }, status: :created

    rescue SubscriptionPortalSession::NotEligibleError
      render json: {
        error: "Subscription is not eligible for portal access."
      }, status: :unprocessable_entity

    rescue SubscriptionPortalSession::ConfigurationError => error
      Rails.logger.error(
        "Subscription portal configuration error: #{error.class}"
      )

      render json: {
        error: "The subscription portal is currently unavailable."
      }, status: :service_unavailable

    rescue Stripe::StripeError,
          SubscriptionPortalSession::VerificationError => error

      Rails.logger.error(
        "Subscription portal session failed: #{error.class}"
      )

      render json: {
        error: "Unable to open the subscription portal. Please try again."
      }, status: :bad_gateway
    end

    private

    def authorized_subscription
      token = access_token

      return unless token && valid_public_id?

      subscription = Subscription.find_by(
        public_id: params[:public_id]
      )

      return unless subscription&.authorize_access?(token)

      subscription
    end

    def access_token
      authorization = request.headers["Authorization"]

      match = authorization.to_s.match(
        /\ABearer ([0-9a-f]{64})\z/i
      )

      return unless match

      token = match[1]

      token if SubscriptionAccessToken.valid?(token)
    end

    def valid_public_id?
      PUBLIC_ID_PATTERN.match?(
        params[:public_id].to_s
      )
    end

    def render_subscription_not_found
      render json: {
        error: "Subscription not found"
      }, status: :not_found
    end

    def serialize_subscription(subscription)
      {
        public_id: subscription.public_id,
        checkout_status: subscription.checkout_status,
        stripe_status: subscription.stripe_status,
        amount_cents: subscription.amount_cents,
        currency: subscription.currency,
        billing_interval: subscription.billing_interval,
        interval_count: subscription.interval_count,
        current_period_start: subscription.current_period_start&.iso8601,
        current_period_end: subscription.current_period_end&.iso8601,
        cancel_at_period_end: subscription.cancel_at_period_end
      }
    end
  end
end
