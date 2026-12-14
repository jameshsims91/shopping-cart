import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { describe, expect, test, vi } from 'vitest'

import ProductDetailsState from '../src/products/details/ProductDetailsState'

function renderState(state, onRetry = vi.fn()) {
  return render(
    <MemoryRouter>
      <ProductDetailsState
        state={state}
        onRetry={onRetry}
      />
    </MemoryRouter>
  )
}

describe('ProductDetailsState', () => {
  test('provides an accessible loading message', () => {
    renderState('loading')

    expect(
      screen.getByRole('status'),
    ).toHaveTextContent('Loading product...')

    expect(
      screen.queryByRole('button'),
    ).not.toBeInTheDocument()
  })

  test('hides decorative loading skeletons from assistive technology', () => {
    const { container } = renderState('loading')

    expect(
      container.querySelector('[aria-hidden="true"]'),
    ).toBeInTheDocument()
  })

  test('announces API errors accessibly', () => {
    renderState('error')

    expect(
      screen.getByRole('alert'),
    ).toHaveTextContent('Unable to load product.')

    expect(
      screen.getByRole('heading', {
        level: 1,
        name: 'Unable to load product.',
      }),
    ).toBeInTheDocument()
  })

  test('calls the retry callback when requested', async () => {
    const user = userEvent.setup()
    const mockRetry = vi.fn()

    renderState('error', mockRetry)

    await user.click(
      screen.getByRole('button', {
        name: 'Try again',
      }),
    )

    expect(mockRetry).toHaveBeenCalledTimes(1)
  })

  test('provides a Shop link in the error state', () => {
    renderState('error')

    expect(
      screen.getByRole('link', {
        name: 'Return to Shop',
      }),
    ).toHaveAttribute('href', '/shop')
  })

  test('displays the missing product message', () => {
    renderState('not-found')

    expect(
      screen.getByRole('status'),
    ).toHaveTextContent('Product not found')

    expect(
      screen.getByRole('heading', {
        level: 1,
        name: 'Product not found',
      }),
    ).toBeInTheDocument()
  })

  test('does not offer a retry for a missing product', () => {
    renderState('not-found')

    expect(
      screen.queryByRole('button', {
        name: 'Try again',
      }),
    ).not.toBeInTheDocument()
  })

  test('provides a Shop link in the not-found state', () => {
    renderState('not-found')

    expect(
      screen.getByRole('link', {
        name: 'Return to Shop',
      }),
    ).toHaveAttribute('href', '/shop')
  })
})
