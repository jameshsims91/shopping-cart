import { render, screen } from '@testing-library/react'
import { describe, test, expect } from 'vitest'
import OrderDetails from '../src/orders/OrderDetails'

const order = {
  public_id: '11111111-1111-4111-8111-111111111111',
  status: 'pending',
  total_cents: 29497,
  currency: 'usd',
  items: [
    {
      product_name: 'Type 75 Mechanical Keyboard',
      quantity: 2,
      unit_price_cents: 12999,
      subtotal_cents: 25998,
    },
    {
      product_name: 'Grid XL Desk Mat',
      quantity: 1,
      unit_price_cents: 3499,
      subtotal_cents: 3499,
    },
  ],
}

describe('OrderDetails', () => {
  test('renders the order details heading', () => {
    render(<OrderDetails order={order} />)

    expect(
      screen.getByRole('heading', {
        name: 'Order details',
      })
    ).toBeInTheDocument()
  })

  test('displays the public order reference', () => {
    render(<OrderDetails order={order} />)

    expect(
      screen.getByText(order.public_id)
    ).toBeInTheDocument()
  })

  test('displays the pending order status', () => {
    render(<OrderDetails order={order} />)

    expect(
      screen.getByText('Pending', { exact: true })
    ).toBeInTheDocument()
  })

  test.each([
    ['paid', 'Paid'],
    ['failed', 'Failed'],
    ['expired', 'Expired'],
  ])('displays the %s order status', (status, label) => {
    render(
      <OrderDetails order={{ ...order, status }} />
    )

    expect(
      screen.getByText(label, { exact: true })
    ).toBeInTheDocument()
  })

  test('displays both product names', () => {
    render(<OrderDetails order={order} />)

    expect(
      screen.getByText('Type 75 Mechanical Keyboard')
    ).toBeInTheDocument()

    expect(
      screen.getByText('Grid XL Desk Mat')
    ).toBeInTheDocument()
  })

  test('displays quantities and unit prices', () => {
    render(<OrderDetails order={order} />)

    expect(
      screen.getByText('2 × $129.99')
    ).toBeInTheDocument()

    expect(
      screen.getByText('1 × $34.99')
    ).toBeInTheDocument()
  })

  test('displays item subtotals', () => {
    render(<OrderDetails order={order} />)

    expect(
      screen.getByText('$259.98', { exact: true })
    ).toBeInTheDocument()

    expect(
      screen.getByText('$34.99', { exact: true })
    ).toBeInTheDocument()
  })

  test('displays the authoritative order total', () => {
    render(<OrderDetails order={order} />)

    expect(
      screen.getByText('$294.97')
    ).toBeInTheDocument()
  })
})
