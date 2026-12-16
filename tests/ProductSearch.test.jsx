import { useState } from 'react'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, test, expect, vi } from 'vitest'

import ProductSearch from '../src/products/search/ProductSearch'

function SearchTestWrapper() {
  const [searchQuery, setSearchQuery] = useState('')

  return (
    <ProductSearch
      searchQuery={searchQuery}
      onSearchChange={setSearchQuery}
    />
  )
}

describe('ProductSearch', () => {
  test('renders an accessible search input', () => {
    render(
      <ProductSearch
        searchQuery=""
        onSearchChange={vi.fn()}
      />
    )

    expect(
      screen.getByRole('searchbox', {
        name: 'Search products',
      }),
    ).toBeInTheDocument()
  })

  test('displays the search placeholder', () => {
    render(
      <ProductSearch
        searchQuery=""
        onSearchChange={vi.fn()}
      />
    )

    expect(
      screen.getByRole('searchbox'),
    ).toHaveAttribute(
      'placeholder',
      'Search products...',
    )
  })

  test('displays the supplied search query', () => {
    render(
      <ProductSearch
        searchQuery="keyboard"
        onSearchChange={vi.fn()}
      />
    )

    expect(
      screen.getByRole('searchbox'),
    ).toHaveValue('keyboard')
  })

  test('calls the change handler when typing', async () => {
    const user = userEvent.setup()
    const onSearchChange = vi.fn()

    render(
      <ProductSearch
        searchQuery=""
        onSearchChange={onSearchChange}
      />
    )

    await user.type(
      screen.getByRole('searchbox'),
      'k',
    )

    expect(onSearchChange).toHaveBeenCalledExactlyOnceWith(
      'k',
    )
  })

  test('updates the controlled search input', async () => {
    const user = userEvent.setup()

    render(<SearchTestWrapper />)

    const search = screen.getByRole('searchbox')

    await user.type(search, 'wireless')

    expect(search).toHaveValue('wireless')
  })

  test('allows the search query to be cleared', async () => {
    const user = userEvent.setup()

    render(<SearchTestWrapper />)

    const search = screen.getByRole('searchbox')

    await user.type(search, 'keyboard')
    await user.clear(search)

    expect(search).toHaveValue('')
  })

  test('supports keyboard navigation', async () => {
    const user = userEvent.setup()

    render(<SearchTestWrapper />)

    await user.tab()

    expect(
      screen.getByRole('searchbox'),
    ).toHaveFocus()
  })
})
