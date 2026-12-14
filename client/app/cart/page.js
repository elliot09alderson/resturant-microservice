'use client';
import Link from 'next/link';
import { money } from '../../lib/money';
import { useStore } from '../../lib/store';

export default function CartPage() {
  const { cart, ready, subtotal, remove, setQuantity } = useStore();
  if (!ready) return null;

  return (
    <div className="narrow">
      <h1 className="page-title">Shopping Cart</h1>
      {cart.items.length === 0 ? (
        <p className="center">Your cart is empty. <Link href="/" className="accent">Browse the menu →</Link></p>
      ) : (
        <>
          <ul className="lines">
            {cart.items.map((item) => (
              <li key={item.id} className="line">
                <img src={item.image} alt="" />
                <div className="line-info">
                  <h3>{item.name}</h3>
                  <small>{item.category}</small>
                  <small>{cart.restaurantName}</small>
                  <label className="qty">
                    Qty
                    <select value={item.quantity} onChange={(e) => setQuantity(item.id, Number(e.target.value))}>
                      {Array.from({ length: Math.max(10, item.quantity) }, (_, i) => (
                        <option key={i + 1}>{i + 1}</option>
                      ))}
                    </select>
                  </label>
                </div>
                <div className="line-side">
                  <span>{money(item.price * item.quantity)}</span>
                  <button type="button" className="link" onClick={() => remove(item.id)}>Remove</button>
                </div>
              </li>
            ))}
          </ul>
          <div className="total-row">
            <strong>Subtotal</strong>
            <strong>{money(subtotal)}</strong>
          </div>
          <small>Delivery and taxes will be calculated at checkout.</small>
          <Link href="/checkout" className="btn block">Checkout</Link>
          <p className="center">or <Link href="/" className="accent">Continue Shopping →</Link></p>
        </>
      )}
    </div>
  );
}
