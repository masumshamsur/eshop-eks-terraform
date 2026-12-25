import { Router } from 'express';
import { getHealth, getReady } from '../controllers/healthController.js';
import { getOrder, postOrder } from '../controllers/orderController.js';
import { getProduct, getProducts } from '../controllers/productController.js';

// The whole API on one page. Everything starts with /api (see app.ts), which is what the
// Ingress uses to send these requests to the backend and all others to the frontend.
export const routes = Router();

routes.get('/health', getHealth);
routes.get('/health/ready', getReady);
routes.get('/products', getProducts);
routes.get('/products/:id', getProduct);
routes.post('/orders', postOrder);
routes.get('/orders/:id', getOrder);
