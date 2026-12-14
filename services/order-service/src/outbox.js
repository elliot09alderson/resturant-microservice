import { randomUUID } from 'node:crypto';
import { Order } from './models.js';

export function buildEvent(type, order, extra = {}) {
  return {
    eventId: randomUUID(),
    type,
    occurredAt: new Date(),
    data: {
      orderId: String(order._id),
      customerName: order.customerName,
      customerEmail: order.customerEmail,
      restaurantName: order.restaurantName,
      total: order.total,
      status: order.status,
      ...extra,
    },
  };
}

/** Publishes pending events in order and removes each once the broker confirms it. */
export function startOutbox(rabbit) {
  let running = false;
  let again = false;

  async function flush() {
    if (running) {
      again = true;
      return;
    }
    running = true;
    try {
      do {
        again = false;
        if (!rabbit.isReady()) break;
        const orders = await Order.find({ 'outbox.0': { $exists: true } }).limit(100).lean();
        for (const order of orders) {
          for (const { eventId, type, occurredAt, data } of order.outbox) {
            await rabbit.publish({ eventId, type, occurredAt, data });
            await Order.updateOne({ _id: order._id }, { $pull: { outbox: { eventId } } }, { timestamps: false });
          }
        }
      } while (again);
    } catch (err) {
      console.error('Outbox publish failed, will retry:', err.message);
    } finally {
      running = false;
    }
  }

  setInterval(flush, 2000);
  return flush;
}
