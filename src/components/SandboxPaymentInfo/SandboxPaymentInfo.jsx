import { useId, useState } from 'react'
import styles from './SandboxPaymentInfo.module.css'

const TEST_CARDS = [
  {
    id: 'approved',
    label: 'Successful payment',
    number: '4242 4242 4242 4242',
  },
  {
    id: 'declined',
    label: 'Declined payment',
    number: '4000 0000 0000 0002',
  },
]

function SandboxPaymentInfo() {
  const headingId = useId()
  const [feedback, setFeedback] = useState('')

  async function copyCard(card) {
    try {
      await navigator.clipboard.writeText(
        card.number.replaceAll(' ', '')
      )

      setFeedback(`${card.label} card copied.`)
    } catch {
      setFeedback(
        'Unable to copy. Select and copy the card number manually.'
      )
    }
  }

  return (
    <section
      className={styles.sandboxCard}
      aria-labelledby={headingId}
    >
      <h3
        id={headingId}
        className={styles.heading}
      >
        Sandbox payment
      </h3>

      <p className={styles.description}>
        Try checkout without spending real money.
      </p>

      <div className={styles.cards}>
        {TEST_CARDS.map((card) => (
          <div
            key={card.id}
            className={styles.cardDetails}
          >
            <span
              className={
                card.id === 'approved'
                  ? styles.approved
                  : styles.declined
              }
            >
              {card.label}
            </span>

            <div className={styles.cardRow}>
              <code className={styles.cardNumber}>
                {card.number}
              </code>

              <button
                type="button"
                className={styles.copyButton}
                aria-label={`Copy ${card.label.toLowerCase()} card`}
                onClick={() => copyCard(card)}
              >
                Copy
              </button>
            </div>
          </div>
        ))}
      </div>

      <dl className={styles.testDetails}>
        <div>
          <dt>Expiry</dt>
          <dd>12/34</dd>
        </div>

        <div>
          <dt>CVC</dt>
          <dd>123</dd>
        </div>

        <div>
          <dt>ZIP</dt>
          <dd>10001</dd>
        </div>
      </dl>

      {feedback && (
        <p
          className={styles.feedback}
          role="status"
        >
          {feedback}
        </p>
      )}

      <p className={styles.disclaimer}>
        Use fictional customer information.
        Never enter real card details.
      </p>
    </section>
  )
}

export default SandboxPaymentInfo
