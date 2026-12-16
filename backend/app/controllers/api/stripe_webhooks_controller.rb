module Api
  class StripeWebhooksController < ApplicationController
    SUPPORTED_EVENTS = (
      StripePaymentReconciliation::SUPPORTED_EVENTS |
      StripeSubscriptionReconciliation::SUPPORTED_EVENTS
    ).freeze

    def create
      secret = ENV["STRIPE_WEBHOOK_SECRET"]

      if secret.blank?
        return head :service_unavailable
      end

      signature = request.headers["Stripe-Signature"]

      if signature.blank?
        return head :bad_request
      end

      event = Stripe::Webhook.construct_event(
        request.raw_post,
        signature,
        secret
      )

      unless event[:livemode] == false
        return head :bad_request
      end

      unless event[:type].is_a?(String) && event[:type].present?
        return head :bad_request
      end

      unless SUPPORTED_EVENTS.include?(event[:type])
        return head :ok
      end

      reconcile_event!(event)

      head :ok
    rescue JSON::ParserError,
           Stripe::SignatureVerificationError,
           StripePaymentReconciliation::InvalidEventError,
           StripeSubscriptionReconciliation::InvalidEventError
      head :bad_request
    rescue StripePaymentReconciliation::OrderNotReadyError,
           StripeSubscriptionReconciliation::SubscriptionNotReadyError,
           Stripe::StripeError,
           ArgumentError,
           ActiveRecord::RecordInvalid,
           ActiveRecord::RecordNotUnique,
           ActiveRecord::Deadlocked,
           ActiveRecord::SerializationFailure => error
      Rails.logger.error(
        "Stripe webhook processing failed: #{error.class}"
      )

      head :service_unavailable
    end

    private

    def reconcile_event!(event)
      if StripeSubscriptionReconciliation::CHECKOUT_EVENTS.include?(
        event[:type]
      )
        reconcile_checkout_event!(event)
      else
        StripeSubscriptionReconciliation.new(event).process
      end
    end

    def reconcile_checkout_event!(event)
      unless event[:data].is_a?(Stripe::StripeObject) &&
             event[:data][:object].is_a?(Stripe::StripeObject)
        raise StripeSubscriptionReconciliation::InvalidEventError,
              "Invalid Checkout Session event"
      end

      session = event[:data][:object]

      case session[:mode]
      when "payment"
        StripePaymentReconciliation.new(event).process
      when "subscription"
        StripeSubscriptionReconciliation.new(event).process
      else
        raise StripeSubscriptionReconciliation::InvalidEventError,
              "Unsupported Checkout Session mode"
      end
    end
  end
end
