'use client';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { api } from '../../lib/api';
import { money } from '../../lib/money';
import { useStore } from '../../lib/store';

const FIELDS = {
  firstName: { label: 'First name', half: true, autoComplete: 'given-name' },
  lastName: { label: 'Last name', half: true, autoComplete: 'family-name' },
  company: { label: 'Company', optional: true, autoComplete: 'organization' },
  address: { label: 'Address', autoComplete: 'street-address' },
  city: { label: 'City', autoComplete: 'address-level2' },
  state: { label: 'State', half: true, autoComplete: 'address-level1' },
  pincode: { label: 'Pincode', half: true, autoComplete: 'postal-code', inputMode: 'numeric', pattern: '\\d{6}', title: '6 digit pincode' },
  phone: { label: 'Phone', type: 'tel', autoComplete: 'tel', pattern: '\\+?[0-9 \\-]{8,15}', title: '8 to 15 digits' },
};
const EMPTY = Object.fromEntries(['email', ...Object.keys(FIELDS)].map((name) => [name, '']));

export default function CheckoutPage() {
  const { cart, ready, subtotal, remove, setQuantity, clear } = useStore();
  const [form, setForm] = useState(EMPTY);
  const [pricing, setPricing] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [placed, setPlaced] = useState(null);
  // Reused while retrying the same order, so a retry cannot create a second one.
  const orderKey = useRef(null);

  useEffect(() => {
    api('/orders/pricing').then(setPricing).catch((err) => setError(err.message));
  }, []);

  useEffect(() => {
    orderKey.current = null;
  }, [cart, form]);

  const field = (name, { label, half, optional, ...props }) => (
    <label key={name} className={half ? 'half' : ''}>
      {label}
      <input
        {...props}
        name={name}
        placeholder={label}
        required={!optional}
        maxLength={200}
        value={form[name]}
        onChange={(e) => setForm((f) => ({ ...f, [name]: e.target.value }))}
      />
    </label>
  );

  async function confirm(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    orderKey.current ||= `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    const { email, firstName, lastName, ...delivery } = form;
    try {
      const order = await api('/orders', {
        method: 'POST',
        headers: { 'idempotency-key': orderKey.current },
        body: JSON.stringify({
          restaurantId: cart.restaurantId,
          customerName: `${firstName} ${lastName}`.trim(),
          customerEmail: email,
          delivery,
          items: cart.items.map((i) => ({ menuItemId: i.id, quantity: i.quantity })),
        }),
      });
      setPlaced(order);
      clear();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  if (placed) {
    return (
      <div className="narrow center">
        <h1 className="page-title">Order confirmed</h1>
        <p role="status">Order #{placed._id.slice(-6)} placed, total {money(placed.total)}.</p>
        <Link href="/orders" className="btn">Track order</Link>
      </div>
    );
  }
  if (!ready) return null;
  if (cart.items.length === 0) {
    return (
      <div className="narrow center">
        <h1 className="page-title">Checkout</h1>
        <p>Your cart is empty. <Link href="/" className="accent">Browse the menu →</Link></p>
      </div>
    );
  }

  const tax = pricing ? Math.round(subtotal * pricing.taxRate * 100) / 100 : 0;

  return (
    <form className="wrap checkout" onSubmit={confirm}>
      <div>
        <h2>Contact information</h2>
        <div className="fields">
          {field('email', { label: 'Email', type: 'email', autoComplete: 'email' })}
        </div>
        <hr />
        <h2>Shipping information</h2>
        <div className="fields">
          {Object.entries(FIELDS).map(([name, props]) => field(name, props))}
        </div>
      </div>

      <div>
        <h2>Order summary</h2>
        <div className="summary">
          <ul className="lines">
            {cart.items.map((item) => (
              <li key={item.id} className="line">
                <img src={item.image} alt="" />
                <div className="line-info">
                  <h3>{item.name}</h3>
                  <small>{item.category}</small>
                  <span>{money(item.price)}</span>
                </div>
                <div className="line-side">
                  <button type="button" className="link muted" aria-label={`Remove ${item.name}`} onClick={() => remove(item.id)}>
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13" /></svg>
                  </button>
                  <select aria-label={`Quantity of ${item.name}`} value={item.quantity} onChange={(e) => setQuantity(item.id, Number(e.target.value))}>
                    {Array.from({ length: Math.max(10, item.quantity) }, (_, i) => (
                      <option key={i + 1}>{i + 1}</option>
                    ))}
                  </select>
                </div>
              </li>
            ))}
          </ul>
          <div className="totals">
            <div className="total-row"><span>Subtotal</span><span>{money(subtotal)}</span></div>
            <div className="total-row"><span>Shipping</span><span>{pricing ? money(pricing.deliveryFee) : '…'}</span></div>
            <div className="total-row"><span>Taxes</span><span>{pricing ? money(tax) : '…'}</span></div>
            <div className="total-row grand"><strong>Total</strong><strong>{pricing ? money(subtotal + pricing.deliveryFee + tax) : '…'}</strong></div>
          </div>
          <div className="confirm">
            {error && <p role="alert" className="error">{error}</p>}
            <button className="btn block" disabled={busy}>{busy ? 'Placing…' : 'Confirm order'}</button>
          </div>
        </div>
      </div>
    </form>
  );
}
