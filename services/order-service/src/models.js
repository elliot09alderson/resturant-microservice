import mongoose from 'mongoose';

export const STATUS_FLOW = {
  PLACED: ['CONFIRMED', 'CANCELLED'],
  CONFIRMED: ['PREPARING', 'CANCELLED'],
  PREPARING: ['OUT_FOR_DELIVERY'],
  OUT_FOR_DELIVERY: ['DELIVERED'],
  DELIVERED: [],
  CANCELLED: [],
};

export const PRICING = { deliveryFee: 40, taxRate: 0.05 };

const orderSchema = new mongoose.Schema(
  {
    restaurantId: { type: String, required: true },
    restaurantName: String,
    customerName: { type: String, required: true, trim: true },
    customerEmail: { type: String, required: true, trim: true },
    items: [{ _id: false, menuItemId: String, name: String, price: Number, image: String, quantity: Number }],
    delivery: { company: String, address: String, city: String, state: String, pincode: String, phone: String },
    subtotal: Number,
    deliveryFee: Number,
    tax: Number,
    total: { type: Number, required: true },
    status: { type: String, enum: Object.keys(STATUS_FLOW), default: 'PLACED' },
    idempotencyKey: String,
    // Events waiting to be published. Written in the same document update as the
    // order change, so an event is never lost if RabbitMQ is down.
    outbox: [{ _id: false, eventId: String, type: { type: String }, occurredAt: Date, data: Object }],
  },
  { timestamps: true },
);

orderSchema.index(
  { idempotencyKey: 1 },
  { unique: true, partialFilterExpression: { idempotencyKey: { $type: 'string' } } },
);
orderSchema.index({ 'outbox.eventId': 1 });

orderSchema.set('toJSON', {
  transform: (doc, ret) => {
    delete ret.outbox;
    delete ret.idempotencyKey;
    return ret;
  },
});

export const Order = mongoose.model('Order', orderSchema);
