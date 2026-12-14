'use client';
import { usePolling } from '../../lib/usePolling';

export default function NotificationsPage() {
  const { data, error } = usePolling('/notifications');

  return (
    <div className="narrow">
      <h1 className="page-title">Notifications</h1>
      {error && <p role="alert" className="error">{error}</p>}
      {data?.length === 0 && <p>Nothing sent yet.</p>}
      <ul>
        {data?.map((n) => (
          <li key={n._id} className="card">
            {n.message}
            <small>{n.recipient} · {n.type} · {n.sentAt ? new Date(n.sentAt).toLocaleString() : 'pending'}</small>
          </li>
        ))}
      </ul>
    </div>
  );
}
