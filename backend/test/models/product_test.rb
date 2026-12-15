require "test_helper"

class ProductTest < ActiveSupport::TestCase
  setup do
    @product = products(:keyboard)
  end

  test "valid product is valid" do
    assert @product.valid?
  end

  test "name is required" do
    @product.name = nil

    assert_not @product.valid?
    assert @product.errors[:name].any?
  end

  test "slug is required" do
    @product.slug = nil

    assert_not @product.valid?
    assert @product.errors[:slug].any?
  end

  test "slug must be unique" do
    @product.slug = products(:desk_mat).slug

    assert_not @product.valid?
    assert @product.errors[:slug].any?
  end

  test "slug must use a valid format" do
    @product.slug = "Invalid Product Slug!"

    assert_not @product.valid?
    assert @product.errors[:slug].any?
  end

  test "description is required" do
    @product.description = nil

    assert_not @product.valid?
    assert @product.errors[:description].any?
  end

  test "price is required" do
    @product.price_cents = nil

    assert_not @product.valid?
    assert @product.errors[:price_cents].any?
  end

  test "price must be greater than zero" do
    @product.price_cents = 0

    assert_not @product.valid?
    assert @product.errors[:price_cents].any?
  end

  test "price cannot be negative" do
    @product.price_cents = -100

    assert_not @product.valid?
    assert @product.errors[:price_cents].any?
  end

  test "the price must be an integer" do
    @product.price_cents = 129.99

    assert_not @product.valid?
    assert @product.errors[:price_cents].any?
  end

  test "category must be allowed" do
    @product.category = "Invalid Category"

    assert_not @product.valid?
    assert @product.errors[:category].any?
  end

  test "image URL is required" do
    @product.image_url = nil

    assert_not @product.valid?
    assert @product.errors[:image_url].any?
  end

  test "active status cannot be nil" do
    @product.active = nil

    assert_not @product.valid?
    assert @product.errors[:active].any?
  end

  test "featured status cannot be nil" do
    @product.featured = nil

    assert_not @product.valid?
    assert @product.errors[:featured].any?
  end

  test "new products have correct default statuses" do
    product = Product.new

    assert_equal true, product.active
    assert_equal false, product.featured
  end

  test "active scope returns only active products" do
    assert_includes Product.active, products(:keyboard)
    assert_includes Product.active, products(:desk_mat)
    assert_not_includes Product.active, products(:archived_product)
  end

  test "featured scope returns only featured products" do
    assert_includes Product.featured, products(:keyboard)
    assert_includes Product.featured, products(:archived_product)
    assert_not_includes Product.featured, products(:desk_mat)
  end

  test "combined scopes return active featured products" do
    result = Product.active.featured

    assert_includes result, products(:keyboard)
    assert_not_includes result, products(:desk_mat)
    assert_not_includes result, products(:archived_product)
  end

    test "has many historical order items" do
    product = products(:keyboard)

    assert_includes product.order_items,
                    order_items(:pending_keyboard)

    assert_includes product.order_items,
                    order_items(:paid_keyboard)
  end

  test "restricts deletion when historical order items exist" do
    product = products(:keyboard)

    assert_not product.destroy
    assert Product.exists?(product.id)
  end
end
