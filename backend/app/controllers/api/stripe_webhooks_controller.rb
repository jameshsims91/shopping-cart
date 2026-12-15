module Api
  class StripeWebhooksController < ApplicationController
    SUPPORTED_EVENTS =
      StripePaymentReconciliation::SUPPORTED_EVENTS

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

      StripePaymentReconciliation.new(event).process

      head :ok
    rescue JSON::ParserError,
           Stripe::SignatureVerificationError,
           StripePaymentReconciliation::InvalidEventError
      head :bad_request
    rescue StripePaymentReconciliation::OrderNotReadyError,
           ActiveRecord::RecordInvalid,
           ActiveRecord::RecordNotUnique,
           ActiveRecord::Deadlocked,
           ActiveRecord::SerializationFailure => error
      Rails.logger.error(
        "Stripe webhook processing failed: #{error.class}"
      )

      head :service_unavailable
    end
  end
end
