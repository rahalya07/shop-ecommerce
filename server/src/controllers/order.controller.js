import pool from '../config/db.js';
import { HttpError, asyncHandler } from '../middleware/errorHandler.js';
import { chargeCard } from '../services/payment.service.js';
import { sendOrderConfirmationEmail } from '../services/mail.service.js';

// Consolidates duplicate productIds and validates shape.
function consolidateItems(rawItems) {
  if (!Array.isArray(rawItems) || rawItems.length === 0) {
    throw new HttpError(400, 'Your cart is empty');
  }
  const byId = new Map();
  for (const entry of rawItems) {
    const productId = Number(entry?.productId);
    const quantity = Number(entry?.quantity);
    if (!Number.isInteger(productId) || productId < 1) {
      throw new HttpError(400, 'Invalid product in cart');
    }
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 999) {
      throw new HttpError(400, 'Quantity must be a whole number between 1 and 999');
    }
    byId.set(productId, (byId.get(productId) || 0) + quantity);
  }
  // Sort by productId to avoid lock-order deadlocks on concurrent checkouts.
  return [...byId.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([productId, quantity]) => ({ productId, quantity }));
}

function toCents(price) {
  return Math.round(Number(price) * 100);
}

// POST /api/orders/validate-cart
// Re-syncs cart items against live MySQL prices and stock levels.
export const validateCart = asyncHandler(async (req, res) => {
  const rawItems = Array.isArray(req.body?.items) ? req.body.items : [];
  if (rawItems.length === 0) {
    return res.json({ items: [], subtotal: 0, total: 0, valid: true, issues: [] });
  }

  const normalized = consolidateItems(rawItems);
  const ids = normalized.map((i) => i.productId);
  const [rows] = await pool.query(
    'SELECT id, name, description, price, stock, image_url FROM products WHERE id IN (?)',
    [ids]
  );
  const byId = new Map(rows.map((p) => [p.id, p]));

  const validated = [];
  const issues = [];
  let totalCents = 0;

  for (const { productId, quantity } of normalized) {
    const product = byId.get(productId);
    if (!product) {
      issues.push(`Product #${productId} is no longer available and was removed.`);
      continue;
    }
    if (product.stock <= 0) {
      issues.push(`${product.name} is currently sold out.`);
      validated.push({ product, quantity: 0, available: false });
      continue;
    }
    const clampedQty = Math.min(quantity, product.stock);
    if (clampedQty < quantity) {
      issues.push(`Only ${product.stock} unit(s) of ${product.name} remain in stock.`);
    }
    totalCents += toCents(product.price) * clampedQty;
    validated.push({ product, quantity: clampedQty, available: true });
  }

  const total = totalCents / 100;
  res.json({
    items: validated,
    subtotal: total,
    total,
    valid: issues.length === 0,
    issues,
  });
});

// POST /api/orders/checkout
// body: { items: [{ productId, quantity }], paymentMethod?: 'card'|'cod', cardNumber?, shippingAddress? }
export const checkout = asyncHandler(async (req, res) => {
  const normalizedItems = consolidateItems(req.body.items);
  const paymentMethod = req.body.paymentMethod === 'cod' ? 'cod' : 'card';
  const shippingAddress = String(req.body.shippingAddress || '').trim();

  const connection = await pool.getConnection();
  let orderId;
  let total;
  let lines = [];

  try {
    await connection.beginTransaction();

    // 1. Lock product rows in ascending ID order, compute authoritative total in cents.
    let totalCents = 0;
    for (const { productId, quantity } of normalizedItems) {
      const [[product]] = await connection.query(
        'SELECT * FROM products WHERE id = ? FOR UPDATE',
        [productId]
      );
      if (!product) throw new HttpError(404, 'A product in your cart no longer exists');
      if (product.stock < quantity) {
        throw new HttpError(
          409,
          product.stock === 0
            ? `${product.name} is out of stock`
            : `Only ${product.stock} left in stock for ${product.name}`
        );
      }

      totalCents += toCents(product.price) * quantity;
      lines.push({ product, quantity });
    }

    total = totalCents / 100;

    // 2. Process payment (card or Cash on Delivery).
    let last4 = 'CASH';
    if (paymentMethod === 'card') {
      const payment = await chargeCard({ cardNumber: req.body.cardNumber, amount: total });
      last4 = payment.last4;
    }

    // 3. Save order, order_items, payment record, and decrement stock atomically.
    const [order] = await connection.query(
      'INSERT INTO orders (user_id, total) VALUES (?, ?)',
      [req.user.id, total.toFixed(2)]
    );
    orderId = order.insertId;

    for (const { product, quantity } of lines) {
      await connection.query(
        'INSERT INTO order_items (order_id, product_id, quantity, unit_price) VALUES (?, ?, ?, ?)',
        [orderId, product.id, quantity, product.price]
      );
      await connection.query('UPDATE products SET stock = stock - ? WHERE id = ?', [quantity, product.id]);
    }

    await connection.query(
      'INSERT INTO payments (order_id, amount, card_last4) VALUES (?, ?, ?)',
      [orderId, total.toFixed(2), last4]
    );
    await connection.query('DELETE FROM cart_items WHERE user_id = ?', [req.user.id]);

    await connection.commit();
  } catch (err) {
    await connection.rollback();
    throw err;
  } finally {
    connection.release();
  }

  // Send order confirmation email without rolling back a committed order if SMTP fails.
  try {
    await sendOrderConfirmationEmail({
      to: req.user.email,
      name: req.user.name,
      orderId,
      total,
      items: lines,
      paymentMethod: paymentMethod === 'cod' ? 'Cash on Delivery' : 'Card',
      shippingAddress,
    });
  } catch (mailErr) {
    console.error('Order confirmation email failed:', mailErr.message);
  }

  res.status(201).json({
    orderId,
    total,
    status: 'paid',
    paymentMethod,
  });
});

