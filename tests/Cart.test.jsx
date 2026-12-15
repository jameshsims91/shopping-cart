import { render, screen, within, fireEvent, waitFor, act } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, useLocation } from 'react-router'
import { describe, test, expect, vi, beforeEach } from 'vitest'
import { CartProvider } from '../src/CartProvider'
import { useCart } from '../src/useCart'
import Cart from '../src/cart/Cart'
import { createCheckoutSession, redirectToCheckout } from '../src/api/checkoutService'
import { loadOrderCredentials } from '../src/orders/orderStorage'
import { CHECKOUT_SNAPSHOT_PREFIX, loadCheckoutSnapshot, } from '../src/orders/checkoutSnapshot'

vi.mock('../src/api/checkoutService', () => ({
  createCheckoutSession: vi.fn(),
  redirectToCheckout: vi.fn(),
}))

beforeEach(() => {
  vi.resetAllMocks()
  vi.restoreAllMocks()
  sessionStorage.clear()
})

const checkoutResponse = {
  checkoutUrl: 'https://checkout.stripe.com/example',
  publicId: '11111111-1111-4111-8111-111111111111',
  accessToken: 'a'.repeat(64),
}

const hoodie = {
  id: 2,
  name: 'Weapon X Hoodie',
  slug: 'weapon-x-hoodie',
  price: 40,
  priceCents: 4000,
  category: 'Essentials',
  featured: true,
  image: '/test-hoodie.webp',
}

const print = {
  id: 7,
  name: 'Figaro on Stage',
  slug: 'figaro-on-stage',
  price: 5,
  priceCents: 500,
  category: 'Workspace',
  featured: true,
  image: '/test-print.webp',
}

function CartTestWrapper() {
  const { addToCart } = useCart()

  return (
    <>
      <Cart />
      <button onClick={() => addToCart(hoodie)}>Add hoodie</button>
      <button onClick={() => addToCart(hoodie, 2)}>Add two hoodies</button>
      <button onClick={() => addToCart(print)}>Add print</button>
    </>
  )
}

function LocationDisplay() {
  const { search } = useLocation()

  return (
    <span data-testid="location-search">
      {search}
    </span>
  )
}

function renderCart(path = '/cart') {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <CartProvider>
        <CartTestWrapper />
        <LocationDisplay />
      </CartProvider>
    </MemoryRouter>
  )
}

function getCartItem(name) {
  const heading = screen.getByRole('heading', { name })
  return heading.closest('article')
}

function expectOrderTotal(amount) {
  const summary = screen.getByRole('complementary', {
    name: 'Order Summary',
  })

  const subtotal = within(summary).getByText(
    'Subtotal',
    { exact: true }
  )

  const estimatedTotal = within(summary).getByText(
    'Estimated total',
    { exact: true }
  )

  expect(subtotal.nextElementSibling).toHaveTextContent(amount)

  expect(estimatedTotal.nextElementSibling).toHaveTextContent(amount)
}

