import { useState } from 'react'
import {
  render,
  screen,
  within,
} from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, test, expect, vi } from 'vitest'

import ProductSort from '../src/products/sorting/ProductSort'

function SortTestWrapper() {
  const [sortOption, setSortOption] =
    useState('featured')

  return (
    <ProductSort
      sortOption={sortOption}
      onSortChange={setSortOption}
    />
  )
}

describe('ProductSort', () => {
  test('renders an accessible sorting dropdown', () => {
    render(<SortTestWrapper />)

    expect(
      screen.getByRole('combobox', {
        name: 'Sort by',
      }),
    ).toBeInTheDocument()
  })

  test('renders all five sorting options', () => {
    render(<SortTestWrapper />)

    const dropdown = screen.getByRole('combobox')

    expect(
      within(dropdown).getAllByRole('option'),
    ).toHaveLength(5)

    const labels = [
      'Featured',
      'Price: Low to High',
      'Price: High to Low',
      'Name: A–Z',
      'Name: Z–A',
    ]

    labels.forEach((name) => {
      expect(
        within(dropdown).getByRole('option', {
          name,
        }),
      ).toBeInTheDocument()
    })
  })

  test('selects Featured initially', () => {
    render(<SortTestWrapper />)

    expect(
      screen.getByRole('combobox'),
    ).toHaveValue('featured')
  })

  test('reflects the supplied sorting preference', () => {
    render(
      <ProductSort
        sortOption="price-desc"
        onSortChange={vi.fn()}
      />
    )

    expect(
      screen.getByRole('combobox'),
    ).toHaveValue('price-desc')
  })

  test('calls the sorting change handler', async () => {
    const user = userEvent.setup()
    const onSortChange = vi.fn()

    render(
      <ProductSort
        sortOption="featured"
        onSortChange={onSortChange}
      />
    )

    await user.selectOptions(
      screen.getByRole('combobox'),
      'price-asc',
    )

    expect(
      onSortChange,
    ).toHaveBeenCalledExactlyOnceWith('price-asc')
  })

  test('updates the controlled sorting selection', async () => {
    const user = userEvent.setup()

    render(<SortTestWrapper />)

    const dropdown = screen.getByRole('combobox')

    await user.selectOptions(dropdown, 'name-asc')

    expect(dropdown).toHaveValue('name-asc')
  })

  test('allows customers to restore Featured sorting', async () => {
    const user = userEvent.setup()

    render(<SortTestWrapper />)

    const dropdown = screen.getByRole('combobox')

    await user.selectOptions(dropdown, 'price-desc')
    await user.selectOptions(dropdown, 'featured')

    expect(dropdown).toHaveValue('featured')
  })

  test('supports keyboard focus', async () => {
    const user = userEvent.setup()

    render(<SortTestWrapper />)

    await user.tab()

    expect(
      screen.getByRole('combobox'),
    ).toHaveFocus()
  })
})
