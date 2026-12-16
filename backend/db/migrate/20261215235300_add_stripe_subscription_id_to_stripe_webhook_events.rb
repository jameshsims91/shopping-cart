class AddStripeSubscriptionIdToStripeWebhookEvents < ActiveRecord::Migration[8.1]
  def change
    add_column :stripe_webhook_events,
               :stripe_subscription_id,
               :string

    add_index :stripe_webhook_events,
              :stripe_subscription_id
  end
end
