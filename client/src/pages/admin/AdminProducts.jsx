import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { api } from '../../api/client.js';
import { fetchProducts } from '../../store/productsSlice.js';
import { formatMoney } from '../../utils/format.js';
import { Icon } from '../../components/Icons.jsx';
import Modal from '../../components/Modal.jsx';
import Message from '../../components/Message.jsx';
import ProductForm from './ProductForm.jsx';

export default function AdminProducts() {
  const dispatch = useDispatch();
  const products = useSelector((state) => state.products.items);
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    dispatch(fetchProducts());
  }, [dispatch]);

  const visible = products.filter((p) =>
    `${p.name} ${p.description}`.toLowerCase().includes(search.trim().toLowerCase())
  );

  function handleSaved() {
    setEditing(null);
    dispatch(fetchProducts());
  }

  async function handleDelete(product) {
    if (!window.confirm(`Delete "${product.name}"?`)) return;
    setError('');
    try {
      await api(`/products/${product.id}`, { method: 'DELETE' });
      dispatch(fetchProducts());
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight">Products</h1>
          <p className="text-sm text-muted">Create, edit, upload images, and manage catalog pricing.</p>
        </div>
        <button className="btn" onClick={() => setEditing({})}>
          <Icon.Plus className="h-4 w-4" /> Add product
        </button>
      </div>

      <Message>{error}</Message>

      <div className="relative max-w-sm">
        <Icon.Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
        <input
          className="input pl-10"
          placeholder="Search products..."
          aria-label="Search products"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      <div className="card overflow-x-auto">
        <table className="w-full min-w-[600px] text-left text-sm">
          <thead className="border-b border-line bg-surface-2/50 text-xs uppercase tracking-wider text-muted">
            <tr>
              <th className="p-3.5 font-semibold">Product</th>
              <th className="p-3.5 font-semibold">Price</th>
              <th className="p-3.5 font-semibold">Stock</th>
              <th className="p-3.5 font-semibold">Sold</th>
              <th className="p-3.5 text-right font-semibold">Actions</th>
            </tr>
          </thead>
          <tbody>
            {visible.map((product) => (
              <tr key={product.id} className="border-b border-line last:border-0 hover:bg-surface-2/50">
                <td className="p-3.5">
                  <div className="flex items-center gap-3">
                    <img
                      src={product.image_url || 'https://picsum.photos/seed/placeholder/100/100'}
                      alt=""
                      className="h-11 w-11 rounded-lg bg-surface-2 object-cover"
                    />
                    <div className="min-w-0">
                      <p className="font-semibold">{product.name}</p>
                      <p className="max-w-xs truncate text-xs text-muted">{product.description}</p>
                    </div>
                  </div>
                </td>
                <td className="p-3.5 font-semibold tabular-nums">{formatMoney(product.price)}</td>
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
                    {product.stock === 0 ? 'Sold out' : `${product.stock} units`}
                  </span>
                </td>
                <td className="p-3.5 text-muted tabular-nums">{product.sold_count ?? 0}</td>
                <td className="p-3.5 text-right">
                  <button className="btn-link mr-4" onClick={() => setEditing(product)}>
                    Edit
                  </button>
                  <button className="btn-danger-link" onClick={() => handleDelete(product)}>
                    Delete
                  </button>
                </td>
              </tr>
            ))}
            {visible.length === 0 && (
              <tr>
                <td colSpan="5" className="p-8 text-center text-muted">
                  No products found.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {editing && (
        <Modal title={editing.id ? 'Edit product' : 'Add product'} onClose={() => setEditing(null)}>
          <ProductForm
            product={editing.id ? editing : null}
            onSaved={handleSaved}
            onCancel={() => setEditing(null)}
          />
        </Modal>
      )}
    </div>
  );
}
