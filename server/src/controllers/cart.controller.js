import pool from '../config/db.js';
import { HttpError, asyncHandler } from '../middleware/errorHandler.js';

function parsePositiveId(raw, label) {
  const id = Number(raw);
  if (!Number.isInteger(id) || id < 1) throw new HttpError(400, `Invalid ${label}`);
  return id;
}

function parseQuantity(raw) {
  const quantity = Number(raw);
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > 999) {
    throw new HttpError(400, 'Quantity must be a whole number between 1 and 999');
  }
  return quantity;
}

async function readCart(userId, executor = pool) {
  const [rows] = await executor.query(
    `SELECT ci.quantity, p.id, p.name, p.description, p.price, p.stock, p.image_url,
            p.category_id, c.name AS category_name, c.slug AS category_slug
     FROM cart_items ci
     JOIN products p ON p.id = ci.product_id
     LEFT JOIN categories c ON c.id = p.category_id
     WHERE ci.user_id = ?
     ORDER BY ci.updated_at DESC, p.id`,
    [userId]
  );
  return rows.map(({ quantity, ...product }) => ({ product, quantity }));
}

export const getCart = asyncHandler(async (req, res) => {
  const connection = await pool.getConnection();
  const issues = [];

  try {
    await connection.beginTransaction();
    const [rows] = await connection.query(
      `SELECT ci.product_id, ci.quantity, p.name, p.stock
       FROM cart_items ci
       JOIN products p ON p.id = ci.product_id
       WHERE ci.user_id = ?
       ORDER BY ci.product_id
       FOR UPDATE`,
      [req.user.id]
    );
    for (const item of rows) {
      if (item.stock <= 0) {
        await connection.query(
          'DELETE FROM cart_items WHERE user_id = ? AND product_id = ?',
          [req.user.id, item.product_id]
        );
        issues.push(`${item.name} is sold out and was removed from your cart.`);
      } else if (item.quantity > item.stock) {
        await connection.query(
          'UPDATE cart_items SET quantity = ? WHERE user_id = ? AND product_id = ?',
          [item.stock, req.user.id, item.product_id]
        );
        issues.push(`Only ${item.stock} unit(s) of ${item.name} remain; your cart was updated.`);
      }
    }
    await connection.commit();
  } catch (err) {
    await connection.rollback();
    throw err;
  } finally {
    connection.release();
  }

  res.json({ items: await readCart(req.user.id), issues });
});

export const addCartItem = asyncHandler(async (req, res) => {
  const productId = parsePositiveId(req.body.productId, 'product ID');
  const quantity = parseQuantity(req.body.quantity ?? 1);
  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();
    const [[product]] = await connection.query(
      'SELECT id, name, stock FROM products WHERE id = ? FOR UPDATE',
      [productId]
    );
    if (!product) throw new HttpError(404, 'Product not found');
    if (product.stock < 1) throw new HttpError(409, `${product.name} is out of stock`);

    const [[existing]] = await connection.query(
      'SELECT quantity FROM cart_items WHERE user_id = ? AND product_id = ? FOR UPDATE',
      [req.user.id, productId]
    );
    const nextQuantity = (existing?.quantity || 0) + quantity;
    if (nextQuantity > 999) {
      throw new HttpError(400, 'A cart item quantity cannot exceed 999');
    }
    if (nextQuantity > product.stock) {
      throw new HttpError(409, `Only ${product.stock} unit(s) of ${product.name} are available`);
    }

    await connection.query(
      `INSERT INTO cart_items (user_id, product_id, quantity)
       VALUES (?, ?, ?)
       ON DUPLICATE KEY UPDATE quantity = VALUES(quantity)`,
      [req.user.id, productId, nextQuantity]
    );
    await connection.commit();
  } catch (err) {
    await connection.rollback();
    throw err;
  } finally {
    connection.release();
  }

  res.json({ items: await readCart(req.user.id), issues: [] });
});

export const setCartItemQuantity = asyncHandler(async (req, res) => {
  const productId = parsePositiveId(req.params.productId, 'product ID');
  const quantity = parseQuantity(req.body.quantity);
  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();
    const [[product]] = await connection.query(
      'SELECT id, name, stock FROM products WHERE id = ? FOR UPDATE',
      [productId]
    );
    if (!product) throw new HttpError(404, 'Product not found');
    if (quantity > product.stock) {
      throw new HttpError(409, `Only ${product.stock} unit(s) of ${product.name} are available`);
    }
    const [result] = await connection.query(
      'UPDATE cart_items SET quantity = ? WHERE user_id = ? AND product_id = ?',
      [quantity, req.user.id, productId]
    );
    if (!result.affectedRows) {
      const [[existing]] = await connection.query(
        'SELECT product_id FROM cart_items WHERE user_id = ? AND product_id = ?',
        [req.user.id, productId]
      );
      if (!existing) throw new HttpError(404, 'Cart item not found');
    }
    await connection.commit();
  } catch (err) {
    await connection.rollback();
    throw err;
  } finally {
    connection.release();
  }

  res.json({ items: await readCart(req.user.id), issues: [] });
});

export const removeCartItem = asyncHandler(async (req, res) => {
  const productId = parsePositiveId(req.params.productId, 'product ID');
  const [result] = await pool.query(
    'DELETE FROM cart_items WHERE user_id = ? AND product_id = ?',
    [req.user.id, productId]
  );
  if (!result.affectedRows) throw new HttpError(404, 'Cart item not found');
  res.json({ items: await readCart(req.user.id), issues: [] });
});

export const clearCart = asyncHandler(async (req, res) => {
  await pool.query('DELETE FROM cart_items WHERE user_id = ?', [req.user.id]);
  res.json({ items: [], issues: [] });
});
