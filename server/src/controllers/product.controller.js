import pool from '../config/db.js';
import { HttpError, asyncHandler } from '../middleware/errorHandler.js';

function parsePositiveId(raw, label = 'Product ID') {
  const id = Number(raw);
  if (!Number.isInteger(id) || id < 1) throw new HttpError(400, `Invalid ${label}`);
  return id;
}

function validateImageUrl(raw) {
  const url = String(raw || '').trim();
  if (!url) return '';
  if (url.length > 500) throw new HttpError(400, 'Image URL must be 500 characters or fewer');
  if (url.startsWith('/uploads/')) return url;
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      throw new HttpError(400, 'Image URL must start with http://, https://, or /uploads/');
    }
    return url;
  } catch {
    throw new HttpError(400, 'Enter a valid image URL or upload an image file');
  }
}

// Shared validation for create and update.
function readProductBody(body) {
  const name = String(body.name || '').trim();
  const description = String(body.description || '').trim();
  const price = Number(body.price);
  const stock = Number(body.stock);
  const image_url = validateImageUrl(body.image_url);
  const categoryId =
    body.category_id === '' || body.category_id === null || body.category_id === undefined
      ? null
      : Number(body.category_id);

  if (!name || name.length < 2 || name.length > 150) {
    throw new HttpError(400, 'Product name must be between 2 and 150 characters');
  }
  if (description.length > 5000) {
    throw new HttpError(400, 'Description must be 5000 characters or fewer');
  }
  if (!Number.isFinite(price) || price < 0 || price > 9999999.99) {
    throw new HttpError(400, 'Price must be a valid non-negative amount');
  }
  if (!Number.isInteger(stock) || stock < 0 || stock > 1000000) {
    throw new HttpError(400, 'Stock must be a non-negative whole number');
  }
  if (categoryId !== null && (!Number.isInteger(categoryId) || categoryId < 1)) {
    throw new HttpError(400, 'Select a valid product category');
  }

  return [name, description, Math.round(price * 100) / 100, stock, image_url, categoryId];
}

const SORT_MAP = {
  newest: 'p.created_at DESC, p.id DESC',
  price_asc: 'p.price ASC, p.id DESC',
  price_desc: 'p.price DESC, p.id DESC',
  name_asc: 'p.name ASC, p.id DESC',
  popular: 'sold_count DESC, p.created_at DESC, p.id DESC',
};

// GET /api/products
// Supports optional ?q=&category=&minPrice=&maxPrice=&inStock=true&sort=&page=&limit=
export const listProducts = asyncHandler(async (req, res) => {
  const q = String(req.query.q || '').trim();
  const category = String(req.query.category || '').trim().toLowerCase();
  const minPrice = req.query.minPrice !== undefined && req.query.minPrice !== '' ? Number(req.query.minPrice) : null;
  const maxPrice = req.query.maxPrice !== undefined && req.query.maxPrice !== '' ? Number(req.query.maxPrice) : null;
  const inStock = req.query.inStock === 'true';
  const sortKey = SORT_MAP[req.query.sort] ? req.query.sort : 'newest';

  const where = [];
  const params = [];

  if (q) {
    where.push('(p.name LIKE ? OR p.description LIKE ?)');
    const like = `%${q}%`;
    params.push(like, like);
  }
  if (category) {
    where.push('c.slug = ?');
    params.push(category);
  }
  if (minPrice !== null && Number.isFinite(minPrice) && minPrice >= 0) {
    where.push('p.price >= ?');
    params.push(minPrice);
  }
  if (maxPrice !== null && Number.isFinite(maxPrice) && maxPrice >= 0) {
    where.push('p.price <= ?');
    params.push(maxPrice);
  }
  if (inStock) {
    where.push('p.stock > 0');
  }

  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const baseSelect = `
    SELECT p.*, c.name AS category_name, c.slug AS category_slug,
           COALESCE(s.sold_count, 0) AS sold_count
    FROM products p
    LEFT JOIN categories c ON c.id = p.category_id
    LEFT JOIN (
      SELECT product_id, SUM(quantity) AS sold_count
      FROM order_items
      GROUP BY product_id
    ) s ON s.product_id = p.id
    ${whereSql}
    ORDER BY ${SORT_MAP[sortKey]}
  `;

  if (req.query.page !== undefined) {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(48, Math.max(1, parseInt(req.query.limit, 10) || 12));
    const offset = (page - 1) * limit;

    const [[{ total }]] = await pool.query(
      `SELECT COUNT(*) AS total FROM products p LEFT JOIN categories c ON c.id = p.category_id ${whereSql}`,
      params
    );
    const [rows] = await pool.query(`${baseSelect} LIMIT ? OFFSET ?`, [...params, limit, offset]);

    return res.json({
      items: rows.map((r) => ({ ...r, sold_count: Number(r.sold_count) })),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    });
  }

  const [rows] = await pool.query(baseSelect, params);
  res.json(rows.map((r) => ({ ...r, sold_count: Number(r.sold_count) })));
});

