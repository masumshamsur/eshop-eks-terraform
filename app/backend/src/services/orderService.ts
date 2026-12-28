import { z } from 'zod';
import { withTransaction, getPool } from '../database/pool.js';
import { HttpError } from '../middleware/errors.js';

// What the frontend may send. There is no price here on purpose: anyone can change what a
// browser sends, so the price always comes from the database. Extra fields are ignored.
export const newOrderSchema = z.object({
  customer: z.object({
    name: z.string().trim().min(1, 'Name is required').max(100),
    email: z.email('Enter a valid email address').max(200),
    address: z.string().trim().min(5, 'Address is too short').max(500),
  }),
  items: z
    .array(
      z.object({
        productId: z.int().positive().max(2147483647),
        quantity: z.int().min(1).max(20),
      }),
    )
    .min(1, 'The cart is empty')
    .max(50),
});

export type NewOrder = z.infer<typeof newOrderSchema>;

export interface OrderLine {
  productId: number;
  name: string;
  emoji: string;
  quantity: number;
  unitPriceCents: number;
}

export interface Order {
  id: string;
  customerName: string;
  totalCents: number;
  createdAt: Date;
  items: OrderLine[];
}

interface ProductRow {
  id: number;
  name: string;
  emoji: string;
  price_cents: number;
  stock: number;
}

// Pure function (no database), so it is easy to unit test.
export function buildOrderLines(items: NewOrder['items'], products: ProductRow[]) {
  // The same product twice in the list becomes one line.
  const quantities = new Map<number, number>();
  for (const item of items) {
    quantities.set(item.productId, (quantities.get(item.productId) ?? 0) + item.quantity);
  }

  const lines: OrderLine[] = [];
  for (const [productId, quantity] of quantities) {
    const product = products.find((p) => p.id === productId);
    if (!product) throw new HttpError(400, `Product ${productId} does not exist`);
    if (product.stock < quantity) throw new HttpError(409, `Only ${product.stock} left of ${product.name}`);
    lines.push({
      productId,
      name: product.name,
      emoji: product.emoji,
      quantity,
      unitPriceCents: product.price_cents,
    });
  }
  const totalCents = lines.reduce((sum, line) => sum + line.unitPriceCents * line.quantity, 0);
  return { lines, totalCents };
}

export async function createOrder(userId: string, input: NewOrder): Promise<Order> {
  return withTransaction(async (client) => {
    const ids = input.items.map((item) => item.productId);

    // FOR UPDATE locks these products until we finish, so two customers can't both buy the
    // last one. ORDER BY makes everyone take the locks in the same order (no deadlocks).
    const { rows: products } = await client.query<ProductRow>(
      'SELECT id, name, emoji, price_cents, stock FROM products WHERE id = ANY($1) ORDER BY id FOR UPDATE',
      [ids],
    );
    const { lines, totalCents } = buildOrderLines(input.items, products);

    const { customer } = input;
    const { rows } = await client.query<{ id: string; created_at: Date }>(
      `INSERT INTO orders (user_id, customer_name, customer_email, shipping_address, total_cents)
       VALUES ($1, $2, $3, $4, $5) RETURNING id, created_at`,
      [userId, customer.name, customer.email, customer.address, totalCents],
    );
    const order = rows[0]!;

    for (const line of lines) {
      await client.query(
        'INSERT INTO order_items (order_id, product_id, quantity, unit_price_cents) VALUES ($1, $2, $3, $4)',
        [order.id, line.productId, line.quantity, line.unitPriceCents],
      );
      await client.query('UPDATE products SET stock = stock - $1 WHERE id = $2', [line.quantity, line.productId]);
    }

    return { id: order.id, customerName: customer.name, totalCents, createdAt: order.created_at, items: lines };
  });
}

export interface OrderSummary {
  id: string;
  totalCents: number;
  createdAt: Date;
}

// "My orders": the newest 50 of this customer.
export async function listOrders(userId: string): Promise<OrderSummary[]> {
  const { rows } = await getPool().query<OrderSummary>(
    `SELECT id, total_cents AS "totalCents", created_at AS "createdAt"
     FROM orders WHERE user_id = $1 ORDER BY created_at DESC LIMIT 50`,
    [userId],
  );
  return rows;
}

// Looks for the order AND its owner, so a customer can only open their own orders.
export async function findOrder(userId: string, id: string): Promise<Order | undefined> {
  const { rows } = await getPool().query<Omit<Order, 'items'>>(
    `SELECT id, customer_name AS "customerName", total_cents AS "totalCents", created_at AS "createdAt"
     FROM orders WHERE id = $1 AND user_id = $2`,
    [id, userId],
  );
  if (!rows[0]) return undefined;

  const { rows: items } = await getPool().query<OrderLine>(
    `SELECT i.product_id AS "productId", p.name, p.emoji, i.quantity, i.unit_price_cents AS "unitPriceCents"
     FROM order_items i JOIN products p ON p.id = i.product_id
     WHERE i.order_id = $1 ORDER BY i.product_id`,
    [id],
  );
  return { ...rows[0], items };
}
