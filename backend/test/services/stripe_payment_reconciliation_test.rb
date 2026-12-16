require "test_helper"

class StripePaymentReconciliationTest < ActiveSupport::TestCase
  setup do
    @order = orders(:pending_order)

    @order.update!(
      stripe_session_id: "cs_test_reconciliation"
    )
  end

  test "marks an order as paid" do
    assert_equal :processed, reconcile

    assert_equal "paid", @order.reload.status
  end

  test "records the processed webhook event" do
    assert_difference("StripeWebhookEvent.count", 1) do
      reconcile
    end

    event = StripeWebhookEvent.find_by!(
      stripe_event_id: "evt_test_reconciliation"
    )

    assert_equal "checkout.session.completed", event.event_type
    assert_equal @order.stripe_session_id, event.stripe_session_id
    assert event.processed_at.present?
  end

  test "preserves the order total and items" do
    assert_no_difference("OrderItem.count") do
      reconcile
    end

    assert_equal 29497, @order.reload.total_cents
    assert_equal 2, @order.order_items.count
  end

  test "ignores duplicate deliveries" do
    reconcile

    assert_no_difference("StripeWebhookEvent.count") do
      assert_equal :duplicate, reconcile
    end

    assert_equal "paid", @order.reload.status
  end

  test "marks an unpaid expired order as expired" do
    assert_equal :processed, reconcile(
      type: "checkout.session.expired"
    )

    assert_equal "expired", @order.reload.status
  end

  test "does not downgrade a paid order" do
    reconcile

    reconcile(
      event_id: "evt_test_lateexpiration",
      type: "checkout.session.expired"
    )

    assert_equal "paid", @order.reload.status
  end

  test "allows verified payment to supersede expiration" do
    reconcile(
      event_id: "evt_test_firstexpiration",
      type: "checkout.session.expired"
    )

    assert_equal "expired", @order.reload.status

    reconcile

    assert_equal "paid", @order.reload.status
  end

  test "handles distinct completion events safely" do
    reconcile

    assert_difference("StripeWebhookEvent.count", 1) do
      reconcile(event_id: "evt_test_secondcompletion")
    end

    assert_equal "paid", @order.reload.status
  end

  test "rejects a live mode event" do
    assert_invalid_event(livemode: true)
  end

  test "rejects unsupported event types" do
    assert_invalid_event(type: "payment_intent.succeeded")
  end

  test "rejects a missing event identifier" do
    assert_invalid_event(event_id: nil)
  end

  test "rejects a mismatched session identifier" do
    assert_invalid_session(id: "cs_test_different")
  end

  test "rejects a live mode session" do
    assert_invalid_session(livemode: true)
  end

  test "rejects a mismatched amount" do
    assert_invalid_session(amount_total: 100)
  end

  test "rejects a mismatched currency" do
    assert_invalid_session(currency: "eur")
  end

  test "rejects an unsupported payment mode" do
    assert_invalid_session(mode: "subscription")
  end

  test "rejects an unpaid completed session" do
    assert_invalid_session(payment_status: "unpaid")
  end

  test "rejects an incomplete checkout session" do
    assert_invalid_session(status: "open")
  end

  test "rejects mismatched order metadata" do
    assert_invalid_session(
      metadata: {
        order_public_id: "invalid-order-reference"
      }
    )
  end

  test "rejects a mismatched client reference" do
    assert_invalid_session(
      client_reference_id: "invalid-order-reference"
    )
  end

  test "rejects missing order metadata" do
    assert_invalid_session(metadata: {})
  end

  test "does not process events for an unassociated order" do
    @order.update!(stripe_session_id: nil)

    assert_no_difference("StripeWebhookEvent.count") do
      assert_raises(
        StripePaymentReconciliation::OrderNotReadyError
      ) do
        reconcile(session_overrides: {
          id: "cs_test_reconciliation"
        })
      end
    end

    assert_equal "pending", @order.reload.status
  end

  test "does not record events for an unknown order" do
    assert_no_difference("StripeWebhookEvent.count") do
      assert_raises(
        StripePaymentReconciliation::OrderNotReadyError
      ) do
        reconcile(session_overrides: {
          client_reference_id: "unknown-order",
          metadata: {
            order_public_id: "unknown-order"
          }
        })
      end
    end

    assert_equal "pending", @order.reload.status
  end

  private

  def reconcile(**options)
    StripePaymentReconciliation.new(
      build_event(**options)
    ).process
  end

  def assert_invalid_event(**options)
    assert_no_difference("StripeWebhookEvent.count") do
      assert_raises(
        StripePaymentReconciliation::InvalidEventError
      ) do
        reconcile(**options)
      end
    end

    assert_equal "pending", @order.reload.status
  end

  def assert_invalid_session(**overrides)
    assert_invalid_event(
      session_overrides: overrides
    )
  end

  def build_event(
    event_id: "evt_test_reconciliation",
    type: "checkout.session.completed",
    livemode: false,
    session_overrides: {}
  )
    expired = type == "checkout.session.expired"

    session = {
      id: @order.stripe_session_id,
      object: "checkout.session",
      livemode: false,
      mode: "payment",
      status: expired ? "expired" : "complete",
      payment_status: expired ? "unpaid" : "paid",
      amount_total: @order.total_cents,
      currency: @order.currency,
      client_reference_id: @order.public_id,
      metadata: {
        order_public_id: @order.public_id
      }
    }.merge(session_overrides)

    Stripe::Event.construct_from({
      id: event_id,
      object: "event",
      type: type,
      livemode: livemode,
      data: {
        object: session
      }
    })
  end
end
