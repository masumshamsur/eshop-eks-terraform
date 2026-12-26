import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';

process.env.DEMO_LOGIN = 'true';

// These requests never reach the database.
const app = createApp();

describe('API without a database', () => {
  it('GET /api/health answers ok', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok' });
  });

  it('answers 404 as JSON for unknown paths', async () => {
    const res = await request(app).get('/api/nothing-here');
    expect(res.status).toBe(404);
    expect(res.body.error).toBe('Not found');
  });

  it('answers 400 with details for an invalid order', async () => {
    const res = await request(app).post('/api/orders').auth('demo-anna', { type: 'bearer' }).send({ items: [] });
    expect(res.status).toBe(400);
    expect(res.body.details.length).toBeGreaterThan(0);
  });

  it('answers 400 for broken JSON', async () => {
    const res = await request(app).post('/api/orders').type('json').send('{oops');
    expect(res.status).toBe(400);
  });

  it('answers 400 for ids that are not valid', async () => {
    expect((await request(app).get('/api/products/abc')).status).toBe(400);
    expect((await request(app).get('/api/orders/123').auth('demo-anna', { type: 'bearer' })).status).toBe(400);
  });
});