// GET /api/products/:id
export const getProductById = asyncHandler(async (req, res) => {
  const id = parsePositiveId(req.params.id);
  const [[product]] = await pool.query(
    `SELECT p.*, c.name AS category_name, c.slug AS category_slug,
            COALESCE(SUM(oi.quantity), 0) AS sold_count
     FROM products p
     LEFT JOIN categories c ON c.id = p.category_id
     LEFT JOIN order_items oi ON oi.product_id = p.id
     WHERE p.id = ?
     GROUP BY p.id, c.id`,
    [id]
  );
  if (!product) throw new HttpError(404, 'Product not found');
  res.json({ ...product, sold_count: Number(product.sold_count) });
});

export const listCategories = asyncHandler(async (req, res) => {
  const [rows] = await pool.query(
    `SELECT c.id, c.name, c.slug, MIN(p.image_url) AS image_url, COUNT(p.id) AS product_count
     FROM categories c
     LEFT JOIN products p ON p.category_id = c.id
     GROUP BY c.id
     ORDER BY c.name`
  );
  res.json(rows.map((category) => ({ ...category, product_count: Number(category.product_count) })));
});

async function assertCategoryExists(categoryId) {
  if (categoryId === null) return;
  const [[category]] = await pool.query('SELECT id FROM categories WHERE id = ?', [categoryId]);
  if (!category) throw new HttpError(400, 'Selected product category does not exist');
}

// POST /api/products/upload (admin)
export const uploadProductImage = asyncHandler(async (req, res) => {
  res.status(201).json({
    url: req.uploadedFile.url,
    filename: req.uploadedFile.filename,
    size: req.uploadedFile.size,
  });
});

// POST /api/products (admin)
export const createProduct = asyncHandler(async (req, res) => {
  const values = readProductBody(req.body);
  await assertCategoryExists(values[5]);
  const [result] = await pool.query(
    'INSERT INTO products (name, description, price, stock, image_url, category_id) VALUES (?, ?, ?, ?, ?, ?)',
    values
  );
  const [[created]] = await pool.query('SELECT * FROM products WHERE id = ?', [result.insertId]);
  res.status(201).json(created);
});

// PUT /api/products/:id (admin)
export const updateProduct = asyncHandler(async (req, res) => {
  const id = parsePositiveId(req.params.id);
  const values = readProductBody(req.body);
  await assertCategoryExists(values[5]);
  const [result] = await pool.query(
    'UPDATE products SET name = ?, description = ?, price = ?, stock = ?, image_url = ?, category_id = ? WHERE id = ?',
    [...values, id]
  );
  if (!result.affectedRows) throw new HttpError(404, 'Product not found');
  const [[updated]] = await pool.query('SELECT * FROM products WHERE id = ?', [id]);
  res.json(updated);
});

// PATCH /api/products/:id/stock (admin)
export const updateProductStock = asyncHandler(async (req, res) => {
  const id = parsePositiveId(req.params.id);
  const { stock, delta } = req.body;

  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const [[product]] = await connection.query('SELECT * FROM products WHERE id = ? FOR UPDATE', [id]);
    if (!product) throw new HttpError(404, 'Product not found');

    let nextStock;
    if (stock !== undefined) {
      const parsed = Number(stock);
      if (!Number.isInteger(parsed) || parsed < 0 || parsed > 1000000) {
        throw new HttpError(400, 'Stock must be a non-negative whole number');
      }
      nextStock = parsed;
    } else if (delta !== undefined) {
      const diff = Number(delta);
      if (!Number.isInteger(diff)) throw new HttpError(400, 'Stock adjustment must be a whole number');
      nextStock = product.stock + diff;
      if (nextStock < 0) throw new HttpError(400, 'Stock cannot drop below zero');
    } else {
      throw new HttpError(400, 'Provide stock or delta');
    }

    await connection.query('UPDATE products SET stock = ? WHERE id = ?', [nextStock, id]);
    await connection.commit();
    res.json({ id: product.id, name: product.name, stock: nextStock });
  } catch (err) {
    await connection.rollback();
    throw err;
  } finally {
    connection.release();
  }
});

// DELETE /api/products/:id (admin)
export const deleteProduct = asyncHandler(async (req, res) => {
  const id = parsePositiveId(req.params.id);
  try {
    const [result] = await pool.query('DELETE FROM products WHERE id = ?', [id]);
    if (!result.affectedRows) throw new HttpError(404, 'Product not found');
    res.json({ message: 'Product deleted' });
  } catch (err) {
    // Products that were already ordered cannot be removed (foreign key).
    if (err.code === 'ER_ROW_IS_REFERENCED_2') {
      throw new HttpError(409, 'This product is part of past orders. Set its stock to 0 instead.');
    }
    throw err;
  }
});
