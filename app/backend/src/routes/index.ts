import { Router } from 'express';
import { loginConfig } from '../config.js';
import { getHealth, getReady } from '../controllers/healthController.js';
import { getOrder, getOrders, postOrder } from '../controllers/orderController.js';
import { getProduct, getProducts } from '../controllers/productController.js';
import { createVerifier, requireLogin } from '../middleware/auth.js';

// The whole API on one page. Everything starts with /api (see app.ts), which is what the
// Ingress uses to send these requests to the backend and all others to the frontend.
export function createRoutes(login = loginConfig()) {
  const routes = Router();
  const loggedIn = requireLogin(login && createVerifier(login));

  // Open to everybody
  routes.get('/health', getHealth);
  routes.get('/health/ready', getReady);
  routes.get('/products', getProducts);
  routes.get('/products/:id', getProduct);
  // The browser asks here how to log in, so the same frontend image works in every account.
  // These values are public: they are also in the address of the login page.
  routes.get('/config', (_req, res) => void res.json({ login }));

  // Only with a login
  routes.post('/orders', loggedIn, postOrder);
  routes.get('/orders', loggedIn, getOrders);
  routes.get('/orders/:id', loggedIn, getOrder);
  return routes;
}
