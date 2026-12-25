# eShop backend

Express API in TypeScript. Explained in [phase 3](../../docs/03-application.md).

| Command | What |
|---|---|
| `npm ci` | install |
| `npm run lint` | ESLint and type check |
| `npm test` | unit tests, no database |
| `npm run test:integration` | needs `docker compose up -d db` |
| `npm run build` | TypeScript → `dist/` |

**Develop with automatic restart** (stop the backend container first, it uses the same port):

```bash
docker compose up -d db && cp .env.example .env && npm run dev
```

Settings are environment variables, see `.env.example` and `src/config.ts`. Migrations and seed data run when the server starts.
