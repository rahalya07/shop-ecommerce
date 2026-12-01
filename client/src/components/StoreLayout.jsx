import { Link, Outlet } from 'react-router-dom';
import Navbar from './Navbar.jsx';
import CartDrawer from './CartDrawer.jsx';
import { Icon } from './Icons.jsx';

// Wraps every customer-facing page with sticky header, slide-over cart drawer, and footer.
export default function StoreLayout() {
  return (
    <div className="flex min-h-screen flex-col">
      <Navbar />
      <CartDrawer />
      <div className="flex-1">
        <Outlet />
      </div>
      <footer className="mt-16 border-t border-line bg-surface">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 py-10 sm:grid-cols-2 sm:px-6 lg:grid-cols-4">
          <div>
            <Link to="/" className="flex items-center gap-2 text-lg font-extrabold">
              <img
  src="/favicon.png"
  alt=""
  className="h-10 w-10 rounded-xl object-cover"
/>
              Shop
            </Link>
            <p className="mt-3 text-sm leading-relaxed text-muted">
              Curated everyday essentials built for work, home, and daily life. Free delivery and verified checkout.
            </p>
          </div>
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-muted">Store</h3>
            <ul className="mt-3 space-y-2  text-[10px]">
              <li><Link to="/" className="text-muted hover:text-ink">All Products</Link></li>
              <li><Link to="/?inStock=true" className="text-muted hover:text-ink">In Stock Now</Link></li>
              <li><Link to="/cart" className="text-muted hover:text-ink">Shopping Cart</Link></li>
            </ul>
          </div>
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-muted">Account</h3>
            <ul className="mt-3 space-y-2 text-[10px]">
              <li><Link to="/profile" className="text-muted hover:text-ink">Profile & Addresses</Link></li>
              <li><Link to="/orders" className="text-muted hover:text-ink">Order History</Link></li>
              <li><Link to="/login" className="text-muted hover:text-ink">Sign In with OTP</Link></li>
              <li><Link to="/forgot-password" className="text-muted hover:text-ink">Password Recovery</Link></li>
            </ul>
          </div>
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-muted">Trust & Security</h3>
            <ul className="mt-3 space-y-2.5 text-[10px] text-muted">
              <li className="flex items-center gap-2"><Icon.Shield className="h-4 w-4 text-success" /> 2-Step Email OTP Login</li>
              <li className="flex items-center gap-2"><Icon.Truck className="h-4 w-4 text-primary-hover" /> Free Doorstep Delivery</li>
              <li className="flex items-center gap-2"><Icon.Lock className="h-4 w-4 text-accent" /> Card & Cash on Delivery</li>
            </ul>
          </div>
        </div>
        <div className="border-t border-line py-4 text-center text-xs text-muted">
          © {new Date().getFullYear()} Shop. All rights reserved.
        </div>
      </footer>
    </div>
  );
}
