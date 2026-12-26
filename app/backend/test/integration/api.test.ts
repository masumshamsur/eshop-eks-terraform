// Uses a real PostgreSQL. Start one with "docker compose up -d db", then:
//   npm run test:integration
// The DB_* values default to that local database.
process.env.DB_HOST ??= 'localhost';
process.env.DB_PORT ??= '5433';
process.env.DB_NAME ??= 'eshop';
process.env.DB_USER ??= 'eshop';
process.env.DB_PASSWORD ??= 'local-only';
process.env.DEMO_LOGIN = 'true';

import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { migrate } from '../../src/database/migrate.js';
import { closePool, getPool } from '../../src/database/pool.js';

const app = createApp();
const anna = ['demo-anna', { type: 'bearer' }] as const;
const ben = ['demo-ben', { type: 'bearer' }] as const;
const customer = { name: 'Test User', email: 'test@example.com', address: '1 Test Street' };

async function stockOf(id: number): Promise<number> {
  const { rows } = await getPool().query('SELECT stock FROM products WHERE id = $1', [id]);
  return rows[0].stock;
}

beforeAll(async () => {
  // Twice at the same time, like two pods that start together.
  await Promise.all([migrate(), migrate()]);
});
afterAll(closePool);

describe('products', () => {
  it('lists the products', async () => {
    const res = await request(app).get('/api/products');
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(9);
    expect(res.body[0]).toMatchObject({ name: 'Wireless Headphones', priceCents: 7999 });
  });

  it('returns one product, or 404', async () => {
    expect((await request(app).get('/api/products/1')).body.id).toBe(1);
    expect((await request(app).get('/api/products/99999')).status).toBe(404);
  });
});

describe('orders', () => {
  it('uses the database price, saves the order and lowers the stock', async () => {
    const before = await stockOf(7);
    const created = await request(app)
      .post('/api/orders')
      .auth(...anna)
      .send({ customer, items: [{ productId: 7, quantity: 2, priceCents: 1 }] });
    expect(created.status).toBe(201);
    expect(created.body.totalCents).toBe(2 * 1450);
    expect(await stockOf(7)).toBe(before - 2);

    const saved = await request(app).get(`/api/orders/${created.body.id}`).auth(...anna);
    expect(saved.status).toBe(200);
    expect(saved.body.items).toEqual(created.body.items);
    expect(JSON.stringify(saved.body)).not.toContain(customer.email);
  });

  it('shows an order only to the customer who placed it', async () => {
    const { body: order } = await request(app)
      .post('/api/orders')
      .auth(...anna)
      .send({ customer, items: [{ productId: 7, quantity: 1 }] });
    const ids = async (token: string) => {
      const res = await request(app).get('/api/orders').auth(token, { type: 'bearer' });
      return res.body.map((o: { id: string }) => o.id);
    };

    expect(await ids('demo-anna')).toContain(order.id);
    expect(await ids('demo-ben')).not.toContain(order.id);
    expect((await request(app).get(`/api/orders/${order.id}`).auth(...ben)).status).toBe(404);
    expect((await request(app).get(`/api/orders/${order.id}`)).status).toBe(401);
  });

  it('saves nothing without a login', async () => {
    const before = await stockOf(7);
    const res = await request(app).post('/api/orders').send({ customer, items: [{ productId: 7, quantity: 1 }] });
    expect(res.status).toBe(401);
    expect(await stockOf(7)).toBe(before);
  });

  it('saves nothing when one product does not exist', async () => {
    const before = await stockOf(1);
    const res = await request(app)
      .post('/api/orders')
      .auth(...anna)
      .send({ customer, items: [{ productId: 1, quantity: 1 }, { productId: 99999, quantity: 1 }] });
    expect(res.status).toBe(400);
    expect(await stockOf(1)).toBe(before);
  });
});

it('reports the database as ready', async () => {
  const res = await request(app).get('/api/health/ready');
  expect(res.body).toEqual({ status: 'ok', database: 'ok' });
});
