class Product < ApplicationRecord
  has_many :order_items,
           dependent: :restrict_with_error

  CATEGORIES = %w[
    Peripherals
    Workspace
    Connectivity
    Essentials
  ].freeze

  validates :name, presence: true

  validates :slug,
            presence: true,
            uniqueness: true,
            format: { with: /\A[a-z0-9]+(?:-[a-z0-9]+)*\z/ }

  validates :description, presence: true

  validates :price_cents,
            presence: true,
            numericality: {
              only_integer: true,
              greater_than: 0
            }

  validates :category, inclusion: { in: CATEGORIES }

  validates :image_url, presence: true

  validates :active, :featured,
            inclusion: { in: [ true, false ] }

  scope :active, -> { where(active: true) }
  scope :featured, -> { where(featured: true) }
end
