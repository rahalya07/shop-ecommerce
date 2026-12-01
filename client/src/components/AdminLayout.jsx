import { useState } from 'react';
import { NavLink, Link, Outlet, useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { logoutUser } from '../store/authSlice.js';
import { Icon } from './Icons.jsx';

const NAV = [
  { to: '/admin', label: 'Dashboard', icon: Icon.Dashboard, end: true },
  { to: '/admin/products', label: 'Products', icon: Icon.Box },
  { to: '/admin/inventory', label: 'Inventory', icon: Icon.Layers },
  { to: '/admin/orders', label: 'Orders', icon: Icon.List },
  { to: '/admin/customers', label: 'Customers', icon: Icon.Users },
];

export default function AdminLayout() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const user = useSelector((state) => state.auth.user);
  const [open, setOpen] = useState(false);

  const itemClass = ({ isActive }) =>
    `flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition-colors ${
      isActive
        ? 'bg-primary/15 text-primary-hover'
        : 'text-muted hover:bg-surface-2 hover:text-ink'
    }`;

  async function handleLogout() {
    await dispatch(logoutUser());
    navigate('/login');
  }

  return (
    <div className="h-screen overflow-hidden lg:grid lg:grid-cols-[250px_1fr]">

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex h-screen w-64 flex-col border-r border-line bg-surface p-4 transition-transform lg:sticky lg:top-0 lg:h-screen lg:w-auto lg:translate-x-0 ${
          open ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="mb-6 flex items-center gap-2.5 px-3">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-white">
            <Icon.Bag className="h-4 w-4" />
          </span>
          <div>
            <p className="text-base font-extrabold tracking-tight">Shop Admin</p>
            <p className="text-[11px] text-muted">Management Console</p>
          </div>
        </div>

        <nav className="space-y-1">
          {NAV.map(({ to, label, icon: Item, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={itemClass}
              onClick={() => setOpen(false)}
            >
              <Item className="h-5 w-5" /> {label}
            </NavLink>
          ))}
        </nav>

        <div className="mt-auto space-y-1 border-t border-line pt-4">
          <Link
            to="/"
            className="flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold text-muted hover:bg-surface-2 hover:text-ink"
          >
            <Icon.Home className="h-5 w-5" /> View Storefront
          </Link>

          <button
            onClick={handleLogout}
            className="flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold text-danger hover:bg-surface-2"
          >
            <Icon.Logout className="h-5 w-5" /> Log out
          </button>
        </div>
      </aside>

      {open && (
        <div
          className="fixed inset-0 z-30 bg-black/65 lg:hidden"
          onClick={() => setOpen(false)}
        />
      )}

      {/* Right Content Area */}
      <div className="flex min-h-0 min-w-0 flex-col overflow-hidden">

        <header className="flex shrink-0 items-center gap-3 border-b border-line bg-surface px-4 py-3 sm:px-6">
          <button
            className="rounded-lg p-1.5 text-muted hover:bg-surface-2 hover:text-ink lg:hidden"
            onClick={() => setOpen(true)}
            aria-label="Open menu"
          >
            <Icon.Menu />
          </button>

         <p className="ml-auto text-sm text-muted">
            Signed in as {'  '}
            <span className="font-bold text-[16px] text-primary-hover">{user?.name}</span>
          </p>
        </header>

        {/* Only this section scrolls */}
        <main className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
