import { useEffect, useState } from 'react';
import { api } from '../../api/client.js';
import Message from '../../components/Message.jsx';
import Modal from '../../components/Modal.jsx';
import { StatusBadge } from '../../components/OrderCard.jsx';
import { formatDate, formatMoney } from '../../utils/format.js';
import { Icon } from '../../components/Icons.jsx';

export default function AdminCustomers() {
  const [customers, setCustomers] = useState([]);
  const [search, setSearch] = useState('');
  const [error, setError] = useState('');
  const [detail, setDetail] = useState(null);
  const [loadingDetail, setLoadingDetail] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => {
      const q = search.trim();
      api(q ? `/admin/customers?q=${encodeURIComponent(q)}` : '/admin/customers')
        .then(setCustomers)
        .catch((err) => setError(err.message));
    }, 200);
    return () => clearTimeout(t);
  }, [search]);

  async function inspectCustomer(id) {
    setLoadingDetail(true);
    setError('');
    try {
      const data = await api(`/admin/customers/${id}`);
      setDetail(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoadingDetail(false);
    }
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight">Customers</h1>
        <p className="text-sm text-muted">View registered customers, spend totals, and individual order history.</p>
      </div>

      <Message>{error}</Message>

      <div className="relative max-w-sm">
        <Icon.Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
        <input
          className="input pl-10"
          placeholder="Search name or email..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      <div className="card overflow-x-auto">
        <table className="w-full min-w-[640px] text-left text-sm">
          <thead className="border-b border-line bg-surface-2/50 text-xs uppercase tracking-wider text-muted">
            <tr>
              <th className="p-3.5 font-semibold">Customer</th>
              <th className="p-3.5 font-semibold">Joined</th>
              <th className="p-3.5 font-semibold">Orders</th>
              <th className="p-3.5 font-semibold">Total Spent</th>
              <th className="p-3.5 text-right font-semibold">History</th>
            </tr>
          </thead>
          <tbody>
            {customers.map((c) => (
              <tr key={c.id} className="border-b border-line last:border-0 hover:bg-surface-2/50">
                <td className="p-3.5">
                  <p className="font-semibold">{c.name}</p>
                  <p className="text-xs text-muted">{c.email}</p>
                </td>
                <td className="p-3.5 text-muted">{formatDate(c.created_at)}</td>
                <td className="p-3.5 font-semibold tabular-nums">{c.order_count}</td>
                <td className="p-3.5 font-bold tabular-nums">{formatMoney(c.total_spent)}</td>
                <td className="p-3.5 text-right">
                  <button
                    type="button"
                    disabled={loadingDetail}
                    onClick={() => inspectCustomer(c.id)}
                    className="btn-link"
                  >
                    View orders
                  </button>
                </td>
              </tr>
            ))}
            {customers.length === 0 && (
              <tr>
                <td colSpan="5" className="p-8 text-center text-muted">
                  No customers found.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {detail && (
        <Modal title={`${detail.customer.name} · Orders`} onClose={() => setDetail(null)}>
          <div className="space-y-4">
            <div className="rounded-xl bg-surface-2 p-3 text-sm">
              <p className="font-bold">{detail.customer.name}</p>
              <p className="text-xs text-muted">{detail.customer.email} · Joined {formatDate(detail.customer.created_at)}</p>
            </div>
            {detail.orders.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted">This customer has not placed any orders yet.</p>
            ) : (
              <div className="space-y-3">
                {detail.orders.map((order) => (
                  <div key={order.id} className="rounded-xl border border-line p-3.5 text-sm">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold">Order #{order.id}</span>
                      <StatusBadge status={order.status} />
                    </div>
                    <p className="text-xs text-muted">
                      {formatDate(order.created_at)} · {order.payment_method}
                    </p>
                    <ul className="mt-2 space-y-1 border-t border-line pt-2 text-xs text-muted">
                      {order.items.map((item, idx) => (
                        <li key={idx} className="flex justify-between">
                          <span>{item.name} × {item.quantity}</span>
                          <span>{formatMoney(item.unit_price * item.quantity)}</span>
                        </li>
                      ))}
                    </ul>
                    <p className="mt-2 text-right font-bold">{formatMoney(order.total)}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </Modal>
      )}
    </div>
  );
}
