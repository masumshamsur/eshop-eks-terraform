import { getPool } from '../database/pool.js';

export interface Product {
  id: number;
  name: string;
  description: string;
  category: string;
  emoji: string;
  priceCents: number;
  inStock: boolean;
}

const COLUMNS = `id, name, description, category, emoji,
  price_cents AS "priceCents", stock > 0 AS "inStock"`;

export async function listProducts(): Promise<Product[]> {
  const { rows } = await getPool().query<Product>(`SELECT ${COLUMNS} FROM products ORDER BY id`);
  return rows;
}

export async function findProduct(id: number): Promise<Product | undefined> {
  // $1 is a parameter: the value is sent apart from the SQL text, so SQL injection is impossible.
  const { rows } = await getPool().query<Product>(`SELECT ${COLUMNS} FROM products WHERE id = $1`, [id]);
  return rows[0];
}
