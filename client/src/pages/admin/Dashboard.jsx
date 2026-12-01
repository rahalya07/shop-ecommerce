import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../api/client.js';
import { Icon } from '../../components/Icons.jsx';
import { StatusBadge } from '../../components/OrderCard.jsx';
import Message from '../../components/Message.jsx';
import { formatDate, formatMoney } from '../../utils/format.js';

function StatCard({ label, value, sub, icon: StatIcon, tone = 'primary' }) {
  const tones = {
    primary: 'bg-primary/15 text-primary-hover',
    accent: 'bg-accent/15 text-accent',
    success: 'bg-success/15 text-success',
    danger: 'bg-danger/15 text-danger',
  };
  return (
    <div className="card flex items-center gap-4 p-5">
      <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${tones[tone]}`}>
        <StatIcon className="h-6 w-6" />
      </span>
      <div className="min-w-0">
        <p className="text-xs font-semibold uppercase tracking-wider text-muted">{label}</p>
        <p className="mt-0.5 truncate text-2xl font-extrabold tabular-nums">{value}</p>
        {sub && <p className="text-xs text-muted">{sub}</p>}
      </div>
    </div>
  );
}

function isoDateDaysAgo(days) {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return d.toISOString().slice(0, 10);
}

export default function Dashboard() {
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [stats, setStats] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    const qs = new URLSearchParams();
    if (from) qs.set('from', from);
    if (to) qs.set('to', to);
    const query = qs.toString();
    api(query ? `/admin/stats?${query}` : '/admin/stats')
      .then(setStats)
      .catch((err) => setError(err.message));
  }, [from, to]);

  const maxDayRev = stats?.salesByDay?.length
    ? Math.max(...stats.salesByDay.map((d) => d.revenue), 1)
    : 1;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight">Dashboard & Analytics</h1>
          <p className="text-sm text-muted">Store revenue, order pipeline and stock health.</p>
        </div>

        {/* Date Filter Controls */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => { setFrom(''); setTo(''); }}
            className={`rounded-xl border px-3 py-1.5 text-xs font-semibold ${!from && !to ? 'border-primary bg-primary/15 text-primary-hover' : 'border-line text-muted hover:text-ink'}`}
          >
            All Time
          </button>
          <button
            type="button"
            onClick={() => { setFrom(isoDateDaysAgo(7)); setTo(isoDateDaysAgo(0)); }}
            className="rounded-xl border border-line px-3 py-1.5 text-xs font-semibold text-muted hover:text-ink"
          >
            7 Days
          </button>
          <button
            type="button"
            onClick={() => { setFrom(isoDateDaysAgo(30)); setTo(isoDateDaysAgo(0)); }}
            className="rounded-xl border border-line px-3 py-1.5 text-xs font-semibold text-muted hover:text-ink"
          >
            30 Days
          </button>
          <input
            type="date"
            aria-label="From date"
            className="input w-auto py-1.5 text-xs"
            value={from}
            onChange={(e) => setFrom(e.target.value)}
          />
          <span className="text-xs text-muted">to</span>
          <input
            type="date"
            aria-label="To date"
            className="input w-auto py-1.5 text-xs"
            value={to}
            onChange={(e) => setTo(e.target.value)}
          />
        </div>
      </div>

      <Message>{error}</Message>
      {!stats && !error && <p className="text-muted">Loading analytics…</p>}

      {stats && (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard label="Revenue" value={formatMoney(stats.revenue)} sub={`${stats.orders} total orders`} icon={Icon.Rupee} tone="success" />
            <StatCard label="Pending Dispatch" value={stats.pendingOrders} sub={`${stats.shippedOrders} shipped · ${stats.deliveredOrders} delivered`} icon={Icon.List} tone="accent" />
            <StatCard label="Catalog Products" value={stats.products} sub={`${stats.outOfStockCount} sold out · ${stats.lowStockCount} low stock`} icon={Icon.Box} tone="primary" />
            <StatCard label="Customers" value={stats.customers} sub="Verified accounts" icon={Icon.Users} tone="primary" />
          </div>

          {/* Sales Analytics Chart + Best Selling */}
          <div className="grid gap-6 lg:grid-cols-3">
            <section className="card p-5 lg:col-span-2">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="font-bold">Daily Revenue Trend</h2>
                <span className="text-xs text-muted">{stats.salesByDay.length} active day(s)</span>
              </div>
              {stats.salesByDay.length === 0 ? (
                <div className="flex h-48 items-center justify-center rounded-xl border border-dashed border-line text-sm text-muted">
                  No sales data in this date range yet.
                </div>
              ) : (
                <div className="flex h-52 items-end gap-2 overflow-x-auto pb-2 pt-4">
                  {stats.salesByDay.map((d) => {
                    const heightPct = Math.max(8, Math.round((d.revenue / maxDayRev) * 100));
                    return (
                      <div key={d.day} className="group flex min-w-12 flex-1 flex-col items-center gap-2">
                        <span className="text-[11px] font-semibold text-muted opacity-0 transition-opacity group-hover:opacity-100 tabular-nums">
                          {formatMoney(d.revenue)}
                        </span>
                        <div className="flex h-36 w-full max-w-10 items-end justify-center rounded-lg bg-surface-2 p-1">
                          <div
                            className="w-full rounded-md bg-gradient-to-t from-primary to-indigo-400 transition-all"
                            style={{ height: `${heightPct}%` }}
                            title={`${d.day}: ${formatMoney(d.revenue)} (${d.orders} orders)`}
                          />
                        </div>
                        <span className="text-[10px] text-muted">{d.day.slice(5)}</span>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            <section className="card p-5">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="font-bold">Best-Selling Products</h2>
                <Link to="/admin/products" className="btn-link text-xs">
                  Catalog
                </Link>
              </div>
              {stats.bestSelling.length === 0 ? (
                <p className="text-sm text-muted">No product sales recorded yet.</p>
              ) : (
                <ul className="divide-y divide-line">
                  {stats.bestSelling.map((item) => (
                    <li key={item.id} className="flex items-center justify-between gap-3 py-3 text-sm">
                      <div className="min-w-0">
                        <p className="truncate font-semibold">{item.name}</p>
                        <p className="text-xs text-muted">{item.units_sold} units sold</p>
                      </div>
                      <span className="font-bold tabular-nums">{formatMoney(item.gross_revenue)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>

          <div className="grid gap-6 lg:grid-cols-3">
            <section className="card p-5 lg:col-span-2">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="font-bold">Recent Orders</h2>
                <Link to="/admin/orders" className="btn-link text-xs">
                  View all orders
                </Link>
              </div>
              {stats.recentOrders.length === 0 ? (
                <p className="text-sm text-muted">No orders in this period.</p>
              ) : (
                <ul className="divide-y divide-line">
                  {stats.recentOrders.map((order) => (
                    <li key={order.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
                      <span>
                        <span className="font-bold">#{order.id}</span> · {order.customer_name} ·{' '}
                        <span className="text-muted">{formatDate(order.created_at)}</span>
                      </span>
                      <span className="flex items-center gap-3">
                        <StatusBadge status={order.status} />
                        <span className="font-bold tabular-nums">{formatMoney(order.total)}</span>
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="card p-5">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="font-bold">Low Stock Alerts</h2>
                <Link to="/admin/inventory" className="btn-link text-xs">
                  Manage stock
                </Link>
              </div>
              {stats.lowStock.length === 0 ? (
                <p className="text-sm text-muted">All products are well stocked.</p>
              ) : (
                <ul className="divide-y divide-line">
                  {stats.lowStock.map((product) => (
                    <li key={product.id} className="flex items-center justify-between py-3 text-sm">
                      <span className="truncate pr-2">{product.name}</span>
                      <span
                        className={`shrink-0 font-bold tabular-nums ${
                          product.stock === 0 ? 'text-danger' : 'text-accent'
                        }`}
                      >
                        {product.stock === 0 ? 'Sold out' : `${product.stock} left`}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </>
      )}
    </div>
  );
}
