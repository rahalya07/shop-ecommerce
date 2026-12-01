import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { api } from '../api/client.js';
import OrderCard from '../components/OrderCard.jsx';
import Message from '../components/Message.jsx';
import { formatMoney } from '../utils/format.js';
import { Icon } from '../components/Icons.jsx';

export default function Orders() {
  const location = useLocation();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    api('/orders/mine')
      .then(setOrders)
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  const paidOrderId = location.state?.paidOrderId;

  return (
    <main className="page max-w-4xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">My Orders</h1>
          <p className="text-sm text-muted">Track fulfillment status and view past purchases.</p>
        </div>
        <Link to="/" className="btn-secondary">
          Continue shopping
        </Link>
      </div>

      {paidOrderId && (
        <div className="rounded-2xl border border-success/40 bg-success/10 p-5 text-sm">
          <div className="flex items-start gap-3">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-success text-slate-950">
              <Icon.Check className="h-5 w-5" />
            </span>
            <div>
              <p className="font-extrabold text-success">Order #{paidOrderId} confirmed!</p>
              <p className="mt-1 text-ink/90">
                Total: <span className="font-bold">{formatMoney(location.state?.total)}</span> ·{' '}
                {location.state?.paymentMethod === 'cod' ? 'Cash on Delivery' : 'Card Payment'}. A confirmation email has been sent to your registered inbox.
              </p>
            </div>
          </div>
        </div>
      )}

      <Message>{error}</Message>

      {loading && <p className="text-muted">Loading your orders…</p>}

      {!loading && orders.length === 0 && !error && (
        <div className="card py-16 text-center">
          <p className="text-lg font-bold">No orders yet</p>
          <p className="mt-1 text-sm text-muted">Once you place an order, you can track its progress here.</p>
          <Link to="/" className="btn-accent mt-5">
            Start shopping
          </Link>
        </div>
      )}

      <div className="space-y-4">
        {orders.map((order) => (
          <OrderCard key={order.id} order={order} />
        ))}
      </div>
    </main>
  );
}
