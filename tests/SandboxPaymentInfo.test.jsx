import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, test, expect, vi } from 'vitest'
import SandboxPaymentInfo from
  '../src/components/SandboxPaymentInfo/SandboxPaymentInfo'

describe('SandboxPaymentInfo', () => {
  test('renders an accessible sandbox payment section', () => {
    render(<SandboxPaymentInfo />)

    expect(
      screen.getByRole('region', {
        name: 'Sandbox payment',
      })
    ).toBeInTheDocument()
  })

  test('displays both Stripe test card numbers', () => {
    render(<SandboxPaymentInfo />)

    expect(
      screen.getByText('4242 4242 4242 4242')
    ).toBeInTheDocument()

    expect(
      screen.getByText('4000 0000 0000 0002')
    ).toBeInTheDocument()
  })

  test('displays example checkout information', () => {
    render(<SandboxPaymentInfo />)

    expect(screen.getByText('12/34')).toBeInTheDocument()
    expect(screen.getByText('123')).toBeInTheDocument()
    expect(screen.getByText('10001')).toBeInTheDocument()
  })

  test('warns against using real payment information', () => {
    render(<SandboxPaymentInfo />)

    expect(
      screen.getByText(/never enter real card details/i)
    ).toBeInTheDocument()
  })

  test.each([
    ['successful payment', '4242424242424242'],
    ['declined payment', '4000000000000002'],
  ])('copies the %s card', async (label, number) => {
    const user = userEvent.setup()
    const writeText = vi.spyOn(
      navigator.clipboard,
      'writeText'
    )

    try {
      render(<SandboxPaymentInfo />)

      await user.click(
        screen.getByRole('button', {
          name: `Copy ${label} card`,
        })
      )

      expect(writeText).toHaveBeenCalledWith(number)

      expect(
        await screen.findByRole('status')
      ).toHaveTextContent(/card copied/i)
    } finally {
      writeText.mockRestore()
    }
  })

  test('handles clipboard failures gracefully', async () => {
    const user = userEvent.setup()

    const writeText = vi.spyOn(
      navigator.clipboard,
      'writeText'
    ).mockRejectedValue(new Error('Clipboard unavailable'))

    try {
      render(<SandboxPaymentInfo />)

      await user.click(
        screen.getByRole('button', {
          name: 'Copy successful payment card',
        })
      )

      expect(
        await screen.findByRole('status')
      ).toHaveTextContent(/unable to copy/i)
    } finally {
      writeText.mockRestore()
    }
  })
})
