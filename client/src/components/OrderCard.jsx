import { Link } from 'react-router-dom';
import { formatDateTime, formatMoney } from '../utils/format.js';
import { Icon } from './Icons.jsx';

const STATUS_STYLES = {
  paid: 'bg-accent/15 text-accent',
  shipped: 'bg-primary/15 text-primary-hover',
  delivered: 'bg-success/15 text-success',
};

const STEPS = ['paid', 'shipped', 'delivered'];
const STEP_LABELS = {
  paid: 'Confirmed',
  shipped: 'Shipped',
  delivered: 'Delivered',
};

export function StatusBadge({ status }) {
  return (
    <span className={`badge capitalize ${STATUS_STYLES[status] || 'bg-surface-2 text-muted'}`}>
      {status === 'paid' ? 'Confirmed' : status}
    </span>
  );
}

export default function OrderCard({ order }) {
  const activeIdx = Math.max(0, STEPS.indexOf(order.status));

  return (
    <article className="card overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line bg-surface-2/40 px-5 py-4">
        <div>
          <div className="flex items-center gap-2.5">
            <p className="text-base font-extrabold">Order #{order.id}</p>
            <StatusBadge status={order.status} />
          </div>
          <p className="mt-0.5 text-xs text-muted">Placed {formatDateTime(order.created_at)}</p>
        </div>
        <div className="text-right">
          <p className="text-xs text-muted">{order.payment_method || 'Paid'}</p>
          <p className="text-lg font-extrabold tabular-nums">{formatMoney(order.total)}</p>
        </div>
      </div>

      {/* Order Tracking Progress */}
      <div className="border-b border-line px-5 py-4">
        <div className="grid grid-cols-3 gap-2">
          {STEPS.map((step, idx) => {
            const done = idx <= activeIdx;
            return (
              <div key={step} className="space-y-1.5">
                <div className={`h-1.5 rounded-full ${done ? 'bg-primary' : 'bg-line'}`} />
                <div className="flex items-center gap-1.5 text-xs">
                  <span
                    className={`flex h-4 w-4 items-center justify-center rounded-full ${
                      done ? 'bg-primary text-white' : 'bg-surface-2 text-muted'
                    }`}
                  >
                    <Icon.Check className="h-2.5 w-2.5" />
                  </span>
                  <span className={done ? 'font-semibold text-ink' : 'text-muted'}>{STEP_LABELS[step]}</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Line items */}
      <ul className="divide-y divide-line px-5">
        {order.items.map((item, index) => (
          <li key={index} className="flex items-center justify-between gap-4 py-3 text-sm">
            <div className="flex items-center gap-3">
              <img
                src={item.image_url || 'https://picsum.photos/seed/placeholder/100/100'}
                alt=""
                className="h-11 w-11 rounded-lg bg-surface-2 object-cover"
              />
              <div>
                <Link to={`/product/${item.product_id}`} className="font-semibold hover:text-primary-hover">
                  {item.name}
                </Link>
                <p className="text-xs text-muted">
                  Qty {item.quantity} × {formatMoney(item.unit_price)}
                </p>
              </div>
            </div>
            <span className="font-bold tabular-nums">{formatMoney(item.unit_price * item.quantity)}</span>
          </li>
        ))}
      </ul>
    </article>
  );
}
