import { useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import {
  removeFromCart,
  selectCartCount,
  selectCartTotal,
  setDrawerOpen,
  setQuantity,
} from '../store/cartSlice.js';
import { formatMoney } from '../utils/format.js';
import { Icon } from './Icons.jsx';
import Message from './Message.jsx';

export default function CartDrawer() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const open = useSelector((state) => state.cart.drawerOpen);
  const items = useSelector((state) => state.cart.items);
  const issues = useSelector((state) => state.cart.issues);
  const total = useSelector(selectCartTotal);
  const count = useSelector(selectCartCount);

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => e.key === 'Escape' && dispatch(setDrawerOpen(false));
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, dispatch]);

  if (!open) return null;

  const close = () => dispatch(setDrawerOpen(false));

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/70 backdrop-blur-xs" onMouseDown={close}>
      <aside
        role="dialog"
        aria-modal="true"
        aria-label="Shopping cart"
        className="flex h-full w-full max-w-md flex-col border-l border-line bg-surface shadow-2xl"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-line px-5 py-4">
          <div className="flex items-center gap-2.5">
            <Icon.Bag className="h-5 w-5 text-primary" />
            <h2 className="text-lg font-bold">Your Cart ({count})</h2>
          </div>
          <button
            onClick={close}
            aria-label="Close cart"
            className="rounded-lg p-1.5 text-muted transition-colors hover:bg-surface-2 hover:text-ink"
          >
            <Icon.Close />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5">
          {issues.length > 0 && <Message>{issues.join(' ')}</Message>}
          {items.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center text-center">
              <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-surface-2 text-muted">
                <Icon.Bag className="h-7 w-7" />
              </div>
              <p className="font-bold">Your cart is empty</p>
              <p className="mt-1 text-sm text-muted">Browse our catalog to add essentials you love.</p>
              <Link to="/" onClick={close} className="btn mt-5">
                Start shopping
              </Link>
            </div>
          ) : (
            <ul className="space-y-3">
              {items.map(({ product, quantity }) => (
                <li key={product.id} className="flex gap-3.5 rounded-xl border border-line bg-bg/60 p-3">
                  <Link to={`/product/${product.id}`} onClick={close} className="shrink-0">
                    <img
                      src={product.image_url || 'https://picsum.photos/seed/placeholder/200/200'}
                      alt={product.name}
                      className="h-20 w-20 rounded-lg bg-surface-2 object-cover"
                    />
                  </Link>
                  <div className="flex min-w-0 flex-1 flex-col justify-between">
                    <div className="flex items-start justify-between gap-2">
                      <Link
                        to={`/product/${product.id}`}
                        onClick={close}
                        className="truncate font-semibold hover:text-primary-hover"
                      >
                        {product.name}
                      </Link>
                      <button
                        onClick={() => dispatch(removeFromCart(product.id))}
                        aria-label={`Remove ${product.name}`}
                        className="text-muted transition-colors hover:text-danger"
                      >
                        <Icon.Trash className="h-4 w-4" />
                      </button>
                    </div>
                    <p className="text-xs text-muted">{formatMoney(product.price)} each</p>
                    <div className="mt-2 flex items-center justify-between">
                      <div className="inline-flex items-center rounded-lg border border-line bg-surface">
                        <button
                          type="button"
                          aria-label="Decrease quantity"
                          className="px-2 py-1 text-muted hover:text-ink disabled:opacity-40"
                          disabled={quantity <= 1}
                          onClick={() => dispatch(setQuantity({ productId: product.id, quantity: quantity - 1 }))}
                        >
                          <Icon.Minus className="h-3.5 w-3.5" />
                        </button>
                        <span className="min-w-7 text-center text-xs font-semibold tabular-nums">{quantity}</span>
                        <button
                          type="button"
                          aria-label="Increase quantity"
                          className="px-2 py-1 text-muted hover:text-ink disabled:opacity-40"
                          disabled={quantity >= product.stock}
                          onClick={() => dispatch(setQuantity({ productId: product.id, quantity: quantity + 1 }))}
                        >
                          <Icon.Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <p className="text-sm font-bold tabular-nums">{formatMoney(product.price * quantity)}</p>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {items.length > 0 && (
          <div className="border-t border-line bg-surface-2/60 p-5">
            <div className="mb-3 flex items-center justify-between text-sm">
              <span className="text-muted">Delivery</span>
              <span className="font-semibold text-success">Free</span>
            </div>
            <div className="mb-4 flex items-center justify-between">
              <span className="font-semibold">Subtotal</span>
              <span className="text-xl font-extrabold tabular-nums">{formatMoney(total)}</span>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <Link to="/cart" onClick={close} className="btn-secondary">
                View Cart
              </Link>
              <button
                className="btn-accent"
                onClick={() => {
                  close();
                  navigate('/checkout');
                }}
              >
                Checkout <Icon.ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}
      </aside>
    </div>
  );
}
