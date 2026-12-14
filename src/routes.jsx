import { createBrowserRouter } from 'react-router'
import ProductDetails from './products/details/ProductDetails'
import App from './App'
import Home from './products/home/Home'
import Shop from './products/shop/Shop'
import Cart from './cart/Cart'
import ErrorPage from './error/ErrorPage'

const routes = createBrowserRouter([
  {
    path: '/',
    element: <App />,
    errorElement: <ErrorPage />,
    children: [
      { index: true, element: <Home /> },
      { path: 'shop', element: <Shop /> },
      { path: 'shop/:slug', element: <ProductDetails />},
      { path: 'cart', element: <Cart /> },
    ],
   },
 ],
 {
   basename: import.meta.env.BASE_URL,
 }
)

export default routes;
