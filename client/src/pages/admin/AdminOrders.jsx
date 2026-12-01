import { useEffect, useState } from 'react';
import { api } from '../../api/client.js';
import Message from '../../components/Message.jsx';
import { StatusBadge } from '../../components/OrderCard.jsx';
import { formatDate, formatMoney } from '../../utils/format.js';
import { Icon } from '../../components/Icons.jsx';

const STATUSES = ['paid', 'shipped', 'delivered'];

export default function AdminOrders() {
  const [orders, setOrders] = useState([]);
  const [q, setQ] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    const t = setTimeout(() => {
      const qs = new URLSearchParams();
      if (q.trim()) qs.set('q', q.trim());
      if (statusFilter) qs.set('status', statusFilter);
      if (from) qs.set('from', from);
      if (to) qs.set('to', to);
      const query = qs.toString();
      api(query ? `/orders?${query}` : '/orders')
        .then(setOrders)
        .catch((err) => setError(err.message));
    }, 200);
    return () => clearTimeout(t);
  }, [q, statusFilter, from, to]);

  async function changeStatus(orderId, status) {
    setError('');
    try {
      await api(`/orders/${orderId}/status`, { method: 'PATCH', body: { status } });
      setOrders((prev) => prev.map((o) => (o.id === orderId ? { ...o, status } : o)));
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight">Orders</h1>
        <p className="text-sm text-muted">Filter by order number, customer, date, or status and update fulfillment.</p>
      </div>

      <Message>{error}</Message>

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative min-w-56 flex-1 sm:max-w-xs">
          <Icon.Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <input
            className="input pl-10"
            placeholder="Order #, customer name or email"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </div>
        <select
          className="input w-auto"
          aria-label="Filter by status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
        >
          <option value="">All statuses</option>
          <option value="paid">Confirmed (Paid)</option>
          <option value="shipped">Shipped</option>
          <option value="delivered">Delivered</option>
        </select>
        <input
          type="date"
          aria-label="Filter orders from date"
          className="input w-auto"
          value={from}
          onChange={(e) => setFrom(e.target.value)}
        />
        <input
          type="date"
          aria-label="Filter orders to date"
          className="input w-auto"
          value={to}
          onChange={(e) => setTo(e.target.value)}
        />
        {(q || statusFilter || from || to) && (
          <button
            type="button"
            className="btn-link text-xs"
            onClick={() => {
              setQ('');
              setStatusFilter('');
              setFrom('');
              setTo('');
            }}
          >
            Clear filters
          </button>
        )}
      </div>

      <div className="card overflow-x-auto">
        <table className="w-full min-w-[780px] text-left text-sm">
          <thead className="border-b border-line bg-surface-2/50 text-xs uppercase tracking-wider text-muted">
            <tr>
              <th className="p-3.5 font-semibold">Order</th>
              <th className="p-3.5 font-semibold">Customer</th>
              <th className="p-3.5 font-semibold">Items</th>
              <th className="p-3.5 font-semibold">Payment</th>
              <th className="p-3.5 font-semibold">Total</th>
              <th className="p-3.5 font-semibold">Date</th>
              <th className="p-3.5 font-semibold">Status</th>
            </tr>
          </thead>
          <tbody>
            {orders.map((order) => (
              <tr key={order.id} className="border-b border-line align-top last:border-0 hover:bg-surface-2/50">
                <td className="p-3.5">
                  <p className="font-bold">#{order.id}</p>
                  <div className="mt-1"><StatusBadge status={order.status} /></div>
                </td>
                <td className="p-3.5">
                  <p className="font-semibold">{order.customer_name}</p>
                  <p className="text-xs text-muted">{order.customer_email}</p>
                </td>
                <td className="p-3.5 text-muted">
                  {order.items.map((item, i) => (
                    <p key={i}>
                      {item.name} × {item.quantity}
                    </p>
                  ))}
                </td>
                <td className="p-3.5 text-xs text-muted">{order.payment_method}</td>
                <td className="p-3.5 font-bold tabular-nums">{formatMoney(order.total)}</td>
                <td className="p-3.5 text-muted">{formatDate(order.created_at)}</td>
                <td className="p-3.5">
                  <select
                    className="input w-auto py-1.5 capitalize"
                    value={order.status}
                    aria-label={`Status of order ${order.id}`}
                    onChange={(e) => changeStatus(order.id, e.target.value)}
                  >
                    {STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {s === 'paid' ? 'confirmed (paid)' : s}
                      </option>
                    ))}
                  </select>
                </td>
              </tr>
            ))}
            {orders.length === 0 && !error && (
              <tr>
                <td colSpan="7" className="p-8 text-center text-muted">
                  No orders match your filters.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
