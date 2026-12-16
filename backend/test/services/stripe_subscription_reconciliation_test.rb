require "test_helper"

class StripeSubscriptionReconciliationTest < ActiveSupport::TestCase
  class FakeStripeClient
    attr_reader :requested_ids

    def initialize(response, session: nil)
      @response = response
      @session = session
      @requested_ids = []
    end

    def v1
      self
    end

    def subscriptions
      self
    end

    def checkout
      self
    end

    def sessions
      self
    end

    def retrieve(identifier)
      @requested_ids << identifier

      response = if identifier.start_with?("cs_test_")
        @session
      else
        @response
      end

      Stripe::StripeObject.construct_from(response)
    end
  end

  setup do
    @subscription = Subscription.create!(
      amount_cents: 999,
      stripe_price_id: "price_example",
      stripe_session_id: "cs_test_subscriptioncheckout",
      access_token_digest: "a" * 64
    )

    @period_start = Time.current.to_i
    @period_end = 1.month.from_now.to_i

    @session = {
      object: "checkout.session",
      id: @subscription.stripe_session_id,
      livemode: false,
      mode: "subscription",
      status: "complete",
      payment_status: "paid",
      amount_total: 999,
      currency: "usd",
      client_reference_id: @subscription.public_id,
      customer: "cus_example",
      subscription: "sub_example",
      metadata: {
        subscription_public_id: @subscription.public_id
      }
    }

    @remote_subscription = {
      object: "subscription",
      id: "sub_example",
      livemode: false,
      customer: "cus_example",
      currency: "usd",
      status: "active",
      cancel_at: nil,
      cancel_at_period_end: false,
      metadata: {
        subscription_public_id: @subscription.public_id
      },
      items: {
        has_more: false,
        data: [
          {
            quantity: 1,
            current_period_start: @period_start,
            current_period_end: @period_end,
            price: {
              id: "price_example",
              livemode: false,
              unit_amount: 999,
              currency: "usd",
              type: "recurring",
              recurring: {
                interval: "month",
                interval_count: 1
              }
            }
          }
        ]
      }
    }

    @client = FakeStripeClient.new(
      @remote_subscription,
      session: @session
    )
  end

  test "completes a verified subscription checkout" do
    assert_difference("StripeWebhookEvent.count", 1) do
      assert_equal :processed, reconcile
    end

    @subscription.reload

    assert_equal "completed", @subscription.checkout_status
    assert_equal "active", @subscription.stripe_status
    assert_equal "cus_example", @subscription.stripe_customer_id
    assert_equal "sub_example", @subscription.stripe_subscription_id
    assert_equal @period_start, @subscription.current_period_start.to_i
    assert_equal @period_end, @subscription.current_period_end.to_i
    assert_not @subscription.cancel_at_period_end
    assert_equal [ "sub_example" ], @client.requested_ids

    event = StripeWebhookEvent.find_by!(
      stripe_event_id: "evt_subscriptioncheckout"
    )

    assert_equal "sub_example", event.stripe_subscription_id
    assert_equal @subscription.stripe_session_id, event.stripe_session_id
  end

  test "does not process the same webhook twice" do
    reconcile

    assert_no_difference("StripeWebhookEvent.count") do
      assert_equal :duplicate, reconcile
    end

    assert_equal 1, @client.requested_ids.length
  end

  test "expires a pending subscription checkout" do
    prepare_expired_session

    assert_equal :processed, reconcile(
      event_type: "checkout.session.expired"
    )

    assert_equal "expired", @subscription.reload.checkout_status
    assert_nil @subscription.stripe_status
    assert_empty @client.requested_ids
  end

  test "does not expire a completed subscription" do
    reconcile

    prepare_expired_session

    reconcile(
      event_type: "checkout.session.expired",
      event_id: "evt_subscriptionexpired"
    )

    assert_equal "completed", @subscription.reload.checkout_status
    assert_equal "active", @subscription.stripe_status
  end

  test "ignores an unrelated subscription checkout" do
    @session[:id] = "cs_test_unrelated"
    @session[:metadata] = {}
    @session[:client_reference_id] = nil

    assert_no_difference("StripeWebhookEvent.count") do
      assert_equal :ignored, reconcile
    end

    assert_equal "pending", @subscription.reload.checkout_status
    assert_empty @client.requested_ids
  end

  test "rejects a live mode event" do
    assert_raises(
      StripeSubscriptionReconciliation::InvalidEventError
    ) do
      reconcile(livemode: true)
    end
  end

  test "rejects a live mode Checkout Session" do
    @session[:livemode] = true

    assert_rejected
  end

  test "rejects an incorrect checkout amount" do
    @session[:amount_total] = 1

    assert_rejected
  end

  test "rejects an incorrect currency" do
    @session[:currency] = "eur"

    assert_rejected
  end

  test "rejects a mismatched Checkout Session" do
    @session[:id] = "cs_test_different"

    assert_rejected
  end

  test "retries when the local session has not been saved" do
    @subscription.update!(stripe_session_id: nil)

    assert_no_difference("StripeWebhookEvent.count") do
      assert_raises(
        StripeSubscriptionReconciliation::SubscriptionNotReadyError
      ) do
        reconcile
      end
    end
  end

  test "rejects an unpaid completed checkout" do
    @session[:payment_status] = "unpaid"

    assert_rejected
  end

  test "uses the current Stripe status instead of assuming active" do
    @remote_subscription[:status] = "canceled"

    assert_equal :processed, reconcile

    assert_equal "completed", @subscription.reload.checkout_status
    assert_equal "canceled", @subscription.stripe_status
  end

  test "rejects an incorrect recurring price" do
    @remote_subscription[:items][:data].first[:price][:id] =
      "price_different"

    assert_rejected
  end

  test "rejects mismatched remote subscription metadata" do
    @remote_subscription[:metadata][:subscription_public_id] =
      "different-reference"

    assert_rejected
  end

  test "rejects an invalid billing period" do
    @remote_subscription[:items][:data].first[:current_period_end] =
      @period_start - 1

    assert_rejected
  end

  test "processes subscription creation before checkout webhook" do
    assert_equal :processed, reconcile_lifecycle(
      "customer.subscription.created"
    )

    assert_equal "completed", @subscription.reload.checkout_status
    assert_equal "active", @subscription.stripe_status

    assert_equal(
      [ @session[:id], "sub_example" ],
      @client.requested_ids
    )
  end

  test "retries early lifecycle events when payment is not ready" do
    @session[:status] = "open"
    @session[:payment_status] = "unpaid"

    assert_no_difference("StripeWebhookEvent.count") do
      assert_raises(
        StripeSubscriptionReconciliation::SubscriptionNotReadyError
      ) do
        reconcile_lifecycle("customer.subscription.created")
      end
    end

    assert_equal "pending", @subscription.reload.checkout_status
  end

  test "updates billing periods after a successful renewal" do
    reconcile

    item = @remote_subscription[:items][:data].first
    item[:current_period_start] = @period_end
    item[:current_period_end] = 2.months.from_now.to_i

    assert_equal :processed, reconcile_lifecycle("invoice.paid")

    @subscription.reload

    assert_equal "active", @subscription.stripe_status
    assert_equal @period_end, @subscription.current_period_start.to_i
    assert_equal(
      item[:current_period_end],
      @subscription.current_period_end.to_i
    )
  end

  test "synchronizes a failed recurring payment" do
    reconcile

    @remote_subscription[:status] = "past_due"

    assert_equal :processed, reconcile_lifecycle(
      "invoice.payment_failed"
    )

    assert_equal "past_due", @subscription.reload.stripe_status
    assert_equal "completed", @subscription.checkout_status
  end

  test "synchronizes payment recovery" do
    reconcile

    @remote_subscription[:status] = "past_due"

    reconcile_lifecycle(
      "invoice.payment_failed",
      event_id: "evt_failedrenewal"
    )

    @remote_subscription[:status] = "active"

    reconcile_lifecycle(
      "invoice.paid",
      event_id: "evt_recoveredpayment"
    )

    assert_equal "active", @subscription.reload.stripe_status
  end

  test "synchronizes scheduled cancellation" do
    reconcile

    @remote_subscription[:cancel_at_period_end] = true

    reconcile_lifecycle("customer.subscription.updated")

    assert @subscription.reload.cancel_at_period_end
    assert_equal "active", @subscription.stripe_status
  end

    test "recognizes timestamp based cancellation during checkout" do
    @remote_subscription[:cancel_at] = @period_end

    assert_equal :processed, reconcile

    assert @subscription.reload.cancel_at_period_end
    assert_equal "active", @subscription.stripe_status
  end

  test "synchronizes timestamp based scheduled cancellation" do
    reconcile

    @remote_subscription[:cancel_at_period_end] = false
    @remote_subscription[:cancel_at] = @period_end

    assert_equal :processed, reconcile_lifecycle(
      "customer.subscription.updated"
    )

    assert @subscription.reload.cancel_at_period_end
    assert_equal "active", @subscription.stripe_status
  end

  test "synchronizes reversal of scheduled cancellation" do
    reconcile

    @remote_subscription[:cancel_at] = @period_end

    reconcile_lifecycle(
      "customer.subscription.updated",
      event_id: "evt_scheduledcancellation"
    )

    assert @subscription.reload.cancel_at_period_end

    @remote_subscription[:cancel_at] = nil
    @remote_subscription[:cancel_at_period_end] = false

    assert_equal :processed, reconcile_lifecycle(
      "customer.subscription.updated",
      event_id: "evt_cancellationreversed"
    )

    assert_not @subscription.reload.cancel_at_period_end
    assert_equal "active", @subscription.stripe_status
  end

  test "does not treat a different cancellation date as period end cancellation" do
    reconcile

    @remote_subscription[:cancel_at] = @period_end + 86_400

    assert_equal :processed, reconcile_lifecycle(
      "customer.subscription.updated"
    )

    assert_not @subscription.reload.cancel_at_period_end
    assert_equal "active", @subscription.stripe_status
  end

  test "synchronizes effective cancellation" do
    reconcile

    @remote_subscription[:status] = "canceled"

    reconcile_lifecycle("customer.subscription.deleted")

    assert_equal "canceled", @subscription.reload.stripe_status
    assert_equal "completed", @subscription.checkout_status
  end

  test "old creation events do not reactivate canceled subscriptions" do
    reconcile

    @remote_subscription[:status] = "canceled"

    reconcile_lifecycle("customer.subscription.deleted")

    reconcile_lifecycle(
      "customer.subscription.created",
      event_id: "evt_delayedcreation"
    )

    assert_equal "canceled", @subscription.reload.stripe_status
  end

  test "ignores duplicate lifecycle events" do
    reconcile

    reconcile_lifecycle("customer.subscription.updated")

    previous_requests = @client.requested_ids.length

    assert_no_difference("StripeWebhookEvent.count") do
      assert_equal :duplicate, reconcile_lifecycle(
        "customer.subscription.updated"
      )
    end

    assert_equal previous_requests, @client.requested_ids.length
  end

  test "ignores invoices unrelated to subscriptions" do
    invoice = {
      object: "invoice",
      livemode: false,
      parent: nil
    }

    assert_no_difference("StripeWebhookEvent.count") do
      assert_equal :ignored, reconcile_lifecycle(
        "invoice.paid",
        object: invoice
      )
    end
  end

  test "ignores subscriptions unrelated to the storefront" do
    object = {
      object: "subscription",
      id: "sub_unrelated",
      customer: "cus_unrelated",
      livemode: false,
      metadata: {}
    }

    assert_no_difference("StripeWebhookEvent.count") do
      assert_equal :ignored, reconcile_lifecycle(
        "customer.subscription.created",
        object: object
      )
    end
  end

  test "rejects mismatched lifecycle customer identifiers" do
    reconcile

    object = lifecycle_object(
      "customer.subscription.updated"
    )

    object[:customer] = "cus_different"

    assert_no_difference("StripeWebhookEvent.count") do
      assert_raises(
        StripeSubscriptionReconciliation::InvalidEventError
      ) do
        reconcile_lifecycle(
          "customer.subscription.updated",
          object: object
        )
      end
    end
  end

  test "rejects a changed subscription price during renewal" do
    reconcile

    @remote_subscription[:items][:data].first[:price][:id] =
      "price_different"

    assert_no_difference("StripeWebhookEvent.count") do
      assert_raises(
        StripeSubscriptionReconciliation::InvalidEventError
      ) do
        reconcile_lifecycle("invoice.paid")
      end
    end
  end

  test "rejects early events with mismatched checkout identity" do
    @session[:subscription] = "sub_different"

    assert_no_difference("StripeWebhookEvent.count") do
      assert_raises(
        StripeSubscriptionReconciliation::InvalidEventError
      ) do
        reconcile_lifecycle("customer.subscription.created")
      end
    end

    assert_equal "pending", @subscription.reload.checkout_status
  end

  test "rejects mismatched lifecycle subscription references" do
    reconcile

    object = lifecycle_object(
      "customer.subscription.updated"
    )

    object[:metadata] = {
      subscription_public_id:
        "11111111-1111-4111-8111-111111111111"
    }

    assert_no_difference("StripeWebhookEvent.count") do
      assert_raises(
        StripeSubscriptionReconciliation::InvalidEventError
      ) do
        reconcile_lifecycle(
          "customer.subscription.updated",
          object: object
        )
      end
    end
  end

  test "records subscription and session identifiers for invoice events" do
    reconcile

    reconcile_lifecycle("invoice.paid")

    event = StripeWebhookEvent.find_by!(
      stripe_event_id: "evt_lifecycle"
    )

    assert_equal "invoice.paid", event.event_type
    assert_equal "sub_example", event.stripe_subscription_id
    assert_equal @subscription.stripe_session_id, event.stripe_session_id
    assert event.processed_at.present?
  end

  private

  def reconcile_lifecycle(
    event_type,
    event_id: "evt_lifecycle",
    object: nil
  )
    event = Stripe::StripeObject.construct_from(
      {
        id: event_id,
        type: event_type,
        livemode: false,
        data: {
          object: object || lifecycle_object(event_type)
        }
      }
    )

    StripeSubscriptionReconciliation.new(
      event,
      client: @client
    ).process
  end

  def lifecycle_object(event_type)
    if event_type.start_with?("invoice.")
      {
        object: "invoice",
        id: "in_example",
        livemode: false,
        customer: "cus_example",
        parent: {
          type: "subscription_details",
          subscription_details: {
            subscription: "sub_example",
            metadata: {
              subscription_public_id: @subscription.public_id
            }
          }
        }
      }
    else
      {
        object: "subscription",
        id: "sub_example",
        livemode: false,
        customer: "cus_example",
        metadata: {
          subscription_public_id: @subscription.public_id
        }
      }
    end
  end

  def reconcile(
    event_type: "checkout.session.completed",
    event_id: "evt_subscriptioncheckout",
    livemode: false
  )
    event = Stripe::StripeObject.construct_from(
      {
        id: event_id,
        type: event_type,
        livemode: livemode,
        data: {
          object: @session
        }
      }
    )

    StripeSubscriptionReconciliation.new(
      event,
      client: @client
    ).process
  end

  def prepare_expired_session
    @session[:status] = "expired"
    @session[:payment_status] = "unpaid"
    @session[:customer] = nil
    @session[:subscription] = nil
  end

  def assert_rejected
    assert_no_difference("StripeWebhookEvent.count") do
      assert_raises(
        StripeSubscriptionReconciliation::InvalidEventError
      ) do
        reconcile
      end
    end

    assert_equal "pending", @subscription.reload.checkout_status
    assert_nil @subscription.stripe_subscription_id
  end
end
