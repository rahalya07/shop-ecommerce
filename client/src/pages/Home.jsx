import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { fetchProducts } from '../store/productsSlice.js';
import ProductCard from '../components/ProductCard.jsx';
import Message from '../components/Message.jsx';
import { Icon } from '../components/Icons.jsx';
import { formatMoney } from '../utils/format.js';
import { api } from '../api/client.js';

const CATEGORY_IMAGES = {
  all: '/uploads/canvas-tote.jpg',
  electronics: '/uploads/wireless-headphones.jpg',
  workspace: '/uploads/mechanical-keyboard.jpg',
  bags: '/uploads/laptop-backpack.jpg',
  lifestyle: '/uploads/steel-bottle.jpg',
};

const SORTS = [
  { key: 'newest', label: 'Latest Arrivals' },
  { key: 'price_asc', label: 'Price: Low to High' },
  { key: 'price_desc', label: 'Price: High to Low' },
  { key: 'name_asc', label: 'Name: A to Z' },
];

const PRICE_RANGES = [
  { key: 'all', label: 'All Prices', min: '', max: '' },
  { key: 'under500', label: 'Under ₹500', min: '0', max: '500' },
  { key: '500to1500', label: '₹500 – ₹1,500', min: '500', max: '1500' },
  { key: 'above1500', label: '₹1,500+', min: '1500', max: '' },
];

