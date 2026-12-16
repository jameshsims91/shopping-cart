import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, test, expect } from 'vitest'
import { MemoryRouter, useLocation } from 'react-router'

import Footer from '../src/footer/Footer'

function LocationDisplay() {
  const { pathname, search } = useLocation()

  return (
    <output data-testid="current-route">
      {pathname}{search}
    </output>
  )
}

function renderFooter(initialRoute = '/') {
  return render(
    <MemoryRouter initialEntries={[initialRoute]}>
      <Footer />
      <LocationDisplay />
    </MemoryRouter>
  )
}

describe('Footer', () => {
  test('renders the semantic footer landmark', () => {
    renderFooter()

    expect(
      screen.getByRole('contentinfo'),
    ).toBeInTheDocument()
  })

  test('displays the brand and tagline', () => {
    renderFooter()

    expect(
      screen.getByRole('link', {
        name: 'STACK / SUPPLY home',
      }),
    ).toBeInTheDocument()

    expect(
      screen.getByText(
        'Upgrade your workspace. Elevate your workflow.',
      ),
    ).toBeInTheDocument()
  })

  test('navigates home when the brand is clicked', async () => {
    const user = userEvent.setup()

    renderFooter('/shop')

    await user.click(
      screen.getByRole('link', {
        name: 'STACK / SUPPLY home',
      }),
    )

    expect(
      screen.getByTestId('current-route').textContent,
    ).toBe('/')
  })

  test('provides distinct navigation landmarks', () => {
    renderFooter()

    expect(
      screen.getByRole('navigation', {
        name: 'Footer navigation',
      }),
    ).toBeInTheDocument()

    expect(
      screen.getByRole('navigation', {
        name: 'Footer categories',
      }),
    ).toBeInTheDocument()
  })

  test.each([
    ['Home', '/'],
    ['Shop All Products', '/shop'],
    ['PLUS Membership', '/membership'],
    ['Your Cart', '/cart'],
  ])('links %s to the correct route', (name, route) => {
    renderFooter()

    const navigation = screen.getByRole('navigation', {
      name: 'Footer navigation',
    })

    expect(
      within(navigation).getByRole('link', { name }),
    ).toHaveAttribute('href', route)
  })

  test('displays exactly four category links', () => {
    renderFooter()

    const navigation = screen.getByRole('navigation', {
      name: 'Footer categories',
    })

    expect(
      within(navigation).getAllByRole('link'),
    ).toHaveLength(4)
  })

  test.each([
    'Peripherals',
    'Workspace',
    'Connectivity',
    'Essentials',
  ])('links %s to the correct category URL', (category) => {
    renderFooter()

    const navigation = screen.getByRole('navigation', {
      name: 'Footer categories',
    })

    expect(
      within(navigation).getByRole('link', {
        name: category,
      }),
    ).toHaveAttribute(
      'href',
      `/shop?category=${category}`,
    )
  })

  test('navigates to the selected category', async () => {
    const user = userEvent.setup()

    renderFooter()

    await user.click(
      screen.getByRole('link', {
        name: 'Workspace',
      }),
    )

    expect(
      screen.getByTestId('current-route').textContent,
    ).toBe('/shop?category=Workspace')
  })

  test.each([
    [
      'View source code',
      'https://github.com/jameshsims91/shopping-cart',
    ],
    [
      'Developer portfolio',
      'https://jameshsims.tech/',
    ],
  ])('provides a secure external link for %s', (name, url) => {
    renderFooter()

    const link = screen.getByRole('link', { name })

    expect(link).toHaveAttribute('href', url)
    expect(link).toHaveAttribute('target', '_blank')
    expect(link).toHaveAttribute(
      'rel',
      'noopener noreferrer',
    )
  })

  test('displays the current copyright year', () => {
    renderFooter()

    const currentYear = new Date().getFullYear()

    expect(
      screen.getByText(
        `© ${currentYear} STACK / SUPPLY`,
      ),
    ).toBeInTheDocument()
  })

  test('displays the demonstration storefront disclaimer', () => {
    renderFooter()

    expect(
      screen.getByText(
        'Demonstration storefront · No real purchases or payments',
      ),
    ).toBeInTheDocument()
  })

  test('supports keyboard navigation through footer links', async () => {
    const user = userEvent.setup()

    renderFooter('/shop')

    const brandLink = screen.getByRole('link', {
      name: 'STACK / SUPPLY home',
    })

    await user.tab()

    expect(brandLink).toHaveFocus()

    await user.keyboard('{Enter}')

    expect(
      screen.getByTestId('current-route').textContent,
    ).toBe('/')
  })

  test('navigates to the membership page from the footer', async () => {
    const user = userEvent.setup()

    renderFooter('/shop')

    const navigation = screen.getByRole('navigation', {
      name: 'Footer navigation',
    })

    await user.click(
      within(navigation).getByRole('link', {
        name: 'PLUS Membership',
      })
    )

    expect(
      screen.getByTestId('current-route')
    ).toHaveTextContent('/membership')
  })
})
