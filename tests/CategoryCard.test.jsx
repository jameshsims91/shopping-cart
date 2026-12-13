import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, test, expect } from 'vitest'
import { MemoryRouter, useLocation } from 'react-router'

import CategoryCard from '../src/products/categories/CategoryCard'
import categories from '../src/products/categories/categories'

const mockCategory = categories[0]

function LocationDisplay() {
  const { pathname, search } = useLocation()

  return (
    <output data-testid="current-route">
      {pathname}{search}
    </output>
  )
}

function renderCategoryCard(category = mockCategory) {
  return render(
    <MemoryRouter>
      <CategoryCard category={category} />
      <LocationDisplay />
    </MemoryRouter>
  )
}

describe('CategoryCard', () => {
  test('renders the category name and description', () => {
    renderCategoryCard()

    expect(
      screen.getByRole('heading', {
        name: mockCategory.name,
        level: 3,
      }),
    ).toBeInTheDocument()

    expect(
      screen.getByText(mockCategory.description),
    ).toBeInTheDocument()
  })

  test('renders a single accessible category link', () => {
    renderCategoryCard()

    expect(screen.getAllByRole('link')).toHaveLength(1)

    expect(
      screen.getByRole('link', {
        name: 'Explore Peripherals',
      }),
    ).toBeInTheDocument()
  })

  test('renders the original category image', () => {
    renderCategoryCard()

    const image = screen.getByAltText('')

    expect(image).toHaveAttribute(
      'src',
      `${import.meta.env.BASE_URL}images/products/type-75-keyboard.webp`,
    )
  })

  test('configures decorative images for lazy loading', () => {
    renderCategoryCard()

    const image = screen.getByAltText('')

    expect(image).toHaveAttribute('alt', '')
    expect(image).toHaveAttribute('loading', 'lazy')
    expect(image).toHaveAttribute('decoding', 'async')
    expect(image).toHaveAttribute('width', '1200')
    expect(image).toHaveAttribute('height', '1200')
  })

  test.each([
    ['Peripherals', '/shop?category=Peripherals'],
    ['Workspace', '/shop?category=Workspace'],
    ['Connectivity', '/shop?category=Connectivity'],
    ['Essentials', '/shop?category=Essentials'],
  ])('links %s to the correct category URL', (name, url) => {
    const category = categories.find(
      (item) => item.name === name,
    )

    renderCategoryCard(category)

    expect(
      screen.getByRole('link', {
        name: `Explore ${name}`,
      }),
    ).toHaveAttribute('href', url)
  })

  test('encodes special characters in category names', () => {
    const category = {
      ...mockCategory,
      name: 'Desk & Office',
    }

    renderCategoryCard(category)

    expect(
      screen.getByRole('link', {
        name: 'Explore Desk & Office',
      }),
    ).toHaveAttribute(
      'href',
      '/shop?category=Desk%20%26%20Office',
    )
  })

  test('navigates when the category card is clicked', async () => {
    const user = userEvent.setup()

    renderCategoryCard()

    await user.click(
      screen.getByRole('link', {
        name: 'Explore Peripherals',
      }),
    )

    expect(
      screen.getByTestId('current-route'),
    ).toHaveTextContent('/shop?category=Peripherals')
  })

  test('supports keyboard navigation', async () => {
    const user = userEvent.setup()

    renderCategoryCard()

    const link = screen.getByRole('link', {
      name: 'Explore Peripherals',
    })

    await user.tab()

    expect(link).toHaveFocus()

    await user.keyboard('{Enter}')

    expect(
      screen.getByTestId('current-route'),
    ).toHaveTextContent('/shop?category=Peripherals')
  })
})