export default function Home() {
  const dispatch = useDispatch();
  const [params, setParams] = useSearchParams();

  const query = (params.get('q') || '').trim();
  const category = params.get('category') || '';
  const sort = params.get('sort') || 'newest';
  const inStockOnly = params.get('inStock') === 'true';
  const page = Math.max(1, parseInt(params.get('page') || '1', 10) || 1);
  const minPrice = params.get('minPrice') || '';
  const maxPrice = params.get('maxPrice') || '';

  const [priceKey, setPriceKey] = useState(() => {
    const found = PRICE_RANGES.find((r) => r.min === minPrice && r.max === maxPrice);
    return found ? found.key : 'all';
  });
  const [categoryList, setCategoryList] = useState([]);
  const [categoryError, setCategoryError] = useState('');

  const { items, pagination, loading, error } = useSelector((state) => state.products);
  const categories = [
    { slug: '', name: 'All Products', image_url: CATEGORY_IMAGES.all },
    ...categoryList,
  ];

  useEffect(() => {
    api('/products/categories')
      .then(setCategoryList)
      .catch((err) => setCategoryError(err.message));
  }, []);

  useEffect(() => {
    dispatch(
      fetchProducts({
        q: query,
        category,
        sort,
        inStock: inStockOnly ? 'true' : '',
        minPrice,
        maxPrice,
        page,
        limit: 12,
      })
    );
  }, [dispatch, query, category, sort, inStockOnly, minPrice, maxPrice, page]);

  function updateParam(updates) {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries(updates)) {
      if (v === '' || v === null || v === undefined || v === false) next.delete(k);
      else next.set(k, String(v));
    }
    if (!('page' in updates)) next.set('page', '1');
    setParams(next);
  }

  function handlePriceSelect(range) {
    setPriceKey(range.key);
    updateParam({ minPrice: range.min, maxPrice: range.max });
  }

  function resetFilters() {
    setPriceKey('all');
    setParams({});
  }

  const spotlight = !query && !category && page === 1 && items.length > 0 ? items[5] || items[0] : null;
  const hasFilters = Boolean(query || category || minPrice || maxPrice || inStockOnly || sort !== 'newest');

  return (
    <main className="page space-y-8">
      {!query && !category && page === 1 && (
        <section className="relative isolate overflow-hidden rounded-3xl border border-[#e9e3da] bg-[#f5f1eb] text-slate-900 shadow-sm">
          <div className="absolute -right-20 -top-24 h-72 w-72 rounded-full bg-amber-200/50 blur-3xl" />
          <div className="relative grid min-h-[390px] items-center gap-5 px-6 py-8 sm:px-10 md:grid-cols-2 lg:px-14">
            <div className="relative z-10 space-y-5">
              <p className="text-xs font-bold uppercase tracking-[0.22em] text-slate-500">Welcome to Shop</p>
              <h1 className="max-w-xl text-4xl font-black uppercase leading-[0.98] tracking-tight sm:text-5xl xl:text-6xl">
                Everything.
                <br />
                For everyone.
              </h1>
              <p className="font-serif text-xl italic text-amber-900/70 sm:text-2xl">
                Thoughtfully picked. Made for everyday.
              </p>
              <p className="max-w-md text-sm leading-6 text-slate-600 sm:text-base">
                Discover useful finds for your home, work, and everyday adventures.
              </p>
              <div className="flex flex-wrap gap-3 pt-1">
                <a href="#catalog" className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-5 py-3 text-sm font-bold text-white transition hover:bg-slate-700">
                  Shop now <Icon.ArrowRight className="h-4 w-4" />
                </a>
                <a href="#categories" className="inline-flex items-center gap-2 rounded-lg border border-slate-400 px-5 py-3 text-sm font-bold text-slate-800 transition hover:bg-white/70">
                  Explore categories
                </a>
              </div>
              <div className="flex flex-wrap gap-x-6 gap-y-3 border-t border-slate-300/80 pt-5 text-xs font-semibold text-slate-600">
                <span className="inline-flex items-center gap-2"><Icon.Truck className="h-4 w-4" /> Free delivery</span>
                <span className="inline-flex items-center gap-2"><Icon.Shield className="h-4 w-4" /> Secure checkout</span>
                <span className="inline-flex items-center gap-2"><Icon.CreditCard className="h-4 w-4" /> Card or cash</span>
              </div>
            </div>

            {spotlight && (
              <Link
                to={`/product/${spotlight.id}`}
                className="group relative mx-auto flex min-h-64 w-full max-w-2xl items-center justify-center sm:min-h-80"
                aria-label={`View ${spotlight.name}`}
              >
                <div className="absolute inset-8 rounded-full bg-white/70 blur-2xl" />
                <span className="absolute right-2 top-3 z-10 flex h-20 w-20 rotate-6 flex-col items-center justify-center rounded-full bg-slate-900 text-center text-[10px] font-bold uppercase leading-tight text-white shadow-lg sm:right-8 sm:top-5 sm:h-24 sm:w-24">
                  Featured
                  <span className="mt-1 text-xs tracking-wide">pick</span>
                </span>
                <img
                  src={spotlight.image_url}
                  alt={spotlight.name}
                  className="relative z-0 max-h-[280px] w-full object-contain drop-shadow-xl transition-transform duration-500 group-hover:scale-105 sm:max-h-[330px]"
                />
                <span className="absolute bottom-3 left-1/2 z-10 w-max max-w-[85%] -translate-x-1/2 rounded-xl border border-white/70 bg-white/90 px-4 py-2 text-center shadow-lg backdrop-blur">
                  <span className="block truncate text-sm font-bold text-slate-900">{spotlight.name}</span>
                  <span className="text-sm font-extrabold text-slate-700">{formatMoney(spotlight.price)}</span>
                </span>
              </Link>
            )}
          </div>
        </section>
      )}

      <section id="categories" aria-label="Shop by category" className="space-y-4">
        <h2 className="text-center text-sm font-extrabold uppercase tracking-[0.18em] text-muted">Browse by category</h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-5">
          {categories.map((cat) => {
            const active = category === cat.slug;
            return (
              <button
                key={cat.slug || 'all'}
                type="button"
                onClick={() => updateParam({ category: cat.slug })}
                className={`group flex min-h-36 flex-col items-center justify-center gap-3 rounded-2xl border p-4 text-center transition-all ${
                  active
                    ? 'border-primary bg-primary/15 text-primary-hover shadow-md shadow-primary/10'
                    : 'border-line bg-surface hover:-translate-y-0.5 hover:border-primary/40 hover:bg-surface-2'
                }`}
              >
                <span className="flex h-20 w-full items-center justify-center overflow-hidden rounded-xl bg-[#f4f5f7] p-2">
                  <img
                    src={CATEGORY_IMAGES[cat.slug] || cat.image_url || '/uploads/ceramic-mug.jpg'}
                    alt=""
                    loading="lazy"
                    onError={(e) => {
                      e.currentTarget.src = '/uploads/ceramic-mug.jpg';
                    }}
                    className="h-full w-full object-contain"
                  />
                </span>
                <span className="text-xs font-bold leading-tight">{cat.name}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Filter & Discovery Toolbar */}
      <section id="catalog" className="space-y-4 pt-2">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="text-2xl font-extrabold tracking-tight">
              {query
                ? `Search results for “${query}”`
                : category
                ? categories.find((c) => c.slug === category)?.name || 'Filtered Products'
                : 'Trending products'}
            </h2>
            <p className="text-sm text-muted">
              {pagination ? `${pagination.total} product${pagination.total === 1 ? '' : 's'} found` : `${items.length} products`}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {!hasFilters && (
              <button type="button" onClick={resetFilters} className="btn-link">
                View all products <Icon.ArrowRight className="ml-1 inline h-4 w-4" />
              </button>
            )}
            <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-line bg-surface px-3.5 py-2 text-sm font-medium">
              <input
                type="checkbox"
                className="h-4 w-4 accent-primary"
                checked={inStockOnly}
                onChange={(e) => updateParam({ inStock: e.target.checked })}
              />
              In stock only
            </label>

            <div className="flex items-center gap-2">
              <label htmlFor="sort-select" className="text-xs font-semibold uppercase tracking-wider text-muted">
                Sort
              </label>
              <select
                id="sort-select"
                className="input w-auto py-2"
                value={sort}
                onChange={(e) => updateParam({ sort: e.target.value })}
              >
                {SORTS.map((s) => (
                  <option key={s.key} value={s.key}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Price range filter pills */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="mr-1 inline-flex items-center gap-1 text-xs font-semibold uppercase tracking-wider text-muted">
            <Icon.Filter className="h-3.5 w-3.5" /> Price:
          </span>
          {PRICE_RANGES.map((range) => (
            <button
              key={range.key}
              type="button"
              onClick={() => handlePriceSelect(range)}
              className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                priceKey === range.key
                  ? 'border-primary bg-primary/15 text-primary-hover'
                  : 'border-line bg-surface text-muted hover:text-ink'
              }`}
            >
              {range.label}
            </button>
          ))}
          {hasFilters && (
            <button type="button" onClick={resetFilters} className="btn-link ml-2 text-xs">
              Reset filters
            </button>
          )}
        </div>
      </section>

      <Message>{error || categoryError}</Message>

      {loading ? (
        <div className="grid grid-cols-1 gap-5 min-[480px]:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="card animate-pulse overflow-hidden">
              <div className="aspect-[4/3] bg-surface-2" />
              <div className="space-y-3 p-4">
                <div className="h-4 w-2/3 rounded bg-surface-2" />
                <div className="h-3 w-full rounded bg-surface-2" />
                <div className="h-6 w-1/3 rounded bg-surface-2" />
              </div>
            </div>
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="card py-16 text-center">
          <p className="text-lg font-bold">No matching products found</p>
          <p className="mt-1 text-sm text-muted">Try adjusting your search keywords, category, or price filters.</p>
          {hasFilters && (
            <button type="button" onClick={resetFilters} className="btn mt-5">
              Clear all filters
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 min-[480px]:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {items.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      )}

      {/* Pagination */}
      {pagination && pagination.totalPages > 1 && (
        <nav className="flex items-center justify-center gap-2 pt-4" aria-label="Pagination">
          <button
            type="button"
            className="btn-secondary"
            disabled={pagination.page <= 1}
            onClick={() => updateParam({ page: pagination.page - 1 })}
          >
            <Icon.ArrowLeft className="h-4 w-4" /> Previous
          </button>
          <span className="px-3 text-sm font-semibold text-muted tabular-nums">
            Page {pagination.page} of {pagination.totalPages}
          </span>
          <button
            type="button"
            className="btn-secondary"
            disabled={pagination.page >= pagination.totalPages}
            onClick={() => updateParam({ page: pagination.page + 1 })}
          >
            Next <Icon.ArrowRight className="h-4 w-4" />
          </button>
        </nav>
      )}

      {!query && !category && page === 1 && (
        <section aria-label="Shop benefits" className="grid gap-3 sm:grid-cols-3">
          <div className="flex items-center gap-4 rounded-2xl border border-line bg-surface p-5">
            <Icon.Truck className="h-6 w-6 shrink-0 text-primary-hover" />
            <div>
              <p className="font-bold">Free delivery</p>
              <p className="mt-1 text-xs text-muted">Convenient doorstep delivery</p>
            </div>
          </div>
          <div className="flex items-center gap-4 rounded-2xl border border-line bg-surface p-5">
            <Icon.Shield className="h-6 w-6 shrink-0 text-primary-hover" />
            <div>
              <p className="font-bold">Secure checkout</p>
              <p className="mt-1 text-xs text-muted">Protected account and payment flow</p>
            </div>
          </div>
          <div className="flex items-center gap-4 rounded-2xl border border-line bg-surface p-5">
            <Icon.CreditCard className="h-6 w-6 shrink-0 text-primary-hover" />
            <div>
              <p className="font-bold">Flexible payment</p>
              <p className="mt-1 text-xs text-muted">Pay by card or cash on delivery</p>
            </div>
          </div>
        </section>
      )}
    </main>
  );
}
