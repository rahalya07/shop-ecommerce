import { useEffect, useState } from 'react';
import { api } from '../../api/client.js';
import Message from '../../components/Message.jsx';
import { Icon } from '../../components/Icons.jsx';

// Add / edit product modal form supporting Cloudinary image upload and image URL.
export default function ProductForm({ product, onSaved, onCancel }) {
  const [form, setForm] = useState({
    name: product?.name || '',
    description: product?.description || '',
    price: product ? String(product.price) : '',
    stock: product ? String(product.stock) : '',
    image_url: product?.image_url || '',
    category_id: product?.category_id ? String(product.category_id) : '',
  });
  const [categories, setCategories] = useState([]);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  useEffect(() => {
    api('/products/categories')
      .then(setCategories)
      .catch((err) => setError(err.message));
  }, []);

  async function handleFileUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('image', file);
      const res = await api('/products/upload', { method: 'POST', body: fd });
      setForm((prev) => ({ ...prev, image_url: res.url }));
    } catch (err) {
      setError(err.message);
    } finally {
      setUploading(false);
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      if (product) await api(`/products/${product.id}`, { method: 'PUT', body: form });
      else await api('/products', { method: 'POST', body: form });
      onSaved();
    } catch (err) {
      setError(err.message);
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <Message>{error}</Message>
      <div>
        <label className="label" htmlFor="p-name">Product Name</label>
        <input id="p-name" name="name" className="input" value={form.name} onChange={handleChange} required />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="p-price">Price (INR)</label>
          <input id="p-price" name="price" type="number" step="0.01" min="0" className="input" value={form.price} onChange={handleChange} required />
        </div>
        <div>
          <label className="label" htmlFor="p-stock">Stock Quantity</label>
          <input id="p-stock" name="stock" type="number" min="0" className="input" value={form.stock} onChange={handleChange} required />
        </div>
      </div>

      <div>
        <label className="label" htmlFor="p-category">Category</label>
        <select
          id="p-category"
          name="category_id"
          className="input"
          value={form.category_id}
          onChange={handleChange}
        >
          <option value="">Uncategorized</option>
          {categories.map((category) => (
            <option key={category.id} value={category.id}>{category.name}</option>
          ))}
        </select>
      </div>

      <div className="space-y-2">
        <label className="label" htmlFor="p-image">Product Image</label>
        <div className="flex flex-wrap items-center gap-3">
          <label className="btn-secondary cursor-pointer">
            <Icon.Upload className="h-4 w-4" />
            {uploading ? 'Uploading…' : 'Upload file'}
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              className="hidden"
              onChange={handleFileUpload}
              disabled={uploading}
            />
          </label>
          <span className="text-xs text-muted">JPEG, PNG, WebP, GIF (max 5 MB) or paste URL below</span>
        </div>
        <input
          id="p-image"
          name="image_url"
          className="input"
          placeholder="https://... or /uploads/..."
          value={form.image_url}
          onChange={handleChange}
        />
        {form.image_url && (
          <img
            src={form.image_url}
            alt="Preview"
            className="mt-2 h-28 w-40 rounded-xl border border-line bg-surface-2 object-cover"
          />
        )}
      </div>

      <div>
        <label className="label" htmlFor="p-desc">Description</label>
        <textarea id="p-desc" name="description" rows={3} className="input" value={form.description} onChange={handleChange} />
      </div>

      <div className="flex justify-end gap-2 pt-2">
        <button type="button" className="btn-secondary" onClick={onCancel}>
          Cancel
        </button>
        <button className="btn" disabled={saving || uploading}>
          {saving ? 'Saving…' : product ? 'Save changes' : 'Add product'}
        </button>
      </div>
    </form>
  );
}
