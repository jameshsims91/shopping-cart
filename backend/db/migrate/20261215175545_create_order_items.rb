class CreateOrderItems < ActiveRecord::Migration[8.1]
  def change
    create_table :order_items do |t|
      t.references :order,
                   null: false,
                   foreign_key: true

      t.references :product,
                   null: false,
                   foreign_key: true

      t.string :product_name, null: false

      t.integer :quantity, null: false

      t.bigint :unit_price_cents, null: false

      t.bigint :subtotal_cents, null: false

      t.timestamps
    end

    add_index :order_items,
              [ :order_id, :product_id ],
              unique: true

    add_check_constraint :order_items,
                         "quantity BETWEEN 1 AND 99",
                         name: "order_items_valid_quantity"

    add_check_constraint :order_items,
                         "unit_price_cents > 0",
                         name: "order_items_positive_price"

    add_check_constraint :order_items,
                         "subtotal_cents = quantity * unit_price_cents",
                         name: "order_items_valid_subtotal"
  end
end