describe('Cart', () => {
  test('renders the cart heading and empty message', () => {
    renderCart()

    expect(
      screen.getByRole('heading', { name: 'Your Cart' })
    ).toBeInTheDocument()

    expect(screen.getByText('Your cart is empty.')).toBeInTheDocument()
  })

  test('displays a product with its price and subtotal', async () => {
    const user = userEvent.setup()
    renderCart()

    await user.click(screen.getByRole('button', { name: 'Add hoodie' }))

    const item = getCartItem('Weapon X Hoodie')

    expect(within(item).getByText('$40.00 each')).toBeInTheDocument()
    expect(within(item).getByText('Subtotal: $40.00')).toBeInTheDocument()
    expect(screen.getByText('Total items:').parentElement).toHaveTextContent('1')
    expectOrderTotal('$40.00')
  })

  test('increases the quantity and recalculates the subtotal and total', async () => {
    const user = userEvent.setup()
    renderCart()

    await user.click(screen.getByRole('button', { name: 'Add hoodie' }))

    const item = getCartItem('Weapon X Hoodie')
    const increase = within(item).getByRole('button', {
      name: 'Increase Weapon X Hoodie quantity',
    })

    await user.click(increase)

    expect(
      within(item).getByRole('spinbutton', {
        name: 'Weapon X Hoodie quantity',
      })
    ).toHaveValue(2)

    expect(within(item).getByText('Subtotal: $80.00')).toBeInTheDocument()
    expect(screen.getByText('Total items:').parentElement).toHaveTextContent('2')
    expectOrderTotal('$80.00')
  })

  test('decreases quantity and disables decrement at one', async () => {
    const user = userEvent.setup()
    renderCart()

    await user.click(screen.getByRole('button', { name: 'Add two hoodies' }))

    const item = getCartItem('Weapon X Hoodie')
    const decrease = within(item).getByRole('button', {
      name: 'Decrease Weapon X Hoodie quantity',
    })

    expect(decrease).toBeEnabled()

    await user.click(decrease)

    expect(
      within(item).getByRole('spinbutton', {
        name: 'Weapon X Hoodie quantity',
      })
    ).toHaveValue(1)

    expect(decrease).toBeDisabled()
    expect(within(item).getByText('Subtotal: $40.00')).toBeInTheDocument()
  })

  test('updates quantity when the input changes', () => {
    renderCart()

    fireEvent.click(screen.getByRole('button', { name: 'Add hoodie' }))

    const item = getCartItem('Weapon X Hoodie')
    const quantity = within(item).getByRole('spinbutton', {
      name: 'Weapon X Hoodie quantity',
    })

    fireEvent.change(quantity, { target: { value: '3' } })

    expect(quantity).toHaveValue(3)
    expect(within(item).getByText('Subtotal: $120.00')).toBeInTheDocument()
    expectOrderTotal('$120.00')
  })

  test('removes an item using the Remove button', async () => {
    const user = userEvent.setup()
    renderCart()

    await user.click(screen.getByRole('button', { name: 'Add hoodie' }))
    await user.click(screen.getByRole('button', { name: 'Add print' }))

    const hoodieItem = getCartItem('Weapon X Hoodie')

    await user.click(
      within(hoodieItem).getByRole('button', { name: 'Remove Weapon X Hoodie from cart' })
    )

    expect(
      screen.queryByRole('heading', { name: 'Weapon X Hoodie' })
    ).not.toBeInTheDocument()

    expect(
      screen.getByRole('heading', { name: 'Figaro on Stage' })
    ).toBeInTheDocument()

    expectOrderTotal('$5.00')
    expect(screen.getByText('Total items:').parentElement).toHaveTextContent('1')
  })

  test('shows the empty message after the last item is removed', async () => {
    const user = userEvent.setup()
    renderCart()

    await user.click(screen.getByRole('button', { name: 'Add hoodie' }))

    const item = getCartItem('Weapon X Hoodie')

    await user.click(
      within(item).getByRole('button', { name: 'Remove Weapon X Hoodie from cart' })
    )

    expect(screen.getByText('Your cart is empty.')).toBeInTheDocument()
    expect(
      screen.queryByRole('complementary', {
        name: 'Order Summary',
      })
    ).not.toBeInTheDocument()

    expect(
      screen.queryByRole('button', {
        name: 'Proceed to Checkout',
      })
    ).not.toBeInTheDocument()
  })

  test('displays the combined total for multiple products', async () => {
    const user = userEvent.setup()
    renderCart()

    await user.click(screen.getByRole('button', { name: 'Add hoodie' }))
    await user.click(screen.getByRole('button', { name: 'Add print' }))

    expect(screen.getByText('Total items:').parentElement).toHaveTextContent('2')
    expectOrderTotal('$45.00')
  })

  test('requests checkout using the current cart', async () => {
    const user = userEvent.setup()

    vi.mocked(createCheckoutSession).mockResolvedValue(checkoutResponse)

    renderCart()

    await user.click(
      screen.getByRole('button', { name: 'Add two hoodies' })
    )

    await user.click(
      screen.getByRole('button', { name: 'Add print' })
    )

    await user.click(
      screen.getByRole('button', {
        name: 'Proceed to Checkout',
      })
    )

    expect(createCheckoutSession).toHaveBeenCalledWith([
      {
        ...hoodie,
        quantity: 2,
        cartLineId: expect.stringMatching(
          /^[0-9a-f-]{36}$/i
        ),
      },
      {
        ...print,
        quantity: 1,
        cartLineId: expect.stringMatching(
          /^[0-9a-f-]{36}$/i
        ),
      },
    ])
  })

  test('redirects to Stripe after session creation', async () => {
    const user = userEvent.setup()
    const checkoutUrl = 'https://checkout.stripe.com/example'

    vi.mocked(createCheckoutSession).mockResolvedValue(checkoutResponse)

    renderCart()

    await user.click(
      screen.getByRole('button', { name: 'Add hoodie' })
    )

    await user.click(
      screen.getByRole('button', {
        name: 'Proceed to Checkout',
      })
    )

    await waitFor(() => {
      expect(redirectToCheckout).toHaveBeenCalledWith(
        checkoutUrl
      )
    })
  })

  test('prevents repeated checkout requests while pending', async () => {
    const user = userEvent.setup()

    let resolveCheckout

    vi.mocked(createCheckoutSession).mockReturnValue(
      new Promise((resolve) => {
        resolveCheckout = resolve
      })
    )

    renderCart()

    await user.click(
      screen.getByRole('button', { name: 'Add hoodie' })
    )

    await user.click(
      screen.getByRole('button', {
        name: 'Proceed to Checkout',
      })
    )

    const loadingButton = screen.getByRole('button', {
      name: 'Preparing Checkout...',
    })

    expect(loadingButton).toBeDisabled()

    await user.click(loadingButton)

    expect(createCheckoutSession).toHaveBeenCalledTimes(1)
    expect(redirectToCheckout).not.toHaveBeenCalled()

    await act(async () => {
      resolveCheckout(checkoutResponse)
    })

    expect(redirectToCheckout).toHaveBeenCalledTimes(1)
  })

  test('displays checkout errors and preserves cart contents', async () => {
    const user = userEvent.setup()

    vi.mocked(createCheckoutSession).mockRejectedValue(
      new Error('Checkout unavailable')
    )

    renderCart()

    await user.click(
      screen.getByRole('button', { name: 'Add hoodie' })
    )

    await user.click(
      screen.getByRole('button', {
        name: 'Proceed to Checkout',
      })
    )

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Checkout unavailable'
    )

    expect(
      screen.getByRole('button', {
        name: 'Proceed to Checkout',
      })
    ).toBeEnabled()

    expect(
      screen.getByRole('heading', {
        name: 'Weapon X Hoodie',
      })
    ).toBeInTheDocument()

    expectOrderTotal('$40.00')
    expect(redirectToCheckout).not.toHaveBeenCalled()
  })

  test('allows checkout to succeed after a failed request', async () => {
    const user = userEvent.setup()

    vi.mocked(createCheckoutSession)
      .mockRejectedValueOnce(new Error('Checkout unavailable'))
      .mockResolvedValueOnce(checkoutResponse)

    renderCart()

    await user.click(
      screen.getByRole('button', { name: 'Add hoodie' })
    )

    await user.click(
      screen.getByRole('button', {
        name: 'Proceed to Checkout',
      })
    )

    expect(await screen.findByRole('alert')).toBeInTheDocument()

    await user.click(
      screen.getByRole('button', {
        name: 'Proceed to Checkout',
      })
    )

    await waitFor(() => {
      expect(redirectToCheckout).toHaveBeenCalledTimes(1)
    })

    expect(createCheckoutSession).toHaveBeenCalledTimes(2)
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  test('does not clear the cart when redirecting to Stripe', async () => {
    const user = userEvent.setup()

    vi.mocked(createCheckoutSession).mockResolvedValue(checkoutResponse)

    renderCart()

    await user.click(
      screen.getByRole('button', { name: 'Add two hoodies' })
    )

    await user.click(
      screen.getByRole('button', {
        name: 'Proceed to Checkout',
      })
    )

    await waitFor(() => {
      expect(redirectToCheckout).toHaveBeenCalledTimes(1)
    })

    expect(
      screen.getByRole('spinbutton', {
        name: 'Weapon X Hoodie quantity',
      })
    ).toHaveValue(2)

    expectOrderTotal('$80.00')
  })

  test('displays the checkout cancellation notice', () => {
    renderCart('/cart?checkout=cancelled')

    expect(
      screen.getByText('Checkout cancelled.')
        .closest('[role="status"]')
    ).toBeInTheDocument()
  })

  test('does not display cancellation during normal cart navigation', () => {
    renderCart('/cart')

    expect(
      screen.queryByText('Checkout cancelled.')
    ).not.toBeInTheDocument()
  })

  test('ignores unrelated checkout query values', () => {
    renderCart('/cart?checkout=unknown')

    expect(
      screen.queryByText('Checkout cancelled.')
    ).not.toBeInTheDocument()
  })

  test('dismisses the cancellation notification', async () => {
    const user = userEvent.setup()

    renderCart('/cart?checkout=cancelled')

    await user.click(
      screen.getByRole('button', { name: 'Dismiss' })
    )

    expect(
      screen.queryByText('Checkout cancelled.')
    ).not.toBeInTheDocument()

    expect(
      screen.getByTestId('location-search')
    ).toBeEmptyDOMElement()
  })

  test('preserves unrelated query parameters when dismissing', async () => {
    const user = userEvent.setup()

    renderCart('/cart?checkout=cancelled&source=demo')

    await user.click(
      screen.getByRole('button', { name: 'Dismiss' })
    )

    expect(
      screen.getByTestId('location-search')
    ).toHaveTextContent('?source=demo')
  })

  test('preserves cart contents when dismissing cancellation', async () => {
    const user = userEvent.setup()

    renderCart('/cart?checkout=cancelled')

    await user.click(
      screen.getByRole('button', {
        name: 'Add two hoodies',
      })
    )

    await user.click(
      screen.getByRole('button', { name: 'Dismiss' })
    )

    expect(
      screen.getByRole('spinbutton', {
        name: 'Weapon X Hoodie quantity',
      })
    ).toHaveValue(2)

    expectOrderTotal('$80.00')
  })

  test('dismisses cancellation when checkout is restarted', async () => {
    const user = userEvent.setup()

    vi.mocked(createCheckoutSession).mockResolvedValue(checkoutResponse)

    renderCart('/cart?checkout=cancelled')

    await user.click(
      screen.getByRole('button', { name: 'Add hoodie' })
    )

    await user.click(
      screen.getByRole('button', {
        name: 'Proceed to Checkout',
      })
    )

    await waitFor(() => {
      expect(redirectToCheckout).toHaveBeenCalledTimes(1)
    })

    expect(
      screen.queryByText('Checkout cancelled.')
    ).not.toBeInTheDocument()

    expect(
      screen.getByTestId('location-search')
    ).toBeEmptyDOMElement()

    expectOrderTotal('$40.00')
  })

  test('saves order credentials before redirecting to Stripe', async () => {
    const user = userEvent.setup()
    let credentialsAtRedirect

    vi.mocked(createCheckoutSession)
      .mockResolvedValue(checkoutResponse)

    vi.mocked(redirectToCheckout)
      .mockImplementation(() => {
        credentialsAtRedirect = loadOrderCredentials(checkoutResponse.publicId)
      })

    renderCart()

    await user.click(
      screen.getByRole('button', { name: 'Add hoodie' })
    )

    await user.click(
      screen.getByRole('button', { name: 'Proceed to Checkout' })
    )

    await waitFor(() => {
      expect(redirectToCheckout).toHaveBeenCalledWith(
        checkoutResponse.checkoutUrl
      )
    })

    expect(credentialsAtRedirect).toEqual({
      publicId: checkoutResponse.publicId,
      accessToken: checkoutResponse.accessToken,
    })

    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  test('does not redirect when order credential storage fails', async () => {
    const user = userEvent.setup()

    vi.mocked(createCheckoutSession)
      .mockResolvedValue(checkoutResponse)

    const originalSetItem = Storage.prototype.setItem

    const storageSpy = vi.spyOn(Storage.prototype, 'setItem')
      .mockImplementation(function (key, value) {
        if (key.startsWith('stack-supply-order-v1:')) {
          throw new Error('Storage unavailable')
        }

        return originalSetItem.call(this, key, value)
      })

    try {
      renderCart()

      await user.click(
        screen.getByRole('button', { name: 'Add hoodie' })
      )

      await user.click(
        screen.getByRole('button', { name: 'Proceed to Checkout' })
      )

      expect(await screen.findByRole('alert'))
        .toHaveTextContent('Unable to save order access.')

      expect(redirectToCheckout).not.toHaveBeenCalled()

      expect(
        screen.getByRole('button', { name: 'Proceed to Checkout' })
      ).toBeEnabled()

      expectOrderTotal('$40.00')
    } finally {
      storageSpy.mockRestore()
    }
  })

  test('saves the checkout snapshot before redirecting to Stripe', async () => {
    const user = userEvent.setup()
    let snapshotAtRedirect

    vi.mocked(createCheckoutSession)
      .mockResolvedValue(checkoutResponse)

    vi.mocked(redirectToCheckout)
      .mockImplementation(() => {
        snapshotAtRedirect = loadCheckoutSnapshot(
          checkoutResponse.publicId
        )
      })

    renderCart()

    await user.click(
      screen.getByRole('button', { name: 'Add two hoodies' })
    )

    await user.click(
      screen.getByRole('button', { name: 'Proceed to Checkout' })
    )

    expect(snapshotAtRedirect).toEqual([
      {
        productId: hoodie.id,
        quantity: 2,
        cartLineId: expect.stringMatching(/^[0-9a-f-]{36}$/i),
      },
    ])
  })

  test('preserves the original snapshot if the cart changes during checkout', async () => {
    const user = userEvent.setup()
    let resolveCheckout

    vi.mocked(createCheckoutSession).mockReturnValue(
      new Promise((resolve) => {
        resolveCheckout = resolve
      })
    )

    renderCart()

    await user.click(
      screen.getByRole('button', { name: 'Add hoodie' })
    )

    await user.click(
      screen.getByRole('button', { name: 'Proceed to Checkout' })
    )

    const submittedItems =
      vi.mocked(createCheckoutSession).mock.calls[0][0]

    await user.click(
      screen.getByRole('button', { name: 'Add print' })
    )

    await act(async () => {
      resolveCheckout(checkoutResponse)
    })

    expect(
      loadCheckoutSnapshot(checkoutResponse.publicId)
    ).toEqual([
      {
        productId: hoodie.id,
        quantity: 1,
        cartLineId: submittedItems[0].cartLineId,
      },
    ])
  })

  test('allows checkout when snapshot storage is unavailable', async () => {
    const user = userEvent.setup()

    vi.mocked(createCheckoutSession)
      .mockResolvedValue(checkoutResponse)

    const originalSetItem = Storage.prototype.setItem

    const storageSpy = vi.spyOn(
      Storage.prototype,
      'setItem'
    ).mockImplementation(function (key, value) {
      if (key.startsWith(CHECKOUT_SNAPSHOT_PREFIX)) {
        throw new Error('Snapshot storage unavailable')
      }

      return originalSetItem.call(this, key, value)
    })

    try {
      renderCart()

      await user.click(
        screen.getByRole('button', { name: 'Add hoodie' })
      )

      await user.click(
        screen.getByRole('button', {
          name: 'Proceed to Checkout',
        })
      )

      expect(redirectToCheckout).toHaveBeenCalledWith(
        checkoutResponse.checkoutUrl
      )

      expect(
        loadCheckoutSnapshot(checkoutResponse.publicId)
      ).toBeNull()

      expectOrderTotal('$40.00')
    } finally {
      storageSpy.mockRestore()
    }
  })
})
