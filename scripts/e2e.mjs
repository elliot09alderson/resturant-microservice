// Runs the whole event flow against the running services.
import assert from 'node:assert/strict';

const G = 'http://127.0.0.1:4000/api';
const R = G;
const O = G;
const N = G;

async function call(url, method = 'GET', body, headers = {}) {
  const res = await fetch(url, {
    method,
    headers: { 'content-type': 'application/json', ...headers },
    body: body && JSON.stringify(body),
  });
  return { status: res.status, body: await res.json() };
}

const step = (name) => console.log(`ok - ${name}`);

async function waitFor(check) {
  for (let i = 0; i < 40; i++) {
    const value = await check();
    if (value) return value;
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error('timed out');
}

const [restaurant, other] = (await call(`${R}/restaurants`)).body;
assert.ok(restaurant && other, 'run "npm run seed" first');
const menu = (await call(`${R}/restaurants/${restaurant._id}/menu`)).body;
const otherMenu = (await call(`${R}/restaurants/${other._id}/menu`)).body;

const order = {
  restaurantId: restaurant._id,
  customerName: 'Test User',
  customerEmail: 'test@example.com',
  items: [{ menuItemId: menu[0]._id, quantity: 2, price: 1 }],
  delivery: { address: '1 Test Street', city: 'Pune', state: 'MH', pincode: '411001', phone: '9000000000' },
};

const key = { 'idempotency-key': `e2e-${Date.now()}` };
const [a, b] = await Promise.all([
  call(`${O}/orders`, 'POST', order, key),
  call(`${O}/orders`, 'POST', order, key),
]);
assert.equal(a.body._id, b.body._id);
assert.deepEqual([a.status, b.status].sort(), [200, 201]);
assert.equal(a.body.total, Math.round((menu[0].price * 2 * 1.05 + 40) * 100) / 100);
step('order placed once for two identical requests, priced by the server');

const bad = await call(`${O}/orders`, 'POST', { ...order, items: [{ menuItemId: otherMenu[0]._id, quantity: 1 }] });
assert.equal(bad.status, 422);
step('item from another restaurant rejected');

assert.equal((await call(`${G}/restaurants/${restaurant._id}/validate`, 'POST', { menuItemIds: [menu[0]._id] })).status, 404);
step('internal validate route is not exposed by the gateway');

assert.equal((await call(`${O}/orders`, 'POST', { ...order, delivery: undefined })).status, 400);
step('order without a delivery address rejected');

const id = a.body._id;
const notes = async () => (await call(`${N}/notifications`)).body.filter((n) => n.orderId === id && n.sentAt);
await waitFor(async () => (await notes()).length === 1);
step('ORDER_CREATED notification sent');

const changes = await Promise.all([1, 2].map(() => call(`${O}/orders/${id}/status`, 'PATCH', { status: 'CONFIRMED' })));
assert.deepEqual(changes.map((c) => c.status).sort(), [200, 409]);
step('concurrent status change applied once');

assert.equal((await call(`${O}/orders/${id}/status`, 'PATCH', { status: 'DELIVERED' })).status, 409);
step('invalid status jump rejected');

await waitFor(async () => (await notes()).length === 2);
step('ORDER_STATUS_CHANGE notification sent');
console.log('All checks passed');
