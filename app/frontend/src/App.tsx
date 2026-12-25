import { Link, Route, Routes } from 'react-router';
import { useCart } from './cart';
import { CartPage } from './pages/CartPage';
import { CheckoutPage } from './pages/CheckoutPage';
import { HomePage } from './pages/HomePage';
import { OrderPage } from './pages/OrderPage';
import { ProductPage } from './pages/ProductPage';

export function App() {
  const { count } = useCart();
  return (
    <>
      <header>
        <Link className="logo" to="/">
          eShop
        </Link>
        <Link className="cart-link" to="/cart">
          Cart <span className="count">{count}</span>
        </Link>
      </header>
      <main>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/products/:id" element={<ProductPage />} />
          <Route path="/cart" element={<CartPage />} />
          <Route path="/checkout" element={<CheckoutPage />} />
          <Route path="/orders/:id" element={<OrderPage />} />
          <Route path="*" element={<p className="status">This page does not exist.</p>} />
        </Routes>
      </main>
      <footer>eShop is a learning project: React, Node.js and PostgreSQL on Amazon EKS.</footer>
    </>
  );
}
