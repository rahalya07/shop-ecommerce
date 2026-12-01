import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { api } from '../api/client.js';
import {
  clearCart,
  selectCartCount,
  selectCartTotal,
} from '../store/cartSlice.js';
import { fetchProducts } from '../store/productsSlice.js';
import { formatMoney } from '../utils/format.js';
import { formatAddress } from '../utils/addresses.js';
import Message from '../components/Message.jsx';
import PriceDetails from '../components/PriceDetails.jsx';
import { Icon } from '../components/Icons.jsx';

export default function Checkout() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const user = useSelector((state) => state.auth.user);
  const { items, issues, syncing } = useSelector((state) => state.cart);
  const total = useSelector(selectCartTotal);
  const count = useSelector(selectCartCount);

  const [addresses, setAddresses] = useState([]);
  const [addressesLoading, setAddressesLoading] = useState(true);
  const [selectedAddressId, setSelectedAddressId] = useState('new');
  const [addrForm, setAddrForm] = useState({
    fullName: user?.name || '',
    phone: '',
    street: '',
    city: '',
    state: '',
    postalCode: '',
  });
  const [saveAddressToBook, setSaveAddressToBook] = useState(true);

  const [paymentMethod, setPaymentMethod] = useState('card'); // 'card' | 'cod'
  const [cardNumber, setCardNumber] = useState('');
  const [error, setError] = useState('');
  const [paying, setPaying] = useState(false);

  useEffect(() => {
    api('/addresses')
      .then((savedAddresses) => {
        setAddresses(savedAddresses);
        const preferred = savedAddresses.find((address) => address.isDefault) || savedAddresses[0];
        if (preferred) setSelectedAddressId(preferred.id);
      })
      .catch((err) => setError(err.message))
      .finally(() => setAddressesLoading(false));
  }, []);

  function getShippingAddressText() {
    if (selectedAddressId !== 'new') {
      const chosen = addresses.find((a) => a.id === selectedAddressId);
      if (chosen) return formatAddress(chosen);
    }
    return formatAddress(addrForm);
  }

  async function handlePay(e) {
    e.preventDefault();
    setError('');

    let shippingAddress = '';
    if (selectedAddressId === 'new') {
      if (!addrForm.fullName.trim() || !addrForm.phone.trim() || !addrForm.street.trim() || !addrForm.city.trim() || !addrForm.postalCode.trim()) {
        setError('Please complete your delivery address details.');
        return;
      }
      shippingAddress = formatAddress(addrForm);
    } else {
      shippingAddress = getShippingAddressText();
      if (!shippingAddress) {
        setError('Please select or enter a delivery address.');
        return;
      }
    }

    setPaying(true);
    try {
      if (selectedAddressId === 'new' && saveAddressToBook && user?.id) {
        const savedAddress = await api('/addresses', {
          method: 'POST',
          body: { ...addrForm, isDefault: addresses.length === 0 },
        });
        setAddresses((current) => [savedAddress, ...current]);
        setSelectedAddressId(savedAddress.id);
      }

      const order = await api('/orders/checkout', {
        method: 'POST',
        body: {
          items: items.map(({ product, quantity }) => ({ productId: product.id, quantity })),
          paymentMethod,
          cardNumber: paymentMethod === 'card' ? cardNumber : undefined,
          shippingAddress,
        },
      });
      dispatch(clearCart());
      dispatch(fetchProducts());
      navigate('/orders', {
        state: {
          paidOrderId: order.orderId,
          paymentMethod: order.paymentMethod,
          total: order.total,
        },
      });
    } catch (err) {
      setError(err.message);
    } finally {
      setPaying(false);
    }
  }

  if (items.length === 0) {
    return (
      <main className="page py-20 text-center">
        <p className="text-lg font-bold">Your cart is empty</p>
        <p className="mt-1 text-sm text-muted">Add items to your cart before checking out.</p>
        <Link to="/" className="btn mt-5">
          Browse products
        </Link>
      </main>
    );
  }

  return (
    <main className="page">
      <h1 className="page-title">Secure Checkout</h1>
      {issues.length > 0 && <Message>{issues.join(' ')}</Message>}
      <Message>{error}</Message>

      <form id="checkout-form" onSubmit={handlePay} className="grid gap-6 lg:grid-cols-[1fr_360px]">
        <div className="space-y-6">
          {/* 1. Delivery Address */}
          <section className="card p-5 sm:p-6">
            <div className="mb-4 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-primary/20 text-xs font-bold text-primary-hover">
                  1
                </span>
                <h2 className="text-lg font-bold">Delivery Address</h2>
              </div>
              <Link to="/profile" className="btn-link text-xs">
                Manage address book
              </Link>
            </div>

            {addresses.length > 0 && (
              <div className="mb-4 grid gap-3 sm:grid-cols-2">
                {addresses.map((addr) => (
                  <label
                    key={addr.id}
                    className={`cursor-pointer rounded-xl border p-3.5 transition-colors ${
                      selectedAddressId === addr.id
                        ? 'border-primary bg-primary/10'
                        : 'border-line bg-bg/60 hover:border-muted/50'
                    }`}
                  >
                    <div className="flex items-start gap-2.5">
                      <input
                        type="radio"
                        name="addressChoice"
                        className="mt-1 accent-primary"
                        checked={selectedAddressId === addr.id}
                        onChange={() => setSelectedAddressId(addr.id)}
                      />
                      <div className="text-sm">
                        <p className="font-bold">{addr.fullName}</p>
                        <p className="text-xs text-muted">{addr.phone}</p>
                        <p className="mt-1 text-xs text-muted">
                          {addr.street}, {addr.city}, {addr.state} {addr.postalCode}
                        </p>
                      </div>
                    </div>
                  </label>
                ))}
                <label
                  className={`flex cursor-pointer items-center gap-2.5 rounded-xl border border-dashed p-3.5 text-sm font-semibold transition-colors ${
                    selectedAddressId === 'new'
                      ? 'border-primary bg-primary/10 text-primary-hover'
                      : 'border-line text-muted hover:text-ink'
                  }`}
                >
                  <input
                    type="radio"
                    name="addressChoice"
                    className="accent-primary"
                    checked={selectedAddressId === 'new'}
                    onChange={() => setSelectedAddressId('new')}
                  />
                  <Icon.Plus className="h-4 w-4" /> Use a new delivery address
                </label>
              </div>
            )}

            {(selectedAddressId === 'new' || addresses.length === 0) && (
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="label" htmlFor="addr-name">
                    Recipient full name
                  </label>
                  <input
                    id="addr-name"
                    className="input"
                    value={addrForm.fullName}
                    onChange={(e) => setAddrForm({ ...addrForm, fullName: e.target.value })}
                    required
                  />
                </div>
                <div>
                  <label className="label" htmlFor="addr-phone">
                    Phone number
                  </label>
                  <input
                    id="addr-phone"
                    type="tel"
                    className="input"
                    placeholder="+91 98765 43210"
                    value={addrForm.phone}
                    onChange={(e) => setAddrForm({ ...addrForm, phone: e.target.value })}
                    required
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="label" htmlFor="addr-street">
                    Street address / Apartment
                  </label>
                  <input
                    id="addr-street"
                    className="input"
                    placeholder="42 MG Road, Indiranagar"
                    value={addrForm.street}
                    onChange={(e) => setAddrForm({ ...addrForm, street: e.target.value })}
                    required
                  />
                </div>
                <div>
                  <label className="label" htmlFor="addr-city">
                    City
                  </label>
                  <input
                    id="addr-city"
                    className="input"
                    value={addrForm.city}
                    onChange={(e) => setAddrForm({ ...addrForm, city: e.target.value })}
                    required
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="label" htmlFor="addr-state">
                      State
                    </label>
                    <input
                      id="addr-state"
                      className="input"
                      value={addrForm.state}
                      onChange={(e) => setAddrForm({ ...addrForm, state: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="label" htmlFor="addr-zip">
                      PIN / Postal Code
                    </label>
                    <input
                      id="addr-zip"
                      className="input"
                      value={addrForm.postalCode}
                      onChange={(e) => setAddrForm({ ...addrForm, postalCode: e.target.value })}
                      required
                    />
                  </div>
                </div>
                <label className="flex items-center gap-2 text-xs text-muted sm:col-span-2">
                  <input
                    type="checkbox"
                    className="accent-primary"
                    checked={saveAddressToBook}
                    onChange={(e) => setSaveAddressToBook(e.target.checked)}
                  />
                  Save this address for future orders
                </label>
              </div>
            )}
          </section>

          {/* 2. Review Items */}
          <section className="card p-5 sm:p-6">
            <div className="mb-4 flex items-center gap-2.5">
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-primary/20 text-xs font-bold text-primary-hover">
                2
              </span>
              <h2 className="text-lg font-bold">Order Items</h2>
            </div>
            <ul className="divide-y divide-line text-sm">
              {items.map(({ product, quantity }) => (
                <li key={product.id} className="flex items-center justify-between gap-4 py-3">
                  <div className="flex items-center gap-3">
                    <img
                      src={product.image_url || 'https://picsum.photos/seed/placeholder/120/120'}
                      alt=""
                      className="h-12 w-12 rounded-lg bg-surface-2 object-cover"
                    />
                    <div>
                      <p className="font-semibold">{product.name}</p>
                      <p className="text-xs text-muted">
                        Qty {quantity} × {formatMoney(product.price)}
                      </p>
                    </div>
                  </div>
                  <span className="font-bold tabular-nums">{formatMoney(product.price * quantity)}</span>
                </li>
              ))}
            </ul>
          </section>

          {/* 3. Payment Method */}
          <section className="card p-5 sm:p-6">
            <div className="mb-4 flex items-center gap-2.5">
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-primary/20 text-xs font-bold text-primary-hover">
                3
              </span>
              <h2 className="text-lg font-bold">Payment Method</h2>
            </div>

            <div className="mb-4 grid gap-3 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => setPaymentMethod('card')}
                className={`flex items-center gap-3 rounded-xl border p-3.5 text-left transition-colors ${
                  paymentMethod === 'card'
                    ? 'border-primary bg-primary/10'
                    : 'border-line bg-bg/60 hover:border-muted/50'
                }`}
              >
                <Icon.CreditCard className="h-5 w-5 text-primary-hover" />
                <div>
                  <p className="text-sm font-bold">Credit / Debit Card</p>
                  <p className="text-xs text-muted">Instant verification</p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setPaymentMethod('cod')}
                className={`flex items-center gap-3 rounded-xl border p-3.5 text-left transition-colors ${
                  paymentMethod === 'cod'
                    ? 'border-primary bg-primary/10'
                    : 'border-line bg-bg/60 hover:border-muted/50'
                }`}
              >
                <Icon.Truck className="h-5 w-5 text-success" />
                <div>
                  <p className="text-sm font-bold">Cash on Delivery</p>
                  <p className="text-xs text-muted">Pay when delivered</p>
                </div>
              </button>
            </div>

            {paymentMethod === 'card' ? (
              <div>
                <label className="label" htmlFor="card">
                  Card number
                </label>
                <input
                  id="card"
                  className="input max-w-sm tabular-nums"
                  inputMode="numeric"
                  maxLength={19}
                  placeholder="4242 4242 4242 4242"
                  value={cardNumber}
                  onChange={(e) => setCardNumber(e.target.value)}
                  required
                />
                <p className="mt-2 text-xs text-muted">
                  Demo gateway: any 16 digits succeed; numbers ending in 0000 are declined.
                </p>
              </div>
            ) : (
              <p className="rounded-xl border border-success/30 bg-success/10 px-4 py-3 text-sm text-success">
                Cash on Delivery selected. Please keep {formatMoney(total)} ready at delivery.
              </p>
            )}
          </section>
        </div>

        <PriceDetails itemCount={count} total={total}>
          <button
            form="checkout-form"
            className="btn-accent w-full py-3"
            disabled={paying || syncing || addressesLoading}
          >
            {paying
              ? 'Placing order…'
              : paymentMethod === 'cod'
              ? `Place COD Order (${formatMoney(total)})`
              : `Pay & Place Order (${formatMoney(total)})`}
          </button>
        </PriceDetails>
      </form>
    </main>
  );
}
