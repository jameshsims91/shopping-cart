class StripeWebhookEvent < ApplicationRecord
  validates :stripe_event_id,
            presence: true,
            uniqueness: true

  validates :event_type,
            presence: true

  validates :stripe_session_id,
            presence: true

  validates :processed_at,
            presence: true
end
