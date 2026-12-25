import { describe, expect, it } from 'vitest';
import { buildOrderLines, newOrderSchema } from '../../src/services/orderService.js';

const products = [
  { id: 1, name: 'Mug', emoji: '☕', price_cents: 1450, stock: 5 },
  { id: 2, name: 'Lamp', emoji: '💡', price_cents: 3200, stock: 1 },
];
const customer = { name: 'Test User', email: 'test@example.com', address: '1 Test Street' };

describe('buildOrderLines', () => {
  it('calculates the total from database prices', () => {
    const { totalCents } = buildOrderLines(
      [{ productId: 1, quantity: 2 }, { productId: 2, quantity: 1 }],
      products,
    );
    expect(totalCents).toBe(2 * 1450 + 3200);
  });

  it('merges the same product into one line', () => {
    const { lines } = buildOrderLines([{ productId: 1, quantity: 1 }, { productId: 1, quantity: 2 }], products);
    expect(lines).toHaveLength(1);
    expect(lines[0]?.quantity).toBe(3);
  });

  it('refuses unknown products', () => {
    expect(() => buildOrderLines([{ productId: 99, quantity: 1 }], products)).toThrow('does not exist');
  });

  it('refuses more than the stock, also when split over two lines', () => {
    const items = [{ productId: 1, quantity: 3 }, { productId: 1, quantity: 3 }];
    expect(() => buildOrderLines(items, products)).toThrow('Only 5 left');
  });
});

describe('newOrderSchema', () => {
  it('drops a price sent by the browser', () => {
    const order = newOrderSchema.parse({ customer, items: [{ productId: 1, quantity: 1, priceCents: 1 }] });
    expect(order.items[0]).toEqual({ productId: 1, quantity: 1 });
  });

  it.each([
    ['an empty cart', { customer, items: [] }],
    ['a negative quantity', { customer, items: [{ productId: 1, quantity: -1 }] }],
    ['half a product', { customer, items: [{ productId: 1, quantity: 0.5 }] }],
    ['a bad email', { customer: { ...customer, email: 'nope' }, items: [{ productId: 1, quantity: 1 }] }],
  ])('refuses %s', (_name, body) => {
    expect(newOrderSchema.safeParse(body).success).toBe(false);
  });
});
