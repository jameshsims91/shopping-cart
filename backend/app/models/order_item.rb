class OrderItem < ApplicationRecord
  belongs_to :order
  belongs_to :product

  validates :product_name, presence: true

  validates :quantity,
            presence: true,
            numericality: {
              only_integer: true,
              greater_than_or_equal_to: 1,
              less_than_or_equal_to: 99
            }

  validates :unit_price_cents,
            presence: true,
            numericality: {
              only_integer: true,
              greater_than: 0
            }

  validates :subtotal_cents,
            presence: true,
            numericality: {
              only_integer: true,
              greater_than: 0
            }

  validates :product_id,
            uniqueness: { scope: :order_id }

  validate :subtotal_matches_quantity_and_price

  private

  def subtotal_matches_quantity_and_price
    return if quantity.nil? ||
              unit_price_cents.nil? ||
              subtotal_cents.nil?

    expected_subtotal = quantity * unit_price_cents

    return if subtotal_cents == expected_subtotal

    errors.add(
      :subtotal_cents,
      "must equal quantity multiplied by unit price"
    )
  end
end
