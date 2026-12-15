require "test_helper"

class StripeWebhookEventTest < ActiveSupport::TestCase
  setup do
    @event = StripeWebhookEvent.new(
      stripe_event_id: "evt_test_new",
      event_type: "checkout.session.completed",
      stripe_session_id: "cs_test_new",
      processed_at: Time.current
    )
  end

  test "is valid with all required attributes" do
    assert @event.valid?
  end

  test "requires a Stripe event identifier" do
    @event.stripe_event_id = nil

    assert_not @event.valid?
    assert_includes @event.errors[:stripe_event_id], "can't be blank"
  end

  test "requires an event type" do
    @event.event_type = nil

    assert_not @event.valid?
    assert_includes @event.errors[:event_type], "can't be blank"
  end

  test "requires a Stripe session identifier" do
    @event.stripe_session_id = nil

    assert_not @event.valid?
    assert_includes @event.errors[:stripe_session_id], "can't be blank"
  end

  test "requires a processed timestamp" do
    @event.processed_at = nil

    assert_not @event.valid?
    assert_includes @event.errors[:processed_at], "can't be blank"
  end

  test "rejects duplicate Stripe event identifiers" do
    existing_event = stripe_webhook_events(:completed)

    @event.stripe_event_id = existing_event.stripe_event_id

    assert_not @event.valid?

    assert_includes(
      @event.errors[:stripe_event_id],
      "has already been taken"
    )
  end

  test "persists a valid webhook event" do
    assert_difference("StripeWebhookEvent.count", 1) do
      @event.save!
    end

    assert_equal(
      "evt_test_new",
      @event.reload.stripe_event_id
    )
  end

  test "allows distinct events for the same Checkout Session" do
    existing_event = stripe_webhook_events(:completed)

    @event.stripe_session_id = existing_event.stripe_session_id

    assert @event.valid?
  end

  test "database rejects duplicate event identifiers" do
    existing_event = stripe_webhook_events(:completed)

    assert_raises(ActiveRecord::RecordNotUnique) do
      StripeWebhookEvent.transaction(requires_new: true) do
        StripeWebhookEvent.insert_all!([
          {
            stripe_event_id: existing_event.stripe_event_id,
            event_type: "checkout.session.completed",
            stripe_session_id: "cs_test_duplicate",
            processed_at: Time.current
          }
        ])
      end
    end
  end

  test "database rejects a missing processed timestamp" do
    assert_raises(ActiveRecord::NotNullViolation) do
      StripeWebhookEvent.transaction(requires_new: true) do
        StripeWebhookEvent.insert_all!([
          {
            stripe_event_id: "evt_test_missing_timestamp",
            event_type: "checkout.session.completed",
            stripe_session_id: "cs_test_missing_timestamp",
            processed_at: nil
          }
        ])
      end
    end
  end
end
