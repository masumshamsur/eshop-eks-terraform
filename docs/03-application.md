# Phase 3: The application

## 🎯 Goal
You understand the app you are going to deploy, and all its tests pass. No AWS needed.

```
browser ──> frontend (React)
   │
   └─ /api ─> backend (Node.js + Express) ──> database (PostgreSQL)
```

The frontend is only files (HTML, CSS, JavaScript). They run **in the browser**, so it is the browser that calls `/api`, not the frontend pod.

## 📂 Read first

**Backend** ([`app/backend/src`](../app/backend/src)): follow one order through the code.

| Step | File | Job |
|---|---|---|
| 1 | `routes/index.ts` | which address belongs to which function |
| 2 | `controllers/orderController.ts` | read the request, send the answer |
| 3 | `services/orderService.ts` | the rules: check input, get prices, save |
| 4 | `database/pool.ts` | connections and transactions |

Two ideas to look for in `orderService.ts`:
- **Never trust a price from the browser.** The browser sends only product ids and quantities. The backend looks up the prices.
- **Transaction:** order, order lines and stock are saved together, or not at all.

**Frontend** ([`app/frontend/src`](../app/frontend/src)): `api.ts` (calls the backend), `cart.tsx` (the cart), `pages/` (one file per page).

**API**

| Method | Path | Does |
|---|---|---|
| GET | `/api/health` | Is the process alive? |
| GET | `/api/health/ready` | Can it reach the database? |
| GET | `/api/products` | All products |
| GET | `/api/products/:id` | One product |
| POST | `/api/orders` | Place an order |
| GET | `/api/orders/:id` | Read an order |

## 🛠 Build

Backend:

```bash
cd app/backend
```

```bash
npm ci
```

```bash
npm run lint && npm test
```

Frontend:

```bash
cd ../frontend
```

```bash
npm ci
```

```bash
npm run lint && npm test && npm run build
```

## ✅ Verify
14 backend tests and 4 frontend tests pass. The integration tests need a database: you run them in [Phase 4](04-docker-compose.md).

## 🧠 Check yourself
1. What happens when someone changes the price in the browser and places an order? Find the test for it.
2. Why are there two health checks? What goes wrong if the *liveness* check asks the database?
3. Why is money stored as whole cents?

**Next:** [Phase 4: Docker Compose](04-docker-compose.md)
