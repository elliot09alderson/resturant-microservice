import mongoose from 'mongoose';
import { connectMongo } from '@restaurant/shared';
import { MenuItem, Restaurant } from './models.js';

// Safe to run repeatedly: matches by name and refreshes the sample data.
// [name, category, price, image file in client/public/food]
const data = [
  {
    name: 'Quickbite Kitchen',
    address: '12 Market Road',
    menu: [
      ['Crispy Spring Rolls', 'APPETIZER', 180, 'spring-rolls.png'],
      ['Bruschetta', 'APPETIZER', 160, 'bruschetta.png'],
      ['Grilled Salmon', 'MAIN_COURSE', 520, 'salmon.png'],
      ['Beef Tenderloin', 'MAIN_COURSE', 640, 'tenderloin.png'],
      ['Chocolate Lava Cake', 'DESSERT', 220, 'lava-cake.png'],
      ['Tiramisu', 'DESSERT', 240, 'tiramisu.png'],
      ['Mango Panna Cotta', 'DESSERT', 200, 'panna-cotta.png'],
      ['Passion Fruit Mojito', 'BEVERAGE', 190, 'mojito.svg'],
    ],
  },
  {
    name: 'Pizza Yard',
    address: '4 Lake View',
    menu: [
      ['Margherita', 'MAIN_COURSE', 220, 'margherita.svg'],
      ['Farmhouse', 'MAIN_COURSE', 320, 'farmhouse.svg'],
    ],
  },
];

await connectMongo('restaurant_db');
for (const { name, address, menu } of data) {
  const restaurant = await Restaurant.findOneAndUpdate(
    { name },
    { $setOnInsert: { name, address } },
    { upsert: true, new: true },
  );
  for (const [itemName, category, price, file] of menu) {
    await MenuItem.updateOne(
      { restaurantId: restaurant._id, name: itemName },
      { $set: { category, price, image: `/food/${file}` }, $setOnInsert: { available: true } },
      { upsert: true },
    );
  }
}
console.log('Seed complete');
await mongoose.disconnect();
