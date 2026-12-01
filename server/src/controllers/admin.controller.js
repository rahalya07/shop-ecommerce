import pool from '../config/db.js';
import { HttpError, asyncHandler } from '../middleware/errorHandler.js';
import { withItems } from './order.controller.js';

// GET /api/admin/stats?from=YYYY-MM-DD&to=YYYY-MM-DD
export const getStats = asyncHandler(async (req, res) => {
  const from = String(req.query.from || '').trim();
  const to = String(req.query.to || '').trim();

  const orderWhere = [];
  const orderParams = [];
  if (/^\d{4}-\d{2}-\d{2}$/.test(from)) {
    orderWhere.push('DATE(o.created_at) >= ?');
    orderParams.push(from);
  }
  if (/^\d{4}-\d{2}-\d{2}$/.test(to)) {
    orderWhere.push('DATE(o.created_at) <= ?');
    orderParams.push(to);
  }
  const whereSql = orderWhere.length ? `WHERE ${orderWhere.join(' AND ')}` : '';

  const [[sales]] = await pool.query(
    `SELECT
       COUNT(*) AS orders,
       COALESCE(SUM(o.total), 0) AS revenue,
       SUM(CASE WHEN o.status = 'paid' THEN 1 ELSE 0 END) AS pendingOrders,
       SUM(CASE WHEN o.status = 'shipped' THEN 1 ELSE 0 END) AS shippedOrders,
       SUM(CASE WHEN o.status = 'delivered' THEN 1 ELSE 0 END) AS deliveredOrders
     FROM orders o ${whereSql}`,
    orderParams
  );

  const [[products]] = await pool.query(
    `SELECT
       COUNT(*) AS count,
       SUM(CASE WHEN stock = 0 THEN 1 ELSE 0 END) AS outOfStockCount,
       SUM(CASE WHEN stock > 0 AND stock <= 10 THEN 1 ELSE 0 END) AS lowStockCount
     FROM products`
  );
  const [[customers]] = await pool.query("SELECT COUNT(*) AS count FROM users WHERE role = 'user'");

  const [lowStock] = await pool.query(
    'SELECT id, name, price, stock, image_url FROM products WHERE stock <= 10 ORDER BY stock ASC, id ASC LIMIT 8'
  );

  const [recentOrders] = await pool.query(
    `SELECT o.id, o.total, o.status, o.created_at, u.name AS customer_name, u.email AS customer_email
     FROM orders o
     JOIN users u ON u.id = o.user_id
     ${whereSql}
     ORDER BY o.created_at DESC, o.id DESC
     LIMIT 6`,
    orderParams
  );

  const [bestSelling] = await pool.query(
    `SELECT p.id, p.name, p.price, p.stock, p.image_url,
            COALESCE(SUM(oi.quantity), 0) AS units_sold,
            COALESCE(SUM(oi.quantity * oi.unit_price), 0) AS gross_revenue
     FROM order_items oi
     JOIN orders o ON o.id = oi.order_id
     JOIN products p ON p.id = oi.product_id
     ${whereSql}
     GROUP BY p.id, p.name, p.price, p.stock, p.image_url
     ORDER BY units_sold DESC, gross_revenue DESC
     LIMIT 5`,
    orderParams
  );

  const [salesByDay] = await pool.query(
    `SELECT DATE_FORMAT(o.created_at, '%Y-%m-%d') AS day,
            COUNT(*) AS orders,
            COALESCE(SUM(o.total), 0) AS revenue
     FROM orders o
     ${whereSql}
     GROUP BY DATE_FORMAT(o.created_at, '%Y-%m-%d')
     ORDER BY day ASC
     LIMIT 31`,
    orderParams
  );

  res.json({
    revenue: Number(sales.revenue),
    orders: Number(sales.orders),
    pendingOrders: Number(sales.pendingOrders || 0),
    shippedOrders: Number(sales.shippedOrders || 0),
    deliveredOrders: Number(sales.deliveredOrders || 0),
    products: Number(products.count),
    outOfStockCount: Number(products.outOfStockCount || 0),
    lowStockCount: Number(products.lowStockCount || 0),
    customers: Number(customers.count),
    lowStock,
    recentOrders,
    bestSelling: bestSelling.map((b) => ({
      ...b,
      units_sold: Number(b.units_sold),
      gross_revenue: Number(b.gross_revenue),
    })),
    salesByDay: salesByDay.map((d) => ({
      day: d.day,
      orders: Number(d.orders),
      revenue: Number(d.revenue),
    })),
  });
});

// GET /api/admin/customers?q=
export const listCustomers = asyncHandler(async (req, res) => {
  const q = String(req.query.q || '').trim();
  const where = ["u.role = 'user'"];
  const params = [];

  if (q) {
    where.push('(u.name LIKE ? OR u.email LIKE ?)');
    params.push(`%${q}%`, `%${q}%`);
  }

  const [rows] = await pool.query(
    `SELECT u.id, u.name, u.email, u.role, u.created_at,
            COUNT(o.id) AS order_count,
            COALESCE(SUM(o.total), 0) AS total_spent,
            MAX(o.created_at) AS last_order_at
     FROM users u
     LEFT JOIN orders o ON o.user_id = u.id
     WHERE ${where.join(' AND ')}
     GROUP BY u.id, u.name, u.email, u.role, u.created_at
     ORDER BY u.created_at DESC`,
    params
  );

  res.json(
    rows.map((r) => ({
      ...r,
      order_count: Number(r.order_count),
      total_spent: Number(r.total_spent),
    }))
  );
});

// GET /api/admin/customers/:id
export const getCustomerDetail = asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id < 1) throw new HttpError(400, 'Invalid customer ID');

  const [[customer]] = await pool.query(
    "SELECT id, name, email, role, created_at FROM users WHERE id = ? AND role = 'user'",
    [id]
  );
  if (!customer) throw new HttpError(404, 'Customer not found');

  const [orders] = await pool.query(
    `SELECT o.*, pay.card_last4, pay.status AS payment_status
     FROM orders o
     LEFT JOIN payments pay ON pay.order_id = o.id
     WHERE o.user_id = ?
     ORDER BY o.created_at DESC`,
    [id]
  );

  res.json({
    customer,
    orders: await withItems(orders),
  });
});
