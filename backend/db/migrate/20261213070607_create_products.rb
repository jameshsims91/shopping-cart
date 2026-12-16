class CreateProducts < ActiveRecord::Migration[8.1]
  def change
    create_table :products do |t|
      t.string :name, null: false
      t.string :slug, null: false
      t.text :description, null: false
      t.integer :price_cents, null: false
      t.string :category, null: false
      t.string :image_url, null: false
      t.boolean :active, null: false, default: true
      t.boolean :featured, null: false, default: false

      t.timestamps
    end

    add_index :products, :slug, unique: true
    add_index :products, :category
    add_index :products, [ :active, :featured ]

    add_check_constraint :products,
                         "price_cents > 0",
                         name: "products_positive_price"
  end
end
