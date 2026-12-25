import type { RequestHandler } from 'express';
import { z } from 'zod';
import { HttpError } from '../middleware/errors.js';
import { findProduct, listProducts } from '../services/productService.js';

const idSchema = z.object({ id: z.coerce.number().int().positive().max(2147483647) });

export const getProducts: RequestHandler = async (_req, res) => {
  res.json(await listProducts());
};

export const getProduct: RequestHandler = async (req, res) => {
  const { id } = idSchema.parse(req.params);
  const product = await findProduct(id);
  if (!product) throw new HttpError(404, 'Product not found');
  res.json(product);
};
