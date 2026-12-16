import styles from './OrderDetails.module.css'

const STATUS_LABELS = {
  pending: 'Pending',
  paid: 'Paid',
  failed: 'Failed',
  expired: 'Expired',
}

const currencyFormatter = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
})

function formatMoney(cents) {
  return currencyFormatter.format(cents / 100)
}

function OrderDetails({ order }) {
  return (
    <section
      className={styles.orderDetails}
      aria-labelledby="order-details-heading"
    >
      <header className={styles.header}>
        <h2 id="order-details-heading">
          Order details
        </h2>

        <span className={styles.status}>
          {STATUS_LABELS[order.status]}
        </span>
      </header>

      <div className={styles.reference}>
        <span>Order reference</span>
        <p>{order.public_id}</p>
      </div>

      <ul className={styles.items}>
        {order.items.map((item, index) => (
          <li
            className={styles.item}
            key={`${order.public_id}-${index}`}
          >
            <div className={styles.itemDescription}>
              <h3>{item.product_name}</h3>

              <p>
                {item.quantity} × {formatMoney(item.unit_price_cents)}
              </p>
            </div>

            <strong>
              {formatMoney(item.subtotal_cents)}
            </strong>
          </li>
        ))}
      </ul>

      <dl className={styles.total}>
        <dt>Order total</dt>
        <dd>{formatMoney(order.total_cents)}</dd>
      </dl>
    </section>
  )
}

export default OrderDetails
