class CreateSubscriptions < ActiveRecord::Migration[8.1]
  def change
    create_table :subscriptions do |t|
      t.uuid :public_id,
             default: -> { "gen_random_uuid()" },
             null: false

      t.string :checkout_status,
               default: "pending",
               null: false

      t.string :stripe_status

      t.bigint :amount_cents, null: false

      t.string :currency,
               default: "usd",
               null: false

      t.string :billing_interval,
               default: "month",
               null: false

      t.integer :interval_count,
                default: 1,
                null: false

      t.string :stripe_price_id, null: false
      t.string :stripe_customer_id
      t.string :stripe_subscription_id
      t.string :stripe_session_id

      t.datetime :current_period_start
      t.datetime :current_period_end

      t.boolean :cancel_at_period_end,
                default: false,
                null: false

      t.string :access_token_digest, null: false

      t.timestamps
    end

    add_index :subscriptions, :public_id, unique: true
    add_index :subscriptions, :stripe_subscription_id, unique: true
    add_index :subscriptions, :stripe_session_id, unique: true
    add_index :subscriptions, :stripe_customer_id
    add_index :subscriptions, :checkout_status
    add_index :subscriptions, :stripe_status

    add_check_constraint :subscriptions,
                         "amount_cents > 0",
                         name: "subscriptions_positive_amount"

    add_check_constraint :subscriptions,
                         "currency = 'usd'",
                         name: "subscriptions_valid_currency"

    add_check_constraint :subscriptions,
                         "billing_interval = 'month' AND interval_count = 1",
                         name: "subscriptions_valid_billing_interval"

    add_check_constraint :subscriptions,
                         "checkout_status IN ('pending', 'completed', 'failed', 'expired')",
                         name: "subscriptions_valid_checkout_status"

    add_check_constraint :subscriptions,
                         "stripe_status IN ('incomplete', 'incomplete_expired', 'trialing', 'active', 'past_due', 'canceled', 'unpaid', 'paused')",
                         name: "subscriptions_valid_stripe_status"

    add_check_constraint :subscriptions,
                         "(current_period_start IS NULL AND current_period_end IS NULL) OR " \
                         "(current_period_start IS NOT NULL AND current_period_end IS NOT NULL " \
                         "AND current_period_end > current_period_start)",
                         name: "subscriptions_valid_billing_period"
  end
end
