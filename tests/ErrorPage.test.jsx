import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { describe, test, expect } from 'vitest'
import ErrorPage from '../src/error/ErrorPage'

function renderErrorPage() {
  return render(
    <MemoryRouter>
      <ErrorPage />
    </MemoryRouter>
  )
}

describe('ErrorPage', () => {
  test('renders the page-not-found heading', () => {
    renderErrorPage()

    expect(
      screen.getByRole('heading', {
        level: 1,
        name: 'Page not found.',
      })
    ).toBeInTheDocument()
  })

  test('renders the error code', () => {
    renderErrorPage()

    expect(
      screen.getByText('ERROR / 404')
    ).toBeInTheDocument()
  })

  test('sets the page-not-found browser title', () => {
    renderErrorPage()

    expect(document.title).toBe(
      'Page Not Found | STACK / SUPPLY'
    )
  })

  test('displays the workspace error message', () => {
    renderErrorPage()

    expect(
      screen.getByText(/looks like you've taken a wrong turn/i)
    ).toBeInTheDocument()
  })

  test('renders the brand link to the homepage', () => {
    renderErrorPage()

    expect(
      screen.getByRole('link', {
        name: 'STACK / SUPPLY home',
      })
    ).toHaveAttribute('href', '/')
  })

  test('renders a link back to the home page', () => {
    renderErrorPage()

    expect(
      screen.getByRole('link', {
        name: 'Return Home',
      })
    ).toHaveAttribute('href', '/')
  })

  test('renders a link back to the shop', () => {
    renderErrorPage()

    expect(
      screen.getByRole('link', {
        name: 'Explore Collection',
      })
    ).toHaveAttribute('href', '/shop')
  })

  test('displays the STACK SUPPLY tagline', () => {
    renderErrorPage()

    expect(
      screen.getByText(
        'Upgrade your workspace. Elevate your workflow.'
      )
    ).toBeInTheDocument()
  })
})
