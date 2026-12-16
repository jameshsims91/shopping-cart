class StripeSubscriptionReconciliation
  class InvalidEventError < StandardError; end
  class SubscriptionNotReadyError < StandardError; end

  CHECKOUT_EVENTS = [
    "checkout.session.completed",
    "checkout.session.expired"
  ].freeze

  LIFECYCLE_EVENTS = [
    "customer.subscription.created",
    "customer.subscription.updated",
    "customer.subscription.deleted"
  ].freeze

  INVOICE_EVENTS = [
    "invoice.paid",
    "invoice.payment_failed"
  ].freeze

  SUPPORTED_EVENTS = (
    CHECKOUT_EVENTS +
    LIFECYCLE_EVENTS +
    INVOICE_EVENTS
  ).freeze

  STRIPE_STATUSES = %w[
    incomplete
    incomplete_expired
    trialing
    active
    past_due
    canceled
    unpaid
    paused
  ].freeze

  PUBLIC_ID_PATTERN =
    /\A[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\z/i

  def initialize(event, client: nil)
    @event = event
    @client = client
  end

  def process
    validate_event!

    unless CHECKOUT_EVENTS.include?(@event[:type])
      return process_lifecycle_event!
    end

    session = @event[:data][:object]

    validate_session!(session)

    public_id = session[:metadata][:subscription_public_id]

    if public_id.blank? &&
       !Subscription.exists?(stripe_session_id: session[:id])
      return :ignored
    end

    validate_reference!(session, public_id)

    Subscription.transaction(requires_new: true) do
      subscription = find_subscription!(public_id)

      validate_subscription!(subscription, session)

      if StripeWebhookEvent.exists?(
        stripe_event_id: @event[:id]
      )
        next :duplicate
      end

      case @event[:type]
      when "checkout.session.completed"
        complete_checkout!(subscription, session)
      when "checkout.session.expired"
        expire_checkout!(subscription)
      end

      StripeWebhookEvent.create!(
        stripe_event_id: @event[:id],
        event_type: @event[:type],
        stripe_session_id: session[:id],
        stripe_subscription_id: subscription.stripe_subscription_id,
        processed_at: Time.current
      )

      :processed
    end
  end

  private

  def stripe_client
    @client ||= StripeGateway.client
  end

  def validate_event!
    unless @event[:id].is_a?(String) &&
           @event[:id].present? &&
           @event[:livemode] == false &&
           SUPPORTED_EVENTS.include?(@event[:type]) &&
           @event[:data].is_a?(Stripe::StripeObject) &&
           @event[:data][:object].is_a?(Stripe::StripeObject)
      raise InvalidEventError, "Invalid subscription event"
    end
  end

  def validate_session!(session, event_type: @event[:type])
    unless session[:object] == "checkout.session" &&
           session[:id].is_a?(String) &&
           session[:id].match?(/\Acs_test_[a-zA-Z0-9]+\z/) &&
           session[:livemode] == false &&
           session[:mode] == "subscription" &&
           session[:metadata].is_a?(Stripe::StripeObject)
      raise InvalidEventError, "Invalid subscription Checkout Session"
    end

    valid_status = case event_type
    when "checkout.session.completed"
      session[:status] == "complete" &&
        session[:payment_status] == "paid"
    when "checkout.session.expired"
      session[:status] == "expired" &&
        session[:payment_status] == "unpaid"
    end

    unless valid_status
      raise InvalidEventError, "Invalid checkout payment status"
    end
  end

  def validate_reference!(session, public_id)
    unless public_id.is_a?(String) &&
           public_id.match?(PUBLIC_ID_PATTERN) &&
           public_id == session[:client_reference_id]
      raise InvalidEventError, "Invalid subscription reference"
    end
  end

  def find_subscription!(public_id)
    subscription = Subscription.lock.find_by(
      public_id: public_id
    )

    unless subscription && subscription.stripe_session_id.present?
      raise SubscriptionNotReadyError, "Subscription is not ready"
    end

    subscription
  end

  def validate_subscription!(subscription, session)
    unless subscription.stripe_session_id == session[:id] &&
           session[:amount_total].is_a?(Integer) &&
           subscription.amount_cents == session[:amount_total] &&
           subscription.currency == session[:currency]
      raise InvalidEventError, "Session does not match subscription"
    end
  end

  def complete_checkout!(subscription, session)
    synchronize_subscription!(
      subscription,
      session[:subscription],
      session[:customer]
    )
  end

  def synchronize_subscription!(
    subscription,
    subscription_id,
    customer_id
  )
    validate_stripe_identifiers!(
      subscription,
      subscription_id,
      customer_id
    )

    remote_subscription =
      stripe_client.v1.subscriptions.retrieve(
        subscription_id
      )

    validate_remote_subscription!(
      subscription,
      remote_subscription,
      subscription_id,
      customer_id
    )

    item = validate_subscription_item!(
      subscription,
      remote_subscription
    )

    subscription.update!(
      checkout_status: "completed",
      stripe_subscription_id: subscription_id,
      stripe_customer_id: customer_id,
      stripe_status: remote_subscription[:status],
      current_period_start: Time.zone.at(
        item[:current_period_start]
      ),
      current_period_end: Time.zone.at(
        item[:current_period_end]
      ),
      cancel_at_period_end: cancellation_scheduled?(
        remote_subscription,
        item
      )
    )
  end

  def cancellation_scheduled?(remote_subscription, item)
    return true if remote_subscription[:cancel_at_period_end] == true

    cancel_at = remote_subscription[:cancel_at]

    cancel_at.is_a?(Integer) &&
      cancel_at == item[:current_period_end]
  end

  def validate_stripe_identifiers!(
    subscription,
    subscription_id,
    customer_id
  )
    unless subscription_id.is_a?(String) &&
           subscription_id.match?(/\Asub_[a-zA-Z0-9]+\z/) &&
           customer_id.is_a?(String) &&
           customer_id.match?(/\Acus_[a-zA-Z0-9]+\z/)
      raise InvalidEventError, "Invalid Stripe identifiers"
    end

    if subscription.stripe_subscription_id.present? &&
       subscription.stripe_subscription_id != subscription_id
      raise InvalidEventError, "Subscription identifier mismatch"
    end

    if subscription.stripe_customer_id.present? &&
       subscription.stripe_customer_id != customer_id
      raise InvalidEventError, "Customer identifier mismatch"
    end
  end

  def validate_remote_subscription!(
    subscription,
    remote_subscription,
    subscription_id,
    customer_id
  )
    unless remote_subscription.is_a?(Stripe::StripeObject) &&
           remote_subscription[:object] == "subscription" &&
           remote_subscription[:livemode] == false &&
           remote_subscription[:id] == subscription_id &&
           remote_subscription[:customer] == customer_id &&
           remote_subscription[:currency] == subscription.currency &&
           remote_subscription[:metadata].is_a?(Stripe::StripeObject) &&
           remote_subscription[:metadata][:subscription_public_id] ==
             subscription.public_id &&
           STRIPE_STATUSES.include?(remote_subscription[:status]) &&
           [ true, false ].include?(remote_subscription[:cancel_at_period_end])
      raise InvalidEventError, "Invalid remote subscription"
    end
  end

  def validate_subscription_item!(subscription, remote_subscription)
    items = remote_subscription[:items]

    unless items.is_a?(Stripe::StripeObject) &&
           items[:has_more] == false &&
           items[:data].is_a?(Array) &&
           items[:data].length == 1
      raise InvalidEventError, "Invalid subscription items"
    end

    item = items[:data].first
    price = item[:price]

    unless price.is_a?(Stripe::StripeObject) &&
           price[:id] == subscription.stripe_price_id &&
           price[:livemode] == false &&
           price[:unit_amount] == subscription.amount_cents &&
           price[:currency] == subscription.currency &&
           price[:type] == "recurring" &&
           price[:recurring].is_a?(Stripe::StripeObject) &&
           price[:recurring][:interval] == subscription.billing_interval &&
           price[:recurring][:interval_count] == subscription.interval_count &&
           item[:quantity] == 1
      raise InvalidEventError, "Subscription price mismatch"
    end

    period_start = item[:current_period_start]
    period_end = item[:current_period_end]

    unless period_start.is_a?(Integer) &&
           period_end.is_a?(Integer) &&
           period_start.positive? &&
           period_end > period_start
      raise InvalidEventError, "Invalid subscription billing period"
    end

    item
  end

  def process_lifecycle_event!
    object = @event[:data][:object]

    reference = lifecycle_reference(object)

    return :ignored unless reference

    subscription_id = reference.fetch(:subscription_id)
    customer_id = reference.fetch(:customer_id)
    public_id = reference.fetch(:public_id)

    Subscription.transaction(requires_new: true) do
      subscription = Subscription.lock.find_by(
        stripe_subscription_id: subscription_id
      )

      if subscription.nil? && public_id.blank?
        next :ignored
      end

      subscription ||= find_subscription!(public_id)

      if public_id.present? &&
        public_id != subscription.public_id
        raise InvalidEventError, "Subscription reference mismatch"
      end

      validate_stripe_identifiers!(
        subscription,
        subscription_id,
        customer_id
      )

      if StripeWebhookEvent.exists?(
        stripe_event_id: @event[:id]
      )
        next :duplicate
      end

      unless subscription.checkout_status == "completed"
        verify_original_checkout!(
          subscription,
          subscription_id,
          customer_id
        )
      end

      synchronize_subscription!(
        subscription,
        subscription_id,
        customer_id
      )

      StripeWebhookEvent.create!(
        stripe_event_id: @event[:id],
        event_type: @event[:type],
        stripe_session_id: subscription.stripe_session_id,
        stripe_subscription_id: subscription_id,
        processed_at: Time.current
      )

      :processed
    end
  end

  def lifecycle_reference(object)
    unless object[:livemode] == false
      raise InvalidEventError, "Invalid lifecycle event mode"
    end

    if LIFECYCLE_EVENTS.include?(@event[:type])
      unless object[:object] == "subscription"
        raise InvalidEventError, "Invalid subscription object"
      end

      subscription_id = object[:id]
      metadata = object[:metadata]
    else
      unless object[:object] == "invoice"
        raise InvalidEventError, "Invalid invoice object"
      end

      parent = object[:parent]

      return nil if parent.nil?

      unless parent.is_a?(Stripe::StripeObject)
        raise InvalidEventError, "Invalid invoice parent"
      end

      return nil unless parent[:type] == "subscription_details"

      details = parent[:subscription_details]

      unless details.is_a?(Stripe::StripeObject)
        raise InvalidEventError, "Invalid invoice subscription details"
      end

      subscription_id = details[:subscription]
      metadata = details[:metadata]
    end

    unless subscription_id.is_a?(String) &&
          subscription_id.match?(/\Asub_[a-zA-Z0-9]+\z/)
      raise InvalidEventError, "Invalid Stripe subscription identifier"
    end

    customer_id = object[:customer]

    unless customer_id.is_a?(String) &&
          customer_id.match?(/\Acus_[a-zA-Z0-9]+\z/)
      raise InvalidEventError, "Invalid Stripe customer identifier"
    end

    unless metadata.nil? ||
          metadata.is_a?(Stripe::StripeObject)
      raise InvalidEventError, "Invalid subscription metadata"
    end

    public_id = metadata&.[](:subscription_public_id)

    if public_id.present? &&
      !(public_id.is_a?(String) &&
        public_id.match?(PUBLIC_ID_PATTERN))
      raise InvalidEventError, "Invalid subscription reference"
    end

    {
      subscription_id: subscription_id,
      customer_id: customer_id,
      public_id: public_id
    }
  end

  def verify_original_checkout!(
    subscription,
    subscription_id,
    customer_id
  )
    unless subscription.stripe_session_id.present?
      raise SubscriptionNotReadyError, "Checkout is not ready"
    end

    session =
      stripe_client.v1.checkout.sessions.retrieve(
        subscription.stripe_session_id
      )

    unless session.is_a?(Stripe::StripeObject)
      raise InvalidEventError, "Invalid original Checkout Session"
    end

    unless session[:status] == "complete" &&
          session[:payment_status] == "paid"
      raise SubscriptionNotReadyError, "Checkout payment is not ready"
    end

    validate_session!(
      session,
      event_type: "checkout.session.completed"
    )

    validate_reference!(
      session,
      subscription.public_id
    )

    unless session[:metadata][:subscription_public_id] ==
          subscription.public_id &&
          session[:subscription] == subscription_id &&
          session[:customer] == customer_id
      raise InvalidEventError, "Original checkout identity mismatch"
    end

    validate_subscription!(subscription, session)
  end

  def expire_checkout!(subscription)
    if subscription.checkout_status == "pending"
      subscription.update!(checkout_status: "expired")
    end
  end
end
