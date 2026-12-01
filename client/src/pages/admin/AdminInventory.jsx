import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { api } from '../../api/client.js';
import { fetchProducts } from '../../store/productsSlice.js';
import Message from '../../components/Message.jsx';
import { Icon } from '../../components/Icons.jsx';

export default function AdminInventory() {
  const dispatch = useDispatch();
  const products = useSelector((state) => state.products.items);
  const [filter, setFilter] = useState('all'); // 'all' | 'low' | 'out'
  const [search, setSearch] = useState('');
  const [drafts, setDrafts] = useState({});
  const [busyId, setBusyId] = useState(null);
  const [msg, setMsg] = useState({ type: 'success', text: '' });

  useEffect(() => {
    dispatch(fetchProducts());
  }, [dispatch]);

  const filtered = products.filter((p) => {
    if (search.trim() && !p.name.toLowerCase().includes(search.trim().toLowerCase())) return false;
    if (filter === 'low') return p.stock > 0 && p.stock <= 10;
    if (filter === 'out') return p.stock === 0;
    return true;
  });

  async function applyStock(product, body) {
    setBusyId(product.id);
    setMsg({ type: 'success', text: '' });
    try {
      const updated = await api(`/products/${product.id}/stock`, { method: 'PATCH', body });
      setDrafts((prev) => ({ ...prev, [product.id]: String(updated.stock) }));
      setMsg({ type: 'success', text: `Updated "${updated.name}" stock to ${updated.stock}.` });
      dispatch(fetchProducts());
    } catch (err) {
      setMsg({ type: 'error', text: err.message });
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight">Inventory Management</h1>
        <p className="text-sm text-muted">Monitor stock levels, identify low-stock SKUs, and adjust stock atomically.</p>
      </div>

      <Message type={msg.type}>{msg.text}</Message>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative w-full max-w-xs">
          <Icon.Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <input
            className="input pl-10"
            placeholder="Search inventory..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <div className="flex gap-2">
          {[
            { key: 'all', label: `All (${products.length})` },
            { key: 'low', label: `Low Stock (${products.filter((p) => p.stock > 0 && p.stock <= 10).length})` },
            { key: 'out', label: `Out of Stock (${products.filter((p) => p.stock === 0).length})` },
          ].map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setFilter(tab.key)}
              className={`rounded-xl border px-3.5 py-2 text-xs font-semibold ${
                filter === tab.key
                  ? 'border-primary bg-primary/15 text-primary-hover'
                  : 'border-line text-muted hover:text-ink'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      <div className="card overflow-x-auto">
        <table className="w-full min-w-[680px] text-left text-sm">
          <thead className="border-b border-line bg-surface-2/50 text-xs uppercase tracking-wider text-muted">
            <tr>
              <th className="p-3.5 font-semibold">Product</th>
              <th className="p-3.5 font-semibold">Current Stock</th>
              <th className="p-3.5 font-semibold">Quick Adjust</th>
              <th className="p-3.5 font-semibold">Set Exact Stock</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((product) => {
              const draft = drafts[product.id] ?? String(product.stock);
              return (
                <tr key={product.id} className="border-b border-line last:border-0 hover:bg-surface-2/50">
                  <td className="p-3.5">
                    <div className="flex items-center gap-3">
                      <img
                        src={product.image_url || 'https://picsum.photos/seed/placeholder/100/100'}
                        alt=""
                        className="h-10 w-10 rounded-lg bg-surface-2 object-cover"
                      />
                      <span className="font-semibold">{product.name}</span>
                    </div>
                  </td>
                  <td className="p-3.5">
                    <span
                      className={`badge ${
                        product.stock === 0
                          ? 'bg-danger/15 text-danger'
                          : product.stock <= 10
                          ? 'bg-accent/15 text-accent'
                          : 'bg-success/15 text-success'
                      }`}
                    >
                      {product.stock === 0 ? 'Out of stock' : `${product.stock} in stock`}
                    </span>
                  </td>
                  <td className="p-3.5">
                    <div className="flex items-center gap-1.5">
                      {[-5, -1, 1, 5, 10].map((delta) => (
                        <button
                          key={delta}
                          type="button"
                          disabled={busyId === product.id || product.stock + delta < 0}
                          onClick={() => applyStock(product, { delta })}
                          className="rounded-lg border border-line bg-bg px-2.5 py-1 text-xs font-semibold hover:border-primary disabled:opacity-40"
                        >
                          {delta > 0 ? `+${delta}` : delta}
                        </button>
                      ))}
                    </div>
                  </td>
                  <td className="p-3.5">
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        applyStock(product, { stock: Number(draft) });
                      }}
                      className="flex items-center gap-2"
                    >
                      <input
                        type="number"
                        min="0"
                        className="input w-24 py-1.5 tabular-nums"
                        value={draft}
                        onChange={(e) => setDrafts((prev) => ({ ...prev, [product.id]: e.target.value }))}
                      />
                      <button className="btn-secondary py-1.5 text-xs" disabled={busyId === product.id}>
                        Update
                      </button>
                    </form>
                  </td>
                </tr>
              );
            })}
            {filtered.length === 0 && (
              <tr>
                <td colSpan="4" className="p-8 text-center text-muted">
                  No matching products in this inventory view.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