// Attaches `items` array (with product image) to each order row.
export async function withItems(orders) {
  if (!orders.length) return orders;
  const [items] = await pool.query(
    `SELECT oi.order_id, oi.product_id, oi.quantity, oi.unit_price, p.name, p.image_url
     FROM order_items oi
     JOIN products p ON p.id = oi.product_id
     WHERE oi.order_id IN (?)`,
    [orders.map((o) => o.id)]
  );
  return orders.map((o) => ({
    ...o,
    payment_method: o.card_last4 === 'CASH' ? 'Cash on Delivery' : o.card_last4 ? `Card •••• ${o.card_last4}` : 'Paid',
    items: items.filter((i) => i.order_id === o.id),
  }));
}

// GET /api/orders/mine
export const myOrders = asyncHandler(async (req, res) => {
  const [orders] = await pool.query(
    `SELECT o.*, pay.card_last4, pay.status AS payment_status
     FROM orders o
     LEFT JOIN payments pay ON pay.order_id = o.id
     WHERE o.user_id = ?
     ORDER BY o.created_at DESC, o.id DESC`,
    [req.user.id]
  );
  res.json(await withItems(orders));
});

// GET /api/orders (admin) — supports ?q=&status=&from=&to=
export const allOrders = asyncHandler(async (req, res) => {
  const q = String(req.query.q || '').trim();
  const status = String(req.query.status || '').trim();
  const from = String(req.query.from || '').trim();
  const to = String(req.query.to || '').trim();

  const where = [];
  const params = [];

  if (q) {
    const cleanId = q.replace(/^#/, '');
    if (/^\d+$/.test(cleanId)) {
      where.push('(o.id = ? OR u.name LIKE ? OR u.email LIKE ?)');
      params.push(Number(cleanId), `%${q}%`, `%${q}%`);
    } else {
      where.push('(u.name LIKE ? OR u.email LIKE ?)');
      params.push(`%${q}%`, `%${q}%`);
    }
  }
  if (['paid', 'shipped', 'delivered'].includes(status)) {
    where.push('o.status = ?');
    params.push(status);
  }
  if (/^\d{4}-\d{2}-\d{2}$/.test(from)) {
    where.push('DATE(o.created_at) >= ?');
    params.push(from);
  }
  if (/^\d{4}-\d{2}-\d{2}$/.test(to)) {
    where.push('DATE(o.created_at) <= ?');
    params.push(to);
  }

  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const [orders] = await pool.query(
    `SELECT o.*, u.name AS customer_name, u.email AS customer_email,
            pay.card_last4, pay.status AS payment_status
     FROM orders o
     JOIN users u ON u.id = o.user_id
     LEFT JOIN payments pay ON pay.order_id = o.id
     ${whereSql}
     ORDER BY o.created_at DESC, o.id DESC`,
    params
  );
  res.json(await withItems(orders));
});

// PATCH /api/orders/:id/status (admin)
export const updateOrderStatus = asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id < 1) throw new HttpError(400, 'Invalid order ID');

  const { status } = req.body;
  if (!['paid', 'shipped', 'delivered'].includes(status)) {
    throw new HttpError(400, 'Invalid status');
  }

  const [result] = await pool.query('UPDATE orders SET status = ? WHERE id = ?', [status, id]);
  if (!result.affectedRows) throw new HttpError(404, 'Order not found');
  res.json({ message: 'Status updated', status });
});
