class StripePaymentReconciliation
  class InvalidEventError < StandardError; end
  class OrderNotReadyError < StandardError; end

  SUPPORTED_EVENTS = [
    "checkout.session.completed",
    "checkout.session.expired"
  ].freeze

  def initialize(event)
    @event = event
  end

  def process
    validate_event!

    session = @event[:data][:object]

    validate_session!(session)

    Order.transaction(requires_new: true) do
      order = find_order!(session)

      validate_order!(order, session)

      if StripeWebhookEvent.exists?(
        stripe_event_id: @event[:id]
      )
        next :duplicate
      end

      update_order!(order)

      StripeWebhookEvent.create!(
        stripe_event_id: @event[:id],
        event_type: @event[:type],
        stripe_session_id: session[:id],
        processed_at: Time.current
      )

      :processed
    end
  end

  private

  def validate_event!
    unless @event[:id].is_a?(String) &&
           @event[:id].present? &&
           @event[:livemode] == false &&
           SUPPORTED_EVENTS.include?(@event[:type]) &&
           @event[:data].is_a?(Stripe::StripeObject) &&
           @event[:data][:object].is_a?(Stripe::StripeObject)
      raise InvalidEventError, "Invalid Stripe event"
    end
  end

  def validate_session!(session)
    unless session[:object] == "checkout.session" &&
           session[:id].is_a?(String) &&
           session[:id].match?(/\Acs_test_[a-zA-Z0-9]+\z/) &&
           session[:livemode] == false &&
           session[:mode] == "payment" &&
           session[:metadata].is_a?(Stripe::StripeObject)
      raise InvalidEventError, "Invalid Checkout Session"
    end

    validate_payment_status!(session)
  end

  def validate_payment_status!(session)
    valid_status = case @event[:type]
    when "checkout.session.completed"
      session[:status] == "complete" &&
        session[:payment_status] == "paid"
    when "checkout.session.expired"
      session[:status] == "expired" &&
        session[:payment_status] == "unpaid"
    end

    unless valid_status
      raise InvalidEventError, "Invalid payment status"
    end
  end

  def find_order!(session)
    public_id = session[:metadata][:order_public_id]

    unless public_id.is_a?(String) &&
           public_id.present? &&
           public_id == session[:client_reference_id]
      raise InvalidEventError, "Invalid order reference"
    end

    order = Order.lock.find_by(public_id: public_id)

    unless order && order.stripe_session_id.present?
      raise OrderNotReadyError, "Order is not ready"
    end

    order
  end

  def validate_order!(order, session)
    unless order.stripe_session_id == session[:id] &&
           session[:amount_total].is_a?(Integer) &&
           order.total_cents == session[:amount_total] &&
           order.currency == session[:currency]
      raise InvalidEventError, "Session does not match order"
    end
  end

  def update_order!(order)
    case @event[:type]
    when "checkout.session.completed"
      order.update!(status: "paid") unless order.status == "paid"
    when "checkout.session.expired"
      order.update!(status: "expired") if order.status == "pending"
    end
  end
end
