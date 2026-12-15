require "test_helper"

class OrderItemTest < ActiveSupport::TestCase
  setup do
    @order = Order.create!(total_cents: 12999)

    @product = products(:keyboard)

    @item = OrderItem.new(
      order: @order,
      product: @product,
      product_name: @product.name,
      quantity: 1,
      unit_price_cents: 12999,
      subtotal_cents: 12999
    )
  end

  test "is valid with required attributes" do
    assert @item.valid?
  end

  test "requires an order" do
    @item.order = nil

    assert_not @item.valid?
    assert @item.errors[:order].any?
  end

  test "requires a product" do
    @item.product = nil

    assert_not @item.valid?
    assert @item.errors[:product].any?
  end

  test "requires a product name snapshot" do
    @item.product_name = ""

    assert_not @item.valid?
  end

  test "rejects zero quantity" do
    @item.quantity = 0

    assert_not @item.valid?
  end

  test "rejects negative quantity" do
    @item.quantity = -1

    assert_not @item.valid?
  end

  test "rejects quantity above maximum" do
    @item.quantity = 100
    @item.subtotal_cents = 1299900

    assert_not @item.valid?
  end

  test "accepts maximum quantity" do
    @item.quantity = 99
    @item.subtotal_cents = 1286901

    assert @item.valid?
  end

  test "rejects fractional quantity" do
    @item.quantity = 1.5

    assert_not @item.valid?
  end

  test "rejects zero unit price" do
    @item.unit_price_cents = 0

    assert_not @item.valid?
  end

  test "rejects negative unit price" do
    @item.unit_price_cents = -100

    assert_not @item.valid?
  end

  test "rejects fractional cent prices" do
    @item.unit_price_cents = 12999.5

    assert_not @item.valid?
  end

  test "rejects missing subtotal" do
    @item.subtotal_cents = nil

    assert_not @item.valid?
  end

  test "rejects incorrect subtotal" do
    @item.subtotal_cents = 100

    assert_not @item.valid?
    assert @item.errors[:subtotal_cents].any?
  end

  test "accepts correctly calculated subtotal" do
    @item.quantity = 2
    @item.subtotal_cents = 25998

    assert @item.valid?
  end

  test "rejects duplicate products within an order" do
    @item.save!

    duplicate_item = @item.dup

    assert_not duplicate_item.valid?
    assert duplicate_item.errors[:product_id].any?
  end

  test "belongs to an order" do
    @item.save!

    assert_equal @order, @item.reload.order
  end

  test "belongs to a product" do
    @item.save!

    assert_equal @product, @item.reload.product
  end

  test "preserves historical unit price" do
    @item.save!

    @product.update!(price_cents: 14999)

    assert_equal 12999,
                 @item.reload.unit_price_cents

    assert_equal 12999,
                 @item.subtotal_cents
  end

  test "preserves historical product name" do
    original_name = @item.product_name

    @item.save!

    @product.update!(name: "Updated Keyboard")

    assert_equal original_name,
                 @item.reload.product_name
  end
end
