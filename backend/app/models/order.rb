class Order < ApplicationRecord
  has_many :order_items,
           dependent: :restrict_with_error

  STATUSES = %w[
    pending
    paid
    failed
    expired
  ].freeze

  validates :public_id,
            presence: true,
            uniqueness: true

  validates :status,
            inclusion: { in: STATUSES }

  validates :total_cents,
            presence: true,
            numericality: {
              only_integer: true,
              greater_than: 0
            }

  validates :currency,
            inclusion: { in: [ "usd" ] }

  validates :stripe_session_id,
            uniqueness: true,
            format: {
              with: /\Acs_test_[a-zA-Z0-9]+\z/
            },
            allow_nil: true

  before_validation :assign_public_id, on: :create

  validates :access_token_digest,
            format: {
              with: /\A[0-9a-f]{64}\z/
            },
            allow_nil: true

  def authorize_access?(token)
    OrderAccessToken.matches?(
      token,
      access_token_digest
    )
  end

  private

  def assign_public_id
    self.public_id ||= SecureRandom.uuid
  end
end
