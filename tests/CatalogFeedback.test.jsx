import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, test, expect, vi } from 'vitest'

import CatalogResults from '../src/products/results/CatalogResults'
import CatalogState from '../src/products/states/CatalogState'

describe('CatalogResults', () => {
  test.each([
    [12, 12],
    [3, 12],
    [0, 12],
    [0, 0],
    [1, 1],
  ])('displays %s of %s products', (count, total) => {
    const { container } = render(
      <CatalogResults
        resultCount={count}
        totalCount={total}
        hasActiveFilters={false}
        onClearFilters={vi.fn()}
      />
    )

    const message = container.querySelector(
      '[aria-live="polite"]'
    )

    expect(message).toHaveTextContent(
      `Showing ${count} of ${total} ${
        total === 1 ? 'product' : 'products'
      }`
    )

    expect(message).toHaveAttribute(
      'aria-atomic',
      'true'
    )
  })

  test('disables clearing when no filters are active', () => {
    render(
      <CatalogResults
        resultCount={12}
        totalCount={12}
        hasActiveFilters={false}
        onClearFilters={vi.fn()}
      />
    )

    expect(
      screen.getByRole('button', {
        name: 'Clear filters',
      })
    ).toBeDisabled()
  })

  test('calls the clear filters handler', async () => {
    const user = userEvent.setup()
    const onClearFilters = vi.fn()

    render(
      <CatalogResults
        resultCount={3}
        totalCount={12}
        hasActiveFilters={true}
        onClearFilters={onClearFilters}
      />
    )

    await user.click(
      screen.getByRole('button', {
        name: 'Clear filters',
      })
    )

    expect(onClearFilters).toHaveBeenCalledTimes(1)
  })
})

describe('CatalogState', () => {
  test('displays the accessible loading message', () => {
    render(<CatalogState state="loading" />)

    expect(
      screen.getByRole('status')
    ).toHaveTextContent('Loading products...')

    expect(
      screen.queryByRole('button')
    ).not.toBeInTheDocument()
  })

  test('displays an accessible error message', () => {
    render(
      <CatalogState
        state="error"
        onAction={vi.fn()}
      />
    )

    expect(
      screen.getByRole('alert')
    ).toHaveTextContent('Unable to load products.')
  })

  test('calls the retry handler', async () => {
    const user = userEvent.setup()
    const retry = vi.fn()

    render(
      <CatalogState
        state="error"
        onAction={retry}
      />
    )

    await user.click(
      screen.getByRole('button', {
        name: 'Try again',
      })
    )

    expect(retry).toHaveBeenCalledTimes(1)
  })

  test('displays the empty catalog state', () => {
    render(<CatalogState state="empty" />)

    expect(
      screen.getByRole('heading', {
        name: 'No products available.',
      })
    ).toBeInTheDocument()

    expect(
      screen.queryByRole('button')
    ).not.toBeInTheDocument()
  })

  test('displays the no-results state', () => {
    render(
      <CatalogState
        state="no-results"
        onAction={vi.fn()}
      />
    )

    expect(
      screen.getByRole('status')
    ).toHaveTextContent('No matching products found.')
  })

  test('allows customers to clear filters from no results', async () => {
    const user = userEvent.setup()
    const onClearFilters = vi.fn()

    render(
      <CatalogState
        state="no-results"
        onAction={onClearFilters}
      />
    )

    await user.click(
      screen.getByRole('button', {
        name: 'Clear search and filters',
      })
    )

    expect(onClearFilters).toHaveBeenCalledTimes(1)
  })
})
