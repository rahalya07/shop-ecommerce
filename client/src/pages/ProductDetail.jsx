import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { api } from '../api/client.js';
import { addToCart, setDrawerOpen } from '../store/cartSlice.js';
import { fetchProducts } from '../store/productsSlice.js';
import ProductCard from '../components/ProductCard.jsx';
import { formatMoney } from '../utils/format.js';
import { Icon } from '../components/Icons.jsx';

export default function ProductDetail() {
  const { id } = useParams();
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const allProducts = useSelector((state) => state.products.items);
  const user = useSelector((state) => state.auth.user);
  const [product, setProduct] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [cartError, setCartError] = useState('');
  const [quantity, setQuantity] = useState(1);

  useEffect(() => {
    setLoading(true);
    setError('');
    setQuantity(1);
    api(`/products/${id}`)
      .then((data) => setProduct(data))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));

    if (allProducts.length === 0) {
      dispatch(fetchProducts());
    }
  }, [id, allProducts.length, dispatch]);

  if (loading) {
    return (
      <main className="page">
        <div className="card grid animate-pulse gap-8 p-6 md:grid-cols-2 md:p-8">
          <div className="aspect-[4/3] rounded-xl bg-surface-2" />
          <div className="space-y-4">
            <div className="h-7 w-2/3 rounded bg-surface-2" />
            <div className="h-9 w-1/3 rounded bg-surface-2" />
            <div className="h-24 w-full rounded bg-surface-2" />
          </div>
        </div>
      </main>
    );
  }

  if (error || !product) {
    return (
      <main className="page py-16 text-center">
        <p className="text-lg font-bold">{error || 'Product not found'}</p>
        <Link to="/" className="btn mt-5">
          Back to catalog
        </Link>
      </main>
    );
  }

  const soldOut = product.stock === 0;
  const related = allProducts.filter((p) => p.id !== product.id).slice(0, 4);

  async function addProductToCart(destination) {
    if (!user) {
      navigate('/login');
      return;
    }
    setCartError('');
    try {
      await dispatch(addToCart({ product, quantity })).unwrap();
      if (destination === 'checkout') navigate('/checkout');
      else dispatch(setDrawerOpen(true));
    } catch (err) {
      setCartError(err);
    }
  }

  return (
    <main className="page space-y-12">
      <nav className="flex items-center gap-2 text-sm text-muted" aria-label="Breadcrumb">
        <Link to="/" className="hover:text-ink">
          Shop
        </Link>
        <span>/</span>
        <span className="truncate text-ink">{product.name}</span>
      </nav>

      <div className="card grid gap-8 p-5 md:grid-cols-2 md:p-8">
        <div className="overflow-hidden rounded-2xl border border-line bg-[#f4f5f7] p-4">
          <img
            src={product.image_url || '/uploads/ceramic-mug.jpg'}
            alt={product.name}
            onError={(e) => {
              e.currentTarget.src = '/uploads/ceramic-mug.jpg';
            }}
            className={`aspect-[4/3] h-full w-full object-contain ${soldOut ? 'opacity-45 grayscale' : ''}`}
          />
        </div>

        <div className="flex flex-col">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`badge ${
                soldOut
                  ? 'bg-danger/15 text-danger'
                  : product.stock <= 5
                  ? 'bg-accent/15 text-accent'
                  : 'bg-success/15 text-success'
              }`}
            >
              {soldOut
                ? 'Out of stock'
                : product.stock <= 5
                ? `Low stock · Only ${product.stock} left`
                : `In stock (${product.stock} available)`}
            </span>
            {product.sold_count > 0 && (
              <span className="badge bg-primary/15 text-primary-hover">
                {product.sold_count} sold
              </span>
            )}
          </div>

          <h1 className="mt-3 text-2xl font-extrabold tracking-tight sm:text-3xl">{product.name}</h1>
          <p className="mt-3 text-3xl font-extrabold text-ink tabular-nums">{formatMoney(product.price)}</p>
          <p className="mt-1 text-xs text-muted">Inclusive of taxes · Free doorstep delivery</p>

          <p className="mt-6 leading-relaxed text-muted">
            {product.description || 'Thoughtfully designed everyday item ready for immediate dispatch.'}
          </p>

          {!soldOut && (
            <div className="mt-6 flex items-center gap-4">
              <span className="text-xs font-semibold uppercase tracking-wider text-muted">Quantity</span>
              <div className="inline-flex items-center rounded-xl border border-line bg-bg">
                <button
                  type="button"
                  aria-label="Decrease quantity"
                  className="px-3 py-2 text-muted hover:text-ink disabled:opacity-40"
                  disabled={quantity <= 1}
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                >
                  <Icon.Minus className="h-4 w-4" />
                </button>
                <span className="min-w-10 text-center text-sm font-bold tabular-nums">{quantity}</span>
                <button
                  type="button"
                  aria-label="Increase quantity"
                  className="px-3 py-2 text-muted hover:text-ink disabled:opacity-40"
                  disabled={quantity >= product.stock}
                  onClick={() => setQuantity((q) => Math.min(product.stock, q + 1))}
                >
                  <Icon.Plus className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}

          <div className="mt-8 grid gap-3 sm:grid-cols-2">
            <button
              className="btn-accent py-3"
              disabled={soldOut}
              onClick={() => addProductToCart('drawer')}
            >
              <Icon.Cart className="h-4 w-4" /> Add to Cart
            </button>
            <button
              className="btn py-3"
              disabled={soldOut}
              onClick={() => addProductToCart('checkout')}
            >
              Buy Now <Icon.ArrowRight className="h-4 w-4" />
            </button>
          </div>
          {cartError && <p className="mt-3 text-sm text-danger">{cartError}</p>}

          <div className="mt-auto grid gap-3 border-t border-line pt-6 text-xs text-muted sm:grid-cols-3">
            <div className="flex items-center gap-2">
              <Icon.Truck className="h-4 w-4 text-primary-hover" /> Free shipping
            </div>
            <div className="flex items-center gap-2">
              <Icon.Shield className="h-4 w-4 text-success" /> Verified checkout
            </div>
            <div className="flex items-center gap-2">
              <Icon.CreditCard className="h-4 w-4 text-accent" /> Card & COD
            </div>
          </div>
        </div>
      </div>

      {related.length > 0 && (
        <section className="space-y-4">
          <h2 className="text-xl font-extrabold tracking-tight">You might also like</h2>
          <div className="grid grid-cols-1 gap-5 min-[480px]:grid-cols-2 md:grid-cols-4">
            {related.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      )}
    </main>
  );
}
