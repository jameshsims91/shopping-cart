class CreateOrders < ActiveRecord::Migration[8.1]
  def change
    create_table :orders do |t|
      t.uuid :public_id,
             default: -> { "gen_random_uuid()" },
             null: false
      t.string :status,
               default: "pending",
               null: false
      t.bigint :total_cents, null: false
      t.string :currency,
               default: "usd",
               null: false
      t.string :stripe_session_id

      t.timestamps
    end

    add_index :orders, :public_id, unique: true
    add_index :orders, :stripe_session_id, unique: true
    add_index :orders, :status
    add_check_constraint :orders,
                         "total_cents > 0",
                         name: "orders_positive_total"

    add_check_constraint :orders,
                         "status IN ('pending', 'paid', 'failed', 'expired')",
                         name: "orders_valid_status"

    add_check_constraint :orders,
                         "currency = 'usd'",
                         name: "orders_valid_currency"
  end
end
