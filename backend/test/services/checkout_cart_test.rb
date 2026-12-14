require "test_helper"

class CheckoutCartTest < ActiveSupport::TestCase
  setup do
    @keyboard = products(:keyboard)
    @desk_mat = products(:desk_mat)
    @archived_product = products(:archived_product)
  end

  test "builds a checkout item using database prices" do
    cart = CheckoutCart.new([
      { product_id: @keyboard.id, quantity: 2 }
    ])

    assert_equal [
      {
        product_id: @keyboard.id,
        name: @keyboard.name,
        quantity: 2,
        unit_amount: 12999,
        subtotal_cents: 25998
      }
    ], cart.items

    assert_equal 25998, cart.total_cents
  end

  test "calculates totals for multiple products" do
    cart = CheckoutCart.new([
      { product_id: @keyboard.id, quantity: 2 },
      { product_id: @desk_mat.id, quantity: 1 }
    ])

    assert_equal 2, cart.items.length
    assert_equal 29497, cart.total_cents
  end

  test "ignores customer supplied prices" do
    cart = CheckoutCart.new([
      {
        product_id: @keyboard.id,
        quantity: 2,
        price: 0.01,
        price_cents: 1,
        unit_amount: 1
      }
    ])

    assert_equal 12999, cart.items.first[:unit_amount]
    assert_equal 25998, cart.total_cents
  end

  test "uses the current database price" do
    @keyboard.update!(price_cents: 13999)

    cart = CheckoutCart.new([
      { product_id: @keyboard.id, quantity: 2 }
    ])

    assert_equal 27998, cart.total_cents
  end

  test "accepts string keys in cart items" do
    cart = CheckoutCart.new([
      {
        "product_id" => @keyboard.id,
        "quantity" => 2
      }
    ])

    assert_equal 25998, cart.total_cents
  end

  test "combines duplicate product quantities" do
    cart = CheckoutCart.new([
      { product_id: @keyboard.id, quantity: 1 },
      { product_id: @keyboard.id, quantity: 2 }
    ])

    assert_equal 1, cart.items.length
    assert_equal 3, cart.items.first[:quantity]
    assert_equal 38997, cart.total_cents
  end

  test "accepts the maximum allowed quantity" do
    cart = CheckoutCart.new([
      { product_id: @keyboard.id, quantity: 99 }
    ])

    assert_equal 99, cart.items.first[:quantity]
  end

  test "rejects an empty cart" do
    assert_raises(CheckoutCart::InvalidCartError) do
      CheckoutCart.new([])
    end
  end

  test "rejects a nil cart" do
    assert_raises(CheckoutCart::InvalidCartError) do
      CheckoutCart.new(nil)
    end
  end

  test "rejects a cart that is not an array" do
    assert_raises(CheckoutCart::InvalidCartError) do
      CheckoutCart.new({})
    end
  end

  test "rejects invalid cart entries" do
    assert_raises(CheckoutCart::InvalidCartError) do
      CheckoutCart.new([ nil ])
    end
  end

  test "rejects a missing product ID" do
    assert_raises(CheckoutCart::InvalidCartError) do
      CheckoutCart.new([
        { quantity: 1 }
      ])
    end
  end

  test "rejects invalid product IDs" do
    [ 0, -1, "invalid", 1.5 ].each do |product_id|
      assert_raises(CheckoutCart::InvalidCartError) do
        CheckoutCart.new([
          { product_id: product_id, quantity: 1 }
        ])
      end
    end
  end

  test "rejects a missing quantity" do
    assert_raises(CheckoutCart::InvalidCartError) do
      CheckoutCart.new([
        { product_id: @keyboard.id }
      ])
    end
  end

  test "rejects invalid quantities" do
    [ 0, -1, 1.5, "2", 100, true ].each do |quantity|
      assert_raises(CheckoutCart::InvalidCartError) do
        CheckoutCart.new([
          { product_id: @keyboard.id, quantity: quantity }
        ])
      end
    end
  end

  test "rejects combined quantities above the maximum" do
    assert_raises(CheckoutCart::InvalidCartError) do
      CheckoutCart.new([
        { product_id: @keyboard.id, quantity: 50 },
        { product_id: @keyboard.id, quantity: 50 }
      ])
    end
  end

  test "rejects inactive products" do
    assert_raises(CheckoutCart::InvalidCartError) do
      CheckoutCart.new([
        { product_id: @archived_product.id, quantity: 1 }
      ])
    end
  end

  test "rejects nonexistent products" do
    nonexistent_id = Product.maximum(:id) + 1

    assert_raises(CheckoutCart::InvalidCartError) do
      CheckoutCart.new([
        { product_id: nonexistent_id, quantity: 1 }
      ])
    end
  end

  test "rejects a cart containing unavailable products" do
    assert_raises(CheckoutCart::InvalidCartError) do
      CheckoutCart.new([
        { product_id: @keyboard.id, quantity: 1 },
        { product_id: @archived_product.id, quantity: 1 }
      ])
    end
  end

  test "rejects a cart with too many entries" do
    items = Array.new(101) do
      { product_id: @keyboard.id, quantity: 1 }
    end

    assert_raises(CheckoutCart::InvalidCartError) do
      CheckoutCart.new(items)
    end
  end
end
