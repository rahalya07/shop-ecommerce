import { useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import {
  clearCart,
  clearCartIssues,
  removeFromCart,
  selectCartCount,
  selectCartTotal,
  setQuantity,
} from '../store/cartSlice.js';
import { formatMoney } from '../utils/format.js';
import PriceDetails from '../components/PriceDetails.jsx';
import Message from '../components/Message.jsx';
import { Icon } from '../components/Icons.jsx';

export default function Cart() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { items, syncing, issues } = useSelector((state) => state.cart);
  const total = useSelector(selectCartTotal);
  const count = useSelector(selectCartCount);

  useEffect(() => {
    return () => {
      dispatch(clearCartIssues());
    };
  }, [dispatch]);

  if (syncing && items.length === 0) {
    return <main className="page py-20 text-center text-muted">Loading your saved cart…</main>;
  }

  if (items.length === 0) {
    return (
      <main className="page py-20 text-center">
        <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-surface-2 text-muted">
          <Icon.Bag className="h-8 w-8" />
        </div>
        <h1 className="text-2xl font-extrabold">Your shopping cart is empty</h1>
        <p className="mt-2 text-muted">Looks like you haven&apos;t added anything yet.</p>
        {issues.length > 0 && <div className="mx-auto mt-4 max-w-md"><Message>{issues.join(' ')}</Message></div>}
        <Link to="/" className="btn-accent mt-6">
          Browse products
        </Link>
      </main>
    );
  }

  return (
    <main className="page">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">Shopping Cart</h1>
          <p className="text-sm text-muted">
            {count} item{count === 1 ? '' : 's'} {syncing ? '· verifying live stock…' : '· prices & stock verified'}
          </p>
        </div>
        <button type="button" onClick={() => dispatch(clearCart())} className="btn-danger-link">
          Clear cart
        </button>
      </div>

      {issues.length > 0 && <Message>{issues.join(' ')}</Message>}

      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        <div className="space-y-3">
          {items.map(({ product, quantity }) => (
            <article key={product.id} className="card flex flex-wrap items-center gap-4 p-4 sm:p-5">
              <Link to={`/product/${product.id}`} className="shrink-0">
                <img
                  src={product.image_url || 'https://picsum.photos/seed/placeholder/200/200'}
                  alt={product.name}
                  className="h-24 w-24 rounded-xl bg-surface-2 object-cover"
                />
              </Link>

              <div className="min-w-44 flex-1">
                <Link to={`/product/${product.id}`} className="text-base font-bold hover:text-primary-hover">
                  {product.name}
                </Link>
                <p className="mt-0.5 text-sm text-muted">{formatMoney(product.price)} each</p>
                <p className="mt-1 text-xs text-success">{product.stock} in stock</p>
                <button
                  className="btn-danger-link mt-2 inline-flex items-center gap-1 text-xs"
                  onClick={() => dispatch(removeFromCart(product.id))}
                >
                  <Icon.Trash className="h-3.5 w-3.5" /> Remove
                </button>
              </div>

              <div className="flex items-center gap-4">
                <div className="inline-flex items-center rounded-xl border border-line bg-bg">
                  <button
                    type="button"
                    aria-label={`Decrease quantity of ${product.name}`}
                    className="px-2.5 py-2 text-muted hover:text-ink disabled:opacity-40"
                    disabled={quantity <= 1}
                    onClick={() => dispatch(setQuantity({ productId: product.id, quantity: quantity - 1 }))}
                  >
                    <Icon.Minus className="h-3.5 w-3.5" />
                  </button>
                  <input
                    type="number"
                    min="1"
                    max={product.stock}
                    value={quantity}
                    aria-label={`Quantity of ${product.name}`}
                    onChange={(e) =>
                      dispatch(setQuantity({ productId: product.id, quantity: Number(e.target.value) }))
                    }
                    className="w-12 bg-transparent text-center text-sm font-bold tabular-nums focus:outline-none"
                  />
                  <button
                    type="button"
                    aria-label={`Increase quantity of ${product.name}`}
                    className="px-2.5 py-2 text-muted hover:text-ink disabled:opacity-40"
                    disabled={quantity >= product.stock}
                    onClick={() => dispatch(setQuantity({ productId: product.id, quantity: quantity + 1 }))}
                  >
                    <Icon.Plus className="h-3.5 w-3.5" />
                  </button>
                </div>

                <p className="w-24 text-right text-lg font-extrabold tabular-nums">
                  {formatMoney(product.price * quantity)}
                </p>
              </div>
            </article>
          ))}
        </div>

        <PriceDetails itemCount={count} total={total}>
          <button
            className="btn-accent w-full py-3"
            disabled={syncing}
            onClick={() => navigate('/checkout')}
          >
            Proceed to Checkout <Icon.ArrowRight className="h-4 w-4" />
          </button>
          <Link to="/" className="btn-ghost mt-2 w-full">
            Continue shopping
          </Link>
        </PriceDetails>
      </div>
    </main>
  );
}
