Rails.application.routes.draw do
  get "up" => "rails/health#show", as: :rails_health_check

  namespace :api do
    get "health", to: "health#show"

    get "products", to: "products#index"
    get "products/featured", to: "products#featured"
    get "products/:slug", to: "products#show", as: :product

    post "checkout", to: "checkout#create"

    post "subscriptions/checkout",
         to: "subscriptions#create",
         as: :subscription_checkout

    get "subscriptions/:public_id",
        to: "subscriptions#show",
        as: :subscription

    post "subscriptions/:public_id/portal",
         to: "subscriptions#portal",
         as: :subscription_portal

    get "orders/:public_id", to: "orders#show", as: :order

    post "webhooks/stripe",
         to: "stripe_webhooks#create",
         as: :stripe_webhook
  end
end
