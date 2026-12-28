import { Link, Route, Routes, useNavigate } from 'react-router';
import { call } from './api';
import { logoutUrl, setToken, useLoggedIn, type LoginConfig } from './auth';
import { useCart } from './cart';
import { RequireLogin } from './components/RequireLogin';
import { CallbackPage } from './pages/CallbackPage';
import { CartPage } from './pages/CartPage';
import { CheckoutPage } from './pages/CheckoutPage';
import { HomePage } from './pages/HomePage';
import { LoginPage } from './pages/LoginPage';
import { OrderPage } from './pages/OrderPage';
import { OrdersPage } from './pages/OrdersPage';
import { ProductPage } from './pages/ProductPage';

export function App() {
  const { count } = useCart();
  const loggedIn = useLoggedIn();
  const navigate = useNavigate();

  async function logout() {
    setToken(null);
    const config = await call<{ login: LoginConfig }>('/config').catch(() => null);
    if (config?.login?.mode === 'cognito') window.location.assign(logoutUrl(config.login));
    else await navigate('/');
  }

  return (
    <>
      <header>
        <Link className="logo" to="/">
          eShop
        </Link>
        <nav>
          {loggedIn ? (
            <>
              <Link to="/orders">My orders</Link>
              <button onClick={() => void logout()}>Log out</button>
            </>
          ) : (
            <Link to="/login">Log in</Link>
          )}
          <Link to="/cart">
            Cart <span className="count">{count}</span>
          </Link>
        </nav>
      </header>
      <main>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/products/:id" element={<ProductPage />} />
          <Route path="/cart" element={<CartPage />} />
          <Route path="/checkout" element={<RequireLogin><CheckoutPage /></RequireLogin>} />
          <Route path="/orders" element={<RequireLogin><OrdersPage /></RequireLogin>} />
          <Route path="/orders/:id" element={<RequireLogin><OrderPage /></RequireLogin>} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/callback" element={<CallbackPage />} />
          <Route path="*" element={<p className="status">This page does not exist.</p>} />
        </Routes>
      </main>
      <footer>eShop is a learning project: React, Node.js and PostgreSQL on Amazon EKS.</footer>
    </>
  );
}
