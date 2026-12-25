import type { RequestHandler } from 'express';
import { z } from 'zod';
import { logger } from '../logger.js';
import { HttpError } from '../middleware/errors.js';
import { createOrder, findOrder, newOrderSchema } from '../services/orderService.js';

const idSchema = z.object({ id: z.uuid() });

export const postOrder: RequestHandler = async (req, res) => {
  const input = newOrderSchema.parse(req.body); // throws -> errorHandler answers 400
  const order = await createOrder(input);
  logger.info({ orderId: order.id, totalCents: order.totalCents }, 'order created');
  res.status(201).json(order);
};

export const getOrder: RequestHandler = async (req, res) => {
  const { id } = idSchema.parse(req.params);
  const order = await findOrder(id);
  if (!order) throw new HttpError(404, 'Order not found');
  res.json(order);
};
