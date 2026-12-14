'use client';
import { useState } from 'react';
import { api } from '../../lib/api';
import { money } from '../../lib/money';
import { usePolling } from '../../lib/usePolling';

const NEXT = {
  PLACED: ['CONFIRMED', 'CANCELLED'],
  CONFIRMED: ['PREPARING', 'CANCELLED'],
  PREPARING: ['OUT_FOR_DELIVERY'],
  OUT_FOR_DELIVERY: ['DELIVERED'],
};
const label = (status) => status.replaceAll('_', ' ').toLowerCase();

export default function OrdersPage() {
  const { data: orders, error, reload } = usePolling('/orders');
  const [actionError, setActionError] = useState('');

  async function change(id, status) {
    setActionError('');
    try {
      await api(`/orders/${id}/status`, { method: 'PATCH', body: JSON.stringify({ status }) });
    } catch (err) {
      setActionError(err.message);
    }
    reload();
  }

  return (
    <div className="narrow">
      <h1 className="page-title">My Orders</h1>
      {(error || actionError) && <p role="alert" className="error">{error || actionError}</p>}
      {orders?.length === 0 && <p>No orders yet.</p>}
      <ul>
        {orders?.map((order) => (
          <li key={order._id} className="card">
            <div className="row">
              <span>
                #{order._id.slice(-6)} · {order.restaurantName}
                <small>{order.customerName} · {order.items.map((i) => `${i.quantity}× ${i.name}`).join(', ')} · {money(order.total)}</small>
              </span>
              <span className="badge">{label(order.status)}</span>
            </div>
            <div className="actions">
              {(NEXT[order.status] || []).map((status) => (
                <button key={status} onClick={() => change(order._id, status)}>Mark {label(status)}</button>
              ))}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
