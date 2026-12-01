import { formatMoney } from '../utils/format.js';

// The "Price details" box used on the cart and checkout pages. `children` is the action button.
export default function PriceDetails({ itemCount, total, children }) {
  return (
    <aside className="card h-fit p-5 lg:sticky lg:top-24">
      <h2 className="mb-4 border-b border-line pb-3 font-bold text-muted">Price details</h2>
      <dl className="space-y-3 text-sm">
        <div className="flex justify-between"><dt>Price ({itemCount} {itemCount === 1 ? 'item' : 'items'})</dt><dd>{formatMoney(total)}</dd></div>
        <div className="flex justify-between"><dt>Delivery</dt><dd className="text-success">Free</dd></div>
        <div className="flex justify-between border-t border-dashed border-line pt-3 text-base font-bold">
          <dt>Total</dt><dd>{formatMoney(total)}</dd>
        </div>
      </dl>
      <div className="mt-5">{children}</div>
    </aside>
  );
}
