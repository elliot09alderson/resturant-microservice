import express from 'express';
import mongoose from 'mongoose';
import { connectMongo, errorHandlers, HttpError } from '@restaurant/shared';
import { MenuItem, Restaurant } from './models.js';

const app = express();
app.use(express.json());

app.get('/health', (req, res) => res.json({ service: 'restaurant', ok: mongoose.connection.readyState === 1 }));

app.get('/restaurants', async (req, res) => {
  res.json(await Restaurant.find().sort({ name: 1 }));
});

app.post('/restaurants', async (req, res) => {
  const { name, address } = req.body ?? {};
  res.status(201).json(await Restaurant.create({ name, address }));
});

app.get('/restaurants/:id/menu', async (req, res) => {
  res.json(await MenuItem.find({ restaurantId: req.params.id }).sort({ name: 1 }));
});

app.post('/restaurants/:id/menu', async (req, res) => {
  if (!(await Restaurant.exists({ _id: req.params.id }))) throw new HttpError(404, 'Restaurant not found');
  const { name, description, category, image, price, available } = req.body ?? {};
  res.status(201).json(
    await MenuItem.create({ restaurantId: req.params.id, name, description, category, image, price, available }),
  );
});

// Called by the order service: "Validate Menu Items" in the event flow.
app.post('/restaurants/:id/validate', async (req, res) => {
  const ids = req.body?.menuItemIds;
  if (!Array.isArray(ids) || ids.length === 0) throw new HttpError(400, 'menuItemIds is required');
  if (!ids.every((id) => mongoose.isValidObjectId(id))) throw new HttpError(400, 'Invalid menu item id');

  const restaurant = await Restaurant.findById(req.params.id);
  if (!restaurant) throw new HttpError(404, 'Restaurant not found');

  const items = await MenuItem.find({ _id: { $in: ids }, restaurantId: restaurant._id, available: true });
  const found = new Set(items.map((item) => item.id));
  const invalid = ids.filter((id) => !found.has(id));

  res.json({
    valid: invalid.length === 0,
    invalid,
    restaurantName: restaurant.name,
    items: items.map((item) => ({ id: item.id, name: item.name, price: item.price, image: item.image })),
  });
});

errorHandlers(app);

await connectMongo('restaurant_db');
const port = Number(process.env.RESTAURANT_PORT) || 4001;
app.listen(port, () => console.log(`restaurant-service on :${port}`));
