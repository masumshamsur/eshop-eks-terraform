# eShop frontend

React, TypeScript and Vite. Explained in [phase 3](../../docs/03-application.md).

| Command | What |
|---|---|
| `npm ci` | install |
| `npm run dev` | development server with live reload. Sends `/api` to `localhost:3000` |
| `npm run lint` | ESLint and type check |
| `npm test` | tests |
| `npm run build` | build into `dist/` |

The app calls `/api/...` without a server name, so the same image works everywhere. Locally NGINX sends `/api` to the backend (`nginx/local-api-proxy.conf`). On AWS the load balancer does it.
