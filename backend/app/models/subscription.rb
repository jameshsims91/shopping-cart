class Subscription < ApplicationRecord
  CHECKOUT_STATUSES = %w[
    pending
    completed
    failed
    expired
  ].freeze

  STRIPE_STATUSES = %w[
    incomplete
    incomplete_expired
    trialing
    active
    past_due
    canceled
    unpaid
    paused
  ].freeze

  before_validation :assign_public_id, on: :create

  validates :public_id,
            presence: true,
            uniqueness: true

  validates :checkout_status,
            inclusion: { in: CHECKOUT_STATUSES }

  validates :stripe_status,
            inclusion: { in: STRIPE_STATUSES },
            allow_nil: true

  validates :amount_cents,
            presence: true,
            numericality: {
              only_integer: true,
              greater_than: 0
            }

  validates :currency,
            inclusion: { in: [ "usd" ] }

  validates :billing_interval,
            inclusion: { in: [ "month" ] }

  validates :interval_count,
            numericality: {
              only_integer: true,
              equal_to: 1
            }

  validates :stripe_price_id,
            presence: true,
            format: {
              with: /\Aprice_[a-zA-Z0-9]+\z/
            }

  validates :stripe_customer_id,
            format: {
              with: /\Acus_[a-zA-Z0-9]+\z/
            },
            allow_nil: true

  validates :stripe_subscription_id,
            uniqueness: true,
            format: {
              with: /\Asub_[a-zA-Z0-9]+\z/
            },
            allow_nil: true

  validates :stripe_session_id,
            uniqueness: true,
            format: {
              with: /\Acs_test_[a-zA-Z0-9]+\z/
            },
            allow_nil: true

  validates :access_token_digest,
            presence: true,
            format: {
              with: /\A[0-9a-f]{64}\z/
            }

  validates :cancel_at_period_end,
            inclusion: { in: [ true, false ] }

  validates :stripe_customer_id,
            :stripe_subscription_id,
            presence: true,
            if: :stripe_status?

  validates :stripe_session_id,
            :stripe_customer_id,
            :stripe_subscription_id,
            :stripe_status,
            presence: true,
            if: :checkout_completed?

  validate :valid_billing_period

  def authorize_access?(token)
    SubscriptionAccessToken.matches?(
      token,
      access_token_digest
    )
  end

  private

  def assign_public_id
    self.public_id ||= SecureRandom.uuid
  end

  def checkout_completed?
    checkout_status == "completed"
  end

  def valid_billing_period
    return if current_period_start.nil? &&
              current_period_end.nil?

    if current_period_start.nil? || current_period_end.nil?
      errors.add(:base, "Both billing period timestamps are required")
    elsif current_period_end <= current_period_start
      errors.add(
        :current_period_end,
        "must be after the billing period start"
      )
    end
  end
end
