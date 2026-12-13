import { Outlet, useLocation } from 'react-router'
import NavBar from './nav-bar/NavBar'
import Footer from './footer/Footer'
import { CartProvider } from './CartProvider'
import './App.css'

function App() {
  const { pathname } = useLocation()
  const isHomePage = pathname === '/'

  return (
    <CartProvider>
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
