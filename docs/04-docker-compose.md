# Phase 4: Docker and local PostgreSQL

## 🎯 Goal
The complete shop runs on your laptop in 3 containers, built from the **same Dockerfiles** that you later use on EKS.

| Locally | On AWS |
|---|---|
| container `db` | RDS PostgreSQL |
| container `backend` | backend pods |
| container `frontend` | frontend pods |
| NGINX sends `/api` to the backend | the load balancer does it |

## 📂 Read first
- [`app/backend/Dockerfile`](../app/backend/Dockerfile) and [`app/frontend/Dockerfile`](../app/frontend/Dockerfile): two stages each, first *build*, then *run*
- [`docker-compose.yml`](../docker-compose.yml)
- [`app/backend/migrations`](../app/backend/migrations): the tables, created when the backend starts

## 🛠 Build

```bash
docker compose up --build
```

Open **http://localhost:8080**. Add products to the cart and change a quantity. The checkout asks you to log in: click **Log in as demo customer**. Place an order, then find it under **My orders**. Nothing is charged.

## ✅ Verify

In a second terminal:

```bash
./scripts/smoke-test.sh http://localhost:8080
```

Look at your order in the database:

```bash
docker compose exec db psql -U eshop -c 'SELECT id, user_id, customer_name, total_cents FROM orders'
```

Run the integration tests against this database:

```bash
cd app/backend && npm run test:integration
```

**Try this:** stop the database and look at the two health checks.

```bash
docker compose stop db
```

```bash
curl -i http://localhost:8080/api/health/ready
```

`503`: not ready. But `/api/health` still says `ok`: the process itself is fine. On Kubernetes this means: no traffic for this pod, but no restart either. Start it again with `docker compose start db`.

Stop everything:

```bash
docker compose down
```

Your orders stay in a volume. `docker compose down -v` deletes them too.

## 🧠 Check yourself
1. Why does each Dockerfile have two stages? What is **not** in the final image?
2. Why does `package.json` get copied before the source code?
3. The containers do not run as root. Why does that matter?

## 💰 Cost
Nothing.

**Next:** [Phase 5: ECR](05-ecr.md) (after phases 1 and 2)
