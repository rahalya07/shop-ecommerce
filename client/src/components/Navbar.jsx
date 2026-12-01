import { useEffect, useState } from 'react';
import { Link, NavLink, useNavigate, useSearchParams } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { logoutUser } from '../store/authSlice.js';
import { selectCartCount, setDrawerOpen } from '../store/cartSlice.js';
import { Icon } from './Icons.jsx';

export default function Navbar() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const user = useSelector((state) => state.auth.user);
  const cartCount = useSelector(selectCartCount);
  const [search, setSearch] = useState(params.get('q') || '');
  const [menuOpen, setMenuOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    setSearch(params.get('q') || '');
  }, [params]);

  function handleSearch(e) {
    e.preventDefault();
    const text = search.trim();
    navigate(text ? `/?q=${encodeURIComponent(text)}` : '/');
  }

  async function handleLogout() {
    setMenuOpen(false);
    setMobileMenuOpen(false);
    await dispatch(logoutUser());
    navigate('/');
  }

  const navLinkClass = ({ isActive }) =>
    `rounded-xl px-3 py-2 text-sm font-semibold transition-colors ${
      isActive ? 'bg-primary/15 text-primary-hover' : 'text-muted hover:bg-surface-2 hover:text-ink'
    }`;

  const menuLink = 'flex items-center gap-2.5 px-4 py-2.5 text-sm transition-colors hover:bg-surface-2';

  return (
    <header className="sticky top-0 z-30 border-b border-line/80 bg-bg/95 shadow-sm shadow-ink/5 backdrop-blur-xl">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-4 gap-y-3 px-3 py-3 sm:px-5 lg:px-6">
        <Link to="/" className="flex shrink-0 items-center gap-2.5 text-lg font-extrabold tracking-tight">
          <img
  src="/favicon.png"
  alt=""
  className="h-10 w-10 rounded-xl object-cover"
/>
          <span className="leading-none">
            <span className="block">Shop</span>
            <span className="mt-1 hidden text-[9px] font-bold uppercase tracking-[0.18em] text-muted sm:block">
              Everyday essentials
            </span>
          </span>
        </Link>

        <nav aria-label="Main navigation" className="hidden items-center gap-1 xl:flex">
          <NavLink to="/" end className={navLinkClass}>
            Catalog
          </NavLink>

          {user && user.role !== 'admin' && (
            <NavLink to="/orders" className={navLinkClass}>
              Orders
            </NavLink>
          )}
          {user?.role === 'admin' && (
            <NavLink to="/admin" className={navLinkClass}>
              Admin Panel
            </NavLink>
          )}
        </nav>

        {/* On smaller viewports search drops cleanly to row 2 */}
        <form onSubmit={handleSearch} className="relative order-last w-full min-w-0 sm:order-none sm:flex-1 xl:max-w-lg">
          <Icon.Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <input
            className="input rounded-2xl border-line bg-surface py-3 pl-10 pr-16 shadow-sm focus:bg-surface"
            placeholder="Search products, essentials..."
            aria-label="Search for products"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          {search && (
            <button
              type="button"
              onClick={() => {
                setSearch('');
                navigate('/');
              }}
              aria-label="Clear search"
              className="absolute right-10 top-1/2 -translate-y-1/2 rounded p-1 text-muted hover:text-ink"
            >
              <Icon.Close className="h-3.5 w-3.5" />
            </button>
          )}
          <button
            type="submit"
            className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded-xl bg-surface-2 px-3 py-1.5 text-xs font-bold text-muted transition-colors hover:bg-primary/15 hover:text-primary-hover"
          >
            Go
          </button>
        </form>

        <div className="ml-auto flex shrink-0 items-center gap-2">
          <div className="hidden items-center gap-2 xl:flex">
            {user ? (
              <div className="relative">
                <button
                  className="btn-secondary"
                  onClick={() => setMenuOpen(!menuOpen)}
                  aria-expanded={menuOpen}
                >
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-primary/20 text-xs font-bold text-primary-hover">
                    {user.name?.charAt(0)?.toUpperCase() || 'U'}
                  </span>
                  <span className="hidden max-w-28 truncate sm:inline">{user.name}</span>
                  <Icon.Chevron className="h-4 w-4 text-muted" />
                </button>
                {menuOpen && (
                  <>
                    <div className="fixed inset-0 z-10" onClick={() => setMenuOpen(false)} />
                    <div className="card absolute right-0 z-20 mt-2 w-56 overflow-hidden py-1.5 shadow-2xl">
                      <div className="border-b border-line px-4 py-2.5">
                        <p className="truncate text-sm font-bold">{user.name}</p>
                        <p className="truncate text-xs text-muted">{user.email}</p>
                      </div>
                      {user.role === 'admin' && (
                        <Link to="/admin" className={menuLink} onClick={() => setMenuOpen(false)}>
                          <Icon.Dashboard className="h-4 w-4 text-primary-hover" /> Admin Dashboard
                        </Link>
                      )}
                      <Link to="/profile" className={menuLink} onClick={() => setMenuOpen(false)}>
                        <Icon.User className="h-4 w-4 text-muted" /> Profile & Addresses
                      </Link>
                      <Link to="/orders" className={menuLink} onClick={() => setMenuOpen(false)}>
                        <Icon.List className="h-4 w-4 text-muted" /> My Orders
                      </Link>
                      <div className="my-1 border-t border-line" />
                      <button
                        className={`${menuLink} w-full text-left text-danger`}
                        onClick={handleLogout}
                      >
                        <Icon.Logout className="h-4 w-4" /> Log out
                      </button>
                    </div>
                  </>
                )}
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <Link to="/login" className="btn-ghost">
                  Log in
                </Link>
                <Link to="/register" className="btn">
                  Sign up
                </Link>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => dispatch(setDrawerOpen(true))}
            className="relative inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-primary/25 bg-primary/10 px-3 py-2.5 text-sm font-bold text-primary-hover transition-colors hover:border-primary/50 hover:bg-primary/15 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:px-3.5"
            aria-label={`Open cart, ${cartCount} items`}
          >
            <Icon.Cart className="h-4 w-4" />
            <span className="hidden sm:inline">Cart</span>
            {cartCount > 0 && (
              <span className="absolute -right-2 -top-2 flex h-5 min-w-5 items-center justify-center rounded-full bg-accent px-1.5 text-xs font-extrabold text-slate-950 shadow">
                {cartCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((open) => !open)}
            className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl border border-line bg-surface text-ink transition-colors hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary xl:hidden"
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileMenuOpen}
            aria-controls="mobile-navigation"
          >
            {mobileMenuOpen ? <Icon.Close className="h-5 w-5" /> : <Icon.Menu className="h-5 w-5" />}
          </button>
          </div>

          {mobileMenuOpen && (
            <nav
              id="mobile-navigation"
              aria-label="Mobile navigation"
              className="order-last mt-3 grid basis-full gap-1 border-t border-line pt-3 xl:hidden"
            >
              <NavLink to="/" end onClick={() => setMobileMenuOpen(false)} className={navLinkClass}>
                Catalog
              </NavLink>
              {user?.role === 'admin' && (
                <NavLink to="/admin" onClick={() => setMobileMenuOpen(false)} className={navLinkClass}>
                  Admin Panel
                </NavLink>
              )}
              {user && (
                <>
                  <Link to="/profile" onClick={() => setMobileMenuOpen(false)} className={menuLink}>
                    <Icon.User className="h-4 w-4 text-muted" /> Profile & Addresses
                  </Link>
                  <Link to="/orders" onClick={() => setMobileMenuOpen(false)} className={menuLink}>
                    <Icon.List className="h-4 w-4 text-muted" /> My Orders
                  </Link>
                  <button className={`${menuLink} text-left text-danger`} onClick={handleLogout}>
                    <Icon.Logout className="h-4 w-4" /> Log out
                  </button>
                </>
              )}
              {!user && (
                <div className="grid grid-cols-2 gap-2 pt-2">
                  <Link to="/login" onClick={() => setMobileMenuOpen(false)} className="btn-secondary w-full">
                    Log in
                  </Link>
                  <Link to="/register" onClick={() => setMobileMenuOpen(false)} className="btn w-full">
                    Sign up
                  </Link>
                </div>
              )}
            </nav>
          )}
        </div>
    </header>
  );
}
