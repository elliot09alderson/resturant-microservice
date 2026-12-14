import express from 'express';
import mongoose from 'mongoose';
import nodemailer from 'nodemailer';
import { connectMongo, connectRabbit, errorHandlers, EVENTS, EXCHANGE } from '@restaurant/shared';
import { receiptHtml, subjectFor } from './receipt.js';

const QUEUE = 'notification.orders';
const DEAD_LETTER_QUEUE = 'notification.orders.dead';

const Notification = mongoose.model(
  'Notification',
  new mongoose.Schema(
    {
      // Unique: RabbitMQ may deliver an event more than once.
      eventId: { type: String, required: true, unique: true },
      type: String,
      orderId: String,
      recipient: String,
      message: String,
      sentAt: Date,
    },
    { timestamps: true },
  ),
);

function compose({ type, data }) {
  const order = `order #${data.orderId.slice(-6)}`;
  if (type === EVENTS.ORDER_CREATED) {
    return `Hi ${data.customerName}, your ${order} at ${data.restaurantName} (₹${data.total}) is placed.`;
  }
  if (type === EVENTS.ORDER_STATUS_CHANGE) {
    return `Hi ${data.customerName}, your ${order} is now ${data.status.replaceAll('_', ' ').toLowerCase()}.`;
  }
  throw new Error(`Unknown event type: ${type}`);
}

const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, MAIL_FROM } = process.env;
const port465 = Number(SMTP_PORT) === 465;
// A local mail catcher such as MailHog needs no login or TLS.
const localMail = ['127.0.0.1', 'localhost'].includes(SMTP_HOST);
const mailer = SMTP_HOST
  ? nodemailer.createTransport({
      host: SMTP_HOST,
      port: Number(SMTP_PORT) || 587,
      secure: port465,
      requireTLS: !port465 && !localMail,
      ignoreTLS: localMail,
      auth: SMTP_USER ? { user: SMTP_USER, pass: SMTP_PASS } : undefined,
    })
  : null;

// Emails the customer when SMTP is configured, otherwise only logs.
// A real provider never gets example.com addresses, which are reserved for tests.
async function send(event, message) {
  const recipient = event.data.customerEmail;
  if (mailer && (localMail || !recipient.endsWith('@example.com'))) {
    await mailer.sendMail({ from: MAIL_FROM || SMTP_USER || 'orders@quickbite.local', to: recipient, subject: subjectFor(event), text: message, html: receiptHtml(event) });
    console.log(`[notify] emailed ${recipient}`);
    return;
  }
  console.log(`[notify] to ${recipient}: ${message}`);
}

async function handle(event) {
  const existing = await Notification.findOne({ eventId: event.eventId });
  if (existing?.sentAt) return;

  const message = compose(event);
  await Notification.updateOne(
    { eventId: event.eventId },
    { $setOnInsert: { type: event.type, orderId: event.data.orderId, recipient: event.data.customerEmail, message } },
    { upsert: true },
  );
  await send(event, message);
  await Notification.updateOne({ eventId: event.eventId }, { $set: { sentAt: new Date() } });
}

async function consume(channel) {
  await channel.assertQueue(DEAD_LETTER_QUEUE, { durable: true });
  await channel.assertQueue(QUEUE, {
    durable: true,
    arguments: { 'x-dead-letter-exchange': '', 'x-dead-letter-routing-key': DEAD_LETTER_QUEUE },
  });
  for (const type of Object.values(EVENTS)) await channel.bindQueue(QUEUE, EXCHANGE, type);
  await channel.prefetch(1); // one at a time keeps notifications in order

  await channel.consume(QUEUE, async (msg) => {
    if (!msg) return;
    try {
      await handle(JSON.parse(msg.content.toString()));
      channel.ack(msg);
    } catch (err) {
      console.error('Notification failed:', err.message);
      // Retry once, then park the message in the dead-letter queue.
      setTimeout(() => {
        try {
          channel.nack(msg, false, !msg.fields.redelivered);
        } catch {
          // channel closed; the broker redelivers on reconnect
        }
      }, 1000);
    }
  });
}

const app = express();
let rabbit;

app.get('/health', (req, res) =>
  res.json({ service: 'notification', ok: mongoose.connection.readyState === 1, rabbit: Boolean(rabbit?.isReady()) }),
);

app.get('/notifications', async (req, res) => {
  res.json(await Notification.find().sort({ createdAt: -1 }).limit(50));
});

errorHandlers(app);

await connectMongo('notification_db');
await Notification.init();
rabbit = connectRabbit(consume);
const port = Number(process.env.NOTIFICATION_PORT) || 4003;
app.listen(port, () => console.log(`notification-service on :${port}`));
