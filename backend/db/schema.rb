# This file is auto-generated from the current state of the database. Instead
# of editing this file, please use the migrations feature of Active Record to
# incrementally modify your database, and then regenerate this schema definition.
#
# This file is the source Rails uses to define your schema when running `bin/rails
# db:schema:load`. When creating a new database, `bin/rails db:schema:load` tends to
# be faster and is potentially less error prone than running all of your
# migrations from scratch. Old migrations may fail to apply correctly if those
# migrations use external dependencies or application code.
#
# It's strongly recommended that you check this file into your version control system.

ActiveRecord::Schema[8.1].define(version: 2026_12_15_235300) do
  # These are extensions that must be enabled in order to support this database
  enable_extension "pg_catalog.plpgsql"

  create_table "order_items", force: :cascade do |t|
    t.bigint "order_id", null: false
    t.bigint "product_id", null: false
    t.string "product_name", null: false
    t.integer "quantity", null: false
    t.bigint "unit_price_cents", null: false
    t.bigint "subtotal_cents", null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["order_id", "product_id"], name: "index_order_items_on_order_id_and_product_id", unique: true
    t.index ["order_id"], name: "index_order_items_on_order_id"
    t.index ["product_id"], name: "index_order_items_on_product_id"
    t.check_constraint "quantity >= 1 AND quantity <= 99", name: "order_items_valid_quantity"
    t.check_constraint "subtotal_cents = (quantity * unit_price_cents)", name: "order_items_valid_subtotal"
    t.check_constraint "unit_price_cents > 0", name: "order_items_positive_price"
  end

  create_table "orders", force: :cascade do |t|
    t.uuid "public_id", default: -> { "gen_random_uuid()" }, null: false
    t.string "status", default: "pending", null: false
    t.bigint "total_cents", null: false
    t.string "currency", default: "usd", null: false
    t.string "stripe_session_id"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.string "access_token_digest"
    t.index ["public_id"], name: "index_orders_on_public_id", unique: true
    t.index ["status"], name: "index_orders_on_status"
    t.index ["stripe_session_id"], name: "index_orders_on_stripe_session_id", unique: true
    t.check_constraint "currency::text = 'usd'::text", name: "orders_valid_currency"
    t.check_constraint "status::text = ANY (ARRAY['pending'::character varying, 'paid'::character varying, 'failed'::character varying, 'expired'::character varying]::text[])", name: "orders_valid_status"
    t.check_constraint "total_cents > 0", name: "orders_positive_total"
  end

  create_table "products", force: :cascade do |t|
    t.string "name", null: false
    t.string "slug", null: false
    t.text "description", null: false
    t.integer "price_cents", null: false
    t.string "category", null: false
    t.string "image_url", null: false
    t.boolean "active", default: true, null: false
    t.boolean "featured", default: false, null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["active", "featured"], name: "index_products_on_active_and_featured"
    t.index ["category"], name: "index_products_on_category"
    t.index ["slug"], name: "index_products_on_slug", unique: true
    t.check_constraint "price_cents > 0", name: "products_positive_price"
  end

  create_table "stripe_webhook_events", force: :cascade do |t|
    t.string "stripe_event_id", null: false
    t.string "event_type", null: false
    t.string "stripe_session_id", null: false
    t.datetime "processed_at", null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.string "stripe_subscription_id"
    t.index ["stripe_event_id"], name: "index_stripe_webhook_events_on_stripe_event_id", unique: true
    t.index ["stripe_session_id"], name: "index_stripe_webhook_events_on_stripe_session_id"
    t.index ["stripe_subscription_id"], name: "index_stripe_webhook_events_on_stripe_subscription_id"
  end

  create_table "subscriptions", force: :cascade do |t|
    t.uuid "public_id", default: -> { "gen_random_uuid()" }, null: false
    t.string "checkout_status", default: "pending", null: false
    t.string "stripe_status"
    t.bigint "amount_cents", null: false
    t.string "currency", default: "usd", null: false
    t.string "billing_interval", default: "month", null: false
    t.integer "interval_count", default: 1, null: false
    t.string "stripe_price_id", null: false
    t.string "stripe_customer_id"
    t.string "stripe_subscription_id"
    t.string "stripe_session_id"
    t.datetime "current_period_start"
    t.datetime "current_period_end"
    t.boolean "cancel_at_period_end", default: false, null: false
    t.string "access_token_digest", null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["checkout_status"], name: "index_subscriptions_on_checkout_status"
    t.index ["public_id"], name: "index_subscriptions_on_public_id", unique: true
    t.index ["stripe_customer_id"], name: "index_subscriptions_on_stripe_customer_id"
    t.index ["stripe_session_id"], name: "index_subscriptions_on_stripe_session_id", unique: true
    t.index ["stripe_status"], name: "index_subscriptions_on_stripe_status"
    t.index ["stripe_subscription_id"], name: "index_subscriptions_on_stripe_subscription_id", unique: true
    t.check_constraint "amount_cents > 0", name: "subscriptions_positive_amount"
    t.check_constraint "billing_interval::text = 'month'::text AND interval_count = 1", name: "subscriptions_valid_billing_interval"
    t.check_constraint "checkout_status::text = ANY (ARRAY['pending'::character varying, 'completed'::character varying, 'failed'::character varying, 'expired'::character varying]::text[])", name: "subscriptions_valid_checkout_status"
    t.check_constraint "currency::text = 'usd'::text", name: "subscriptions_valid_currency"
    t.check_constraint "current_period_start IS NULL AND current_period_end IS NULL OR current_period_start IS NOT NULL AND current_period_end IS NOT NULL AND current_period_end > current_period_start", name: "subscriptions_valid_billing_period"
    t.check_constraint "stripe_status::text = ANY (ARRAY['incomplete'::character varying, 'incomplete_expired'::character varying, 'trialing'::character varying, 'active'::character varying, 'past_due'::character varying, 'canceled'::character varying, 'unpaid'::character varying, 'paused'::character varying]::text[])", name: "subscriptions_valid_stripe_status"
  end

  add_foreign_key "order_items", "orders"
  add_foreign_key "order_items", "products"
end
