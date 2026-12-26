import type { RequestHandler } from 'express';
import { z } from 'zod';
import { logger } from '../logger.js';
import { userIdOf } from '../middleware/auth.js';
import { HttpError } from '../middleware/errors.js';
import { createOrder, findOrder, listOrders, newOrderSchema } from '../services/orderService.js';

const idSchema = z.object({ id: z.uuid() });

export const postOrder: RequestHandler = async (req, res) => {
  const input = newOrderSchema.parse(req.body); // throws -> errorHandler answers 400
  const order = await createOrder(userIdOf(res), input);
  logger.info({ orderId: order.id, totalCents: order.totalCents }, 'order created');
  res.status(201).json(order);
};

export const getOrders: RequestHandler = async (_req, res) => {
  res.json(await listOrders(userIdOf(res)));
};

export const getOrder: RequestHandler = async (req, res) => {
  const { id } = idSchema.parse(req.params);
  const order = await findOrder(userIdOf(res), id);
  // Also for someone else's order: "not allowed" would tell that it exists.
  if (!order) throw new HttpError(404, 'Order not found');
  res.json(order);
};
