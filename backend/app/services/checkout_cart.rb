class CheckoutCart
  class InvalidCartError < StandardError; end

  MAX_QUANTITY = 99
  MAX_ITEMS = 100

  attr_reader :items, :total_cents

  def initialize(cart_items)
    validate_cart!(cart_items)

    quantities = normalize_quantities(cart_items)

    products = Product.active
                      .where(id: quantities.keys)
                      .index_by(&:id)

    @items = build_items(quantities, products)

    @total_cents = @items.sum do |item|
      item[:subtotal_cents]
    end
  end

  private

  def validate_cart!(cart_items)
    unless cart_items.is_a?(Array) && cart_items.any?
      raise InvalidCartError, "Cart must contain at least one item"
    end

    if cart_items.length > MAX_ITEMS
      raise InvalidCartError, "Cart contains too many items"
    end
  end

  def normalize_quantities(cart_items)
    quantities = {}

    cart_items.each do |item|
      unless item.is_a?(Hash)
        raise InvalidCartError, "Invalid cart item"
      end

      item = item.with_indifferent_access

      product_id = item[:product_id]
      quantity = item[:quantity]

      unless product_id.is_a?(Integer) && product_id.positive?
        raise InvalidCartError, "Invalid product ID"
      end

      unless quantity.is_a?(Integer) &&
             quantity.between?(1, MAX_QUANTITY)
        raise InvalidCartError, "Invalid product quantity"
      end

      quantities[product_id] ||= 0
      quantities[product_id] += quantity

      if quantities[product_id] > MAX_QUANTITY
        raise InvalidCartError, "Maximum product quantity exceeded"
      end
    end

    quantities
  end

  def build_items(quantities, products)
    quantities.map do |product_id, quantity|
      product = products[product_id]

      unless product
        raise InvalidCartError, "Product is unavailable"
      end

      {
        product_id: product.id,
        name: product.name,
        quantity: quantity,
        unit_amount: product.price_cents,
        subtotal_cents: product.price_cents * quantity
      }
    end
  end
end
