import { useState } from 'react'
import {
  render,
  screen,
  within,
} from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, test, expect, vi } from 'vitest'

import CategoryFilter from '../src/products/categories/CategoryFilter'

function FilterTestWrapper() {
  const [selectedCategory, setSelectedCategory] = useState('')

  return (
    <CategoryFilter
      selectedCategory={selectedCategory}
      onCategoryChange={setSelectedCategory}
    />
  )
}

describe('CategoryFilter', () => {
  test('renders an accessible category filter group', () => {
    render(<FilterTestWrapper />)

    expect(
      screen.getByRole('group', {
        name: 'Filter by category',
      }),
    ).toBeInTheDocument()
  })

  test('renders all five category buttons', () => {
    render(<FilterTestWrapper />)

    const group = screen.getByRole('group', {
      name: 'Filter by category',
    })

    const names = [
      'All Products',
      'Peripherals',
      'Workspace',
      'Connectivity',
      'Essentials',
    ]

    expect(
      within(group).getAllByRole('button'),
    ).toHaveLength(5)

    names.forEach((name) => {
      expect(
        within(group).getByRole('button', { name }),
      ).toBeInTheDocument()
    })
  })

  test('selects All Products initially', () => {
    render(<FilterTestWrapper />)

    expect(
      screen.getByRole('button', {
        name: 'All Products',
      }),
    ).toHaveAttribute('aria-pressed', 'true')
  })

  test('reflects the selected category prop', () => {
    render(
      <CategoryFilter
        selectedCategory="Workspace"
        onCategoryChange={vi.fn()}
      />
    )

    expect(
      screen.getByRole('button', {
        name: 'Workspace',
      }),
    ).toHaveAttribute('aria-pressed', 'true')

    expect(
      screen.getByRole('button', {
        name: 'All Products',
      }),
    ).toHaveAttribute('aria-pressed', 'false')
  })

  test('calls the category change handler', async () => {
    const user = userEvent.setup()
    const onCategoryChange = vi.fn()

    render(
      <CategoryFilter
        selectedCategory=""
        onCategoryChange={onCategoryChange}
      />
    )

    await user.click(
      screen.getByRole('button', {
        name: 'Connectivity',
      }),
    )

    expect(
      onCategoryChange,
    ).toHaveBeenCalledExactlyOnceWith('Connectivity')
  })

  test('maintains only one selected category', async () => {
    const user = userEvent.setup()

    render(<FilterTestWrapper />)

    await user.click(
      screen.getByRole('button', {
        name: 'Workspace',
      }),
    )

    await user.click(
      screen.getByRole('button', {
        name: 'Essentials',
      }),
    )

    const selectedButtons = screen.getAllByRole(
      'button',
      { pressed: true },
    )

    expect(selectedButtons).toHaveLength(1)

    expect(selectedButtons[0]).toHaveTextContent(
      'Essentials',
    )
  })

  test('clears the category using All Products', async () => {
    const user = userEvent.setup()

    render(<FilterTestWrapper />)

    await user.click(
      screen.getByRole('button', {
        name: 'Workspace',
      }),
    )

    await user.click(
      screen.getByRole('button', {
        name: 'All Products',
      }),
    )

    expect(
      screen.getByRole('button', {
        name: 'All Products',
      }),
    ).toHaveAttribute('aria-pressed', 'true')

    expect(
      screen.getByRole('button', {
        name: 'Workspace',
      }),
    ).toHaveAttribute('aria-pressed', 'false')
  })

  test('supports keyboard activation', async () => {
    const user = userEvent.setup()

    render(<FilterTestWrapper />)

    await user.tab()
    await user.tab()

    const button = screen.getByRole('button', {
      name: 'Peripherals',
    })

    expect(button).toHaveFocus()

    await user.keyboard('{Enter}')

    expect(button).toHaveAttribute(
      'aria-pressed',
      'true',
    )
  })
})
