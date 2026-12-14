import express from 'express';
import mongoose from 'mongoose';
import { connectMongo, connectRabbit, errorHandlers, EVENTS, HttpError } from '@restaurant/shared';
import { Order, PRICING, STATUS_FLOW } from './models.js';
import { buildEvent, startOutbox } from './outbox.js';

const restaurantUrl = process.env.RESTAURANT_SERVICE_URL || 'http://127.0.0.1:4001';
const rabbit = connectRabbit();
let flushOutbox = () => {};

const app = express();
app.use(express.json());

app.get('/health', (req, res) =>
  res.json({ service: 'order', ok: mongoose.connection.readyState === 1, rabbit: rabbit.isReady() }),
);

function parseOrder(body = {}) {
  const { restaurantId, customerName, customerEmail, items } = body;
  if (!mongoose.isValidObjectId(restaurantId)) throw new HttpError(400, 'A valid restaurantId is required');
  if (typeof customerName !== 'string' || !customerName.trim()) throw new HttpError(400, 'customerName is required');
  if (typeof customerEmail !== 'string' || !/^\S+@\S+\.\S+$/.test(customerEmail.trim())) {
    throw new HttpError(400, 'A valid customerEmail is required');
  }
  if (!Array.isArray(items) || items.length === 0) throw new HttpError(400, 'At least one item is required');

  const quantities = new Map();
  for (const item of items) {
    const quantity = item?.quantity;
    if (!mongoose.isValidObjectId(item?.menuItemId) || !Number.isInteger(quantity) || quantity < 1 || quantity > 50) {
      throw new HttpError(400, 'Each item needs a menuItemId and a quantity from 1 to 50');
    }
    const id = String(item.menuItemId);
    quantities.set(id, (quantities.get(id) || 0) + quantity);
  }
  return { restaurantId: String(restaurantId), customerName, customerEmail, quantities, delivery: parseDelivery(body.delivery) };
}

function parseDelivery(input) {
  const delivery = {};
  for (const field of ['company', 'address', 'city', 'state', 'pincode', 'phone']) {
    const value = typeof input?.[field] === 'string' ? input[field].trim() : '';
    if (!value && field !== 'company') throw new HttpError(400, `${field} is required`);
    if (value.length > 200) throw new HttpError(400, `${field} is too long`);
    delivery[field] = value;
  }
  if (!/^\d{6}$/.test(delivery.pincode)) throw new HttpError(400, 'pincode must be 6 digits');
  if (!/^\+?[\d\s-]{8,15}$/.test(delivery.phone)) throw new HttpError(400, 'A valid phone number is required');
  return delivery;
}

async function validateItems(restaurantId, menuItemIds) {
  let response;
  try {
    response = await fetch(`${restaurantUrl}/restaurants/${restaurantId}/validate`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ menuItemIds }),
      signal: AbortSignal.timeout(5000),
    });
  } catch {
    throw new HttpError(503, 'Restaurant service is unavailable');
  }
  if (response.status === 404) throw new HttpError(422, 'Restaurant not found');
  if (!response.ok) throw new HttpError(502, 'Restaurant service could not validate the items');
  const result = await response.json();
  if (!result.valid) throw new HttpError(422, 'Some items are not available at this restaurant');
  return result;
}

app.post('/orders', async (req, res) => {
  const idempotencyKey = req.get('idempotency-key') || undefined;
  if (idempotencyKey) {
    const existing = await Order.findOne({ idempotencyKey });
    if (existing) return res.json(existing);
  }

  const { restaurantId, customerName, customerEmail, quantities, delivery } = parseOrder(req.body);
  const validation = await validateItems(restaurantId, [...quantities.keys()]);

  // Names and prices come from the restaurant service, never from the client.
  const items = validation.items.map((item) => ({
    menuItemId: item.id,
    name: item.name,
    price: item.price,
    image: item.image,
    quantity: quantities.get(item.id),
  }));
  const subtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const tax = Math.round(subtotal * PRICING.taxRate * 100) / 100;
  const order = new Order({
    restaurantId,
    restaurantName: validation.restaurantName,
    customerName,
    customerEmail,
    items,
    delivery,
    subtotal,
    deliveryFee: PRICING.deliveryFee,
    tax,
    total: Math.round((subtotal + PRICING.deliveryFee + tax) * 100) / 100,
    idempotencyKey,
  });
  order.outbox.push(buildEvent(EVENTS.ORDER_CREATED, order));

  try {
    await order.save();
  } catch (err) {
    // Two requests with the same key raced; return the one that won.
    if (err.code === 11000 && idempotencyKey) return res.json(await Order.findOne({ idempotencyKey }));
    throw err;
  }

  res.status(201).json(order);
  flushOutbox();
});

app.get('/orders', async (req, res) => {
  res.json(await Order.find().sort({ createdAt: -1 }).limit(50));
});

// Lets the client show the same charges the server applies.
app.get('/orders/pricing', (req, res) => res.json(PRICING));

app.get('/orders/:id', async (req, res) => {
  const order = await Order.findById(req.params.id);
  if (!order) throw new HttpError(404, 'Order not found');
  res.json(order);
});

app.patch('/orders/:id/status', async (req, res) => {
  const status = req.body?.status;
  const current = await Order.findById(req.params.id);
  if (!current) throw new HttpError(404, 'Order not found');
  if (!STATUS_FLOW[current.status].includes(status)) {
    throw new HttpError(409, `Cannot change status from ${current.status} to ${status}`);
  }

  const previousStatus = current.status;
  const event = buildEvent(EVENTS.ORDER_STATUS_CHANGE, current, { previousStatus, status });
  // Filtering on the old status stops two concurrent updates from both applying.
  const order = await Order.findOneAndUpdate(
    { _id: current._id, status: previousStatus },
    { $set: { status }, $push: { outbox: event } },
    { new: true },
  );
  if (!order) throw new HttpError(409, 'Order was changed by someone else; reload and try again');

  res.json(order);
  flushOutbox();
});

errorHandlers(app);

await connectMongo('order_db');
await Order.init();
flushOutbox = startOutbox(rabbit);
const port = Number(process.env.ORDER_PORT) || 4002;
app.listen(port, () => console.log(`order-service on :${port}`));
