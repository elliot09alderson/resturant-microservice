import amqp from 'amqplib';
import mongoose from 'mongoose';

export const EXCHANGE = 'restaurant.events';
export const EVENTS = {
  ORDER_CREATED: 'ORDER_CREATED',
  ORDER_STATUS_CHANGE: 'ORDER_STATUS_CHANGE',
};

export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export async function connectMongo(dbName) {
  const uri = process.env.MONGO_URI || 'mongodb://127.0.0.1:27018';
  await mongoose.connect(uri, { dbName });
  console.log(`MongoDB connected (${dbName})`);
}

/**
 * Keeps one RabbitMQ connection and reconnects when it drops.
 * `setup(channel)` runs after every (re)connect.
 */
export function connectRabbit(setup = async () => {}) {
  const url = process.env.RABBITMQ_URL || 'amqp://guest:guest@127.0.0.1:5672';
  let channel = null;

  async function open() {
    try {
      const connection = await amqp.connect(url);
      connection.on('error', (err) => console.error('RabbitMQ error:', err.message));
      connection.on('close', () => {
        channel = null;
        setTimeout(open, 3000);
      });
      try {
        const ch = await connection.createConfirmChannel();
        ch.on('error', (err) => console.error('RabbitMQ channel error:', err.message));
        ch.on('close', () => connection.close().catch(() => {}));
        await ch.assertExchange(EXCHANGE, 'topic', { durable: true });
        await setup(ch);
        channel = ch;
        console.log('RabbitMQ connected');
      } catch (err) {
        console.error('RabbitMQ setup failed:', err.message);
        await connection.close().catch(() => {});
      }
    } catch (err) {
      console.error('RabbitMQ unavailable, retrying:', err.message);
      setTimeout(open, 3000);
    }
  }

  open();

  return {
    isReady: () => channel !== null,
    /** Resolves only once the broker has confirmed the message. */
    async publish(event) {
      if (!channel) throw new Error('RabbitMQ not connected');
      const ch = channel;
      ch.publish(EXCHANGE, event.type, Buffer.from(JSON.stringify(event)), {
        persistent: true,
        contentType: 'application/json',
        messageId: event.eventId,
      });
      await ch.waitForConfirms();
    },
  };
}

/** Shared 404 and error responses; register after all routes. */
export function errorHandlers(app) {
  app.use((req, res) => res.status(404).json({ error: 'Not found' }));
  app.use((err, req, res, next) => {
    let status = err.status || 500;
    if (err.name === 'ValidationError' || err.name === 'CastError') status = 400;
    if (status >= 500) console.error(err);
    res.status(status).json({ error: status === 500 ? 'Internal server error' : err.message });
  });
}
