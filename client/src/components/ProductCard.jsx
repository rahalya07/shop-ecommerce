import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { addToCart } from '../store/cartSlice.js';
import { formatMoney } from '../utils/format.js';
import { Icon } from './Icons.jsx';

export default function ProductCard({ product }) {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const user = useSelector((state) => state.auth.user);
  const [justAdded, setJustAdded] = useState(false);
  const [addError, setAddError] = useState('');
  const inCartQty = useSelector(
    (state) => state.cart.items.find((i) => i.product.id === product.id)?.quantity || 0
  );

  const soldOut = product.stock === 0;
  const lowStock = product.stock > 0 && product.stock <= 5;
  const atLimit = inCartQty >= product.stock;

  async function handleAdd() {
    if (soldOut || atLimit) return;
    if (!user) {
      navigate('/login');
      return;
    }
    setAddError('');
    try {
      await dispatch(addToCart({ product, quantity: 1 })).unwrap();
      setJustAdded(true);
      setTimeout(() => setJustAdded(false), 1200);
    } catch (err) {
      setAddError(err);
    }
  }

  return (
    <article className="card-hover group flex flex-col overflow-hidden">
      <Link to={`/product/${product.id}`} className="relative block flex-1">
        <div className="relative aspect-[4/3] overflow-hidden bg-[#f4f5f7]">
          <img
            src={product.image_url || '/uploads/ceramic-mug.jpg'}
            alt={product.name}
            loading="lazy"
            onError={(e) => {
              e.currentTarget.src = '/uploads/ceramic-mug.jpg';
            }}
            className={`h-full w-full object-contain p-2 transition-transform duration-500 group-hover:scale-105 ${
              soldOut ? 'opacity-40 grayscale' : ''
            }`}
          />
          <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
            {soldOut ? (
              <span className="badge bg-danger/90 text-white">Sold out</span>
            ) : lowStock ? (
              <span className="badge bg-accent text-slate-950">Only {product.stock} left</span>
            ) : product.sold_count > 0 ? "": null}
          </div>
          {inCartQty > 0 && (
            <span className="badge absolute right-3 top-3 bg-bg/85 text-ink backdrop-blur-sm">
              {inCartQty} in cart
            </span>
          )}
        </div>

        <div className="space-y-1.5 p-4 pb-2">
          <h2 className="line-clamp-1 text-base font-bold transition-colors group-hover:text-primary-hover">
            {product.name}
          </h2>
          <p className="line-clamp-2 min-h-10 text-sm text-muted">
            {product.description || 'Everyday essential crafted for quality and durability.'}
          </p>
          <div className="flex items-baseline justify-between pt-1">
            <p className="text-xl font-extrabold tabular-nums">{formatMoney(product.price)}</p>
            <span className={`text-xs font-semibold ${soldOut ? 'text-danger' : 'text-success'}`}>
              {soldOut ? 'Unavailable' : `${product.stock} in stock`}
            </span>
          </div>
        </div>
      </Link>

      <div className="p-4 pt-2">
        {addError && <p className="mb-2 text-xs text-danger">{addError}</p>}
        <button
          className={`w-full ${justAdded ? 'btn bg-success text-slate-950 hover:bg-success' : 'btn-accent'}`}
          disabled={soldOut || atLimit}
          onClick={handleAdd}
        >
          {soldOut ? (
            'Sold Out'
          ) : atLimit ? (
            'Max Stock in Cart'
          ) : justAdded ? (
            <>
              <Icon.Check className="h-4 w-4" /> Added to Cart
            </>
          ) : (
            <>
              <Icon.Cart className="h-4 w-4" /> Add to Cart
            </>
          )}
        </button>
      </div>
    </article>
  );
}
