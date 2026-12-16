class StripeWebhookEvent < ApplicationRecord
  SUBSCRIPTION_EVENTS = [
    "customer.subscription.created",
    "customer.subscription.updated",
    "customer.subscription.deleted",
    "invoice.paid",
    "invoice.payment_failed"
  ].freeze

  validates :stripe_event_id,
            presence: true,
            uniqueness: true

  validates :event_type,
            presence: true

  validates :stripe_session_id,
            presence: true

  validates :stripe_subscription_id,
            presence: true,
            if: :subscription_event?

  validates :stripe_subscription_id,
            format: {
              with: /\Asub_[a-zA-Z0-9]+\z/
            },
            allow_nil: true

  validates :processed_at,
            presence: true

  private

  def subscription_event?
    SUBSCRIPTION_EVENTS.include?(event_type)
  end
end
