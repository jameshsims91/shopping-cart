import { Outlet, useLocation } from 'react-router'
import NavBar from './nav-bar/NavBar'
import Footer from './footer/Footer'
import { CartProvider } from './CartProvider'
import './App.css'

function App() {
  const { pathname } = useLocation()
  const isHomePage = pathname === '/'
  const pageTitles = {
    '/': 'STACK / SUPPLY — Upgrade Your Workspace',
    '/shop': 'Shop Collection | STACK / SUPPLY',
    '/cart': 'Your Cart | STACK / SUPPLY',
    '/membership': 'Membership | STACK / SUPPLY',
    '/membership/success': 'Membership Return | STACK / SUPPLY',
    '/checkout/success': 'Checkout Return | STACK / SUPPLY',
  }
  const pageTitle = pageTitles[pathname]

  return (
    <CartProvider>
      {pageTitle && <title>{pageTitle}</title>}

      <div className="app-container">
        <NavBar />

        <main
          className={`main-content ${
            isHomePage ? 'main-content--full' : ''
          }`}
        >
          <Outlet />
        </main>

        <Footer />
      </div>
    </CartProvider>
  )
}

export default App
