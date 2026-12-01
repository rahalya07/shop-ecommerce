import pool from '../config/db.js';
import { HttpError, asyncHandler } from '../middleware/errorHandler.js';

function parseAddressId(raw) {
  const id = Number(raw);
  if (!Number.isInteger(id) || id < 1) throw new HttpError(400, 'Invalid address ID');
  return id;
}

function readAddressBody(body) {
  const address = {
    fullName: String(body.fullName || '').trim(),
    phone: String(body.phone || '').trim(),
    street: String(body.street || '').trim(),
    city: String(body.city || '').trim(),
    state: String(body.state || '').trim(),
    postalCode: String(body.postalCode || '').trim(),
  };

  if (!address.fullName || address.fullName.length > 100) {
    throw new HttpError(400, 'Recipient name is required and must be 100 characters or fewer');
  }
  if (!/^\+?[0-9\s()-]{7,20}$/.test(address.phone)) {
    throw new HttpError(400, 'Enter a valid phone number');
  }
  if (!address.street || address.street.length > 255) {
    throw new HttpError(400, 'Street address is required and must be 255 characters or fewer');
  }
  if (!address.city || address.city.length > 100) {
    throw new HttpError(400, 'City is required and must be 100 characters or fewer');
  }
  if (address.state.length > 100) {
    throw new HttpError(400, 'State must be 100 characters or fewer');
  }
  if (!address.postalCode || address.postalCode.length > 20) {
    throw new HttpError(400, 'Postal code is required and must be 20 characters or fewer');
  }
  if (body.isDefault !== undefined && typeof body.isDefault !== 'boolean') {
    throw new HttpError(400, 'Default address flag must be a boolean');
  }
  return address;
}

async function getAddress(userId, addressId) {
  const [[address]] = await pool.query(
    `SELECT id, full_name AS fullName, phone, street, city, state,
            postal_code AS postalCode, is_default AS isDefault
     FROM addresses
     WHERE user_id = ? AND id = ?`,
    [userId, addressId]
  );
  return address;
}

async function lockUser(connection, userId) {
  await connection.query('SELECT id FROM users WHERE id = ? FOR UPDATE', [userId]);
}

export const listAddresses = asyncHandler(async (req, res) => {
  const [rows] = await pool.query(
    `SELECT id, full_name AS fullName, phone, street, city, state,
            postal_code AS postalCode, is_default AS isDefault
     FROM addresses
     WHERE user_id = ?
     ORDER BY is_default DESC, id DESC`,
    [req.user.id]
  );
  res.json(rows);
});

export const createAddress = asyncHandler(async (req, res) => {
  const address = readAddressBody(req.body);
  const connection = await pool.getConnection();
  let addressId;

  try {
    await connection.beginTransaction();
    await lockUser(connection, req.user.id);
    const [existing] = await connection.query(
      'SELECT id FROM addresses WHERE user_id = ? FOR UPDATE',
      [req.user.id]
    );
    const isDefault = req.body.isDefault === true || existing.length === 0;
    if (isDefault) {
      await connection.query('UPDATE addresses SET is_default = FALSE WHERE user_id = ?', [req.user.id]);
    }

    const [result] = await connection.query(
      `INSERT INTO addresses
        (user_id, full_name, phone, street, city, state, postal_code, is_default)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        req.user.id,
        address.fullName,
        address.phone,
        address.street,
        address.city,
        address.state,
        address.postalCode,
        isDefault,
      ]
    );
    addressId = result.insertId;
    await connection.commit();
  } catch (err) {
    await connection.rollback();
    throw err;
  } finally {
    connection.release();
  }

  res.status(201).json(await getAddress(req.user.id, addressId));
});

export const updateAddress = asyncHandler(async (req, res) => {
  const id = parseAddressId(req.params.id);
  const address = readAddressBody(req.body);
  const connection = await pool.getConnection();
  let isDefault;

  try {
    await connection.beginTransaction();
    await lockUser(connection, req.user.id);
    const [[existing]] = await connection.query(
      'SELECT id, is_default FROM addresses WHERE user_id = ? AND id = ? FOR UPDATE',
      [req.user.id, id]
    );
    if (!existing) throw new HttpError(404, 'Address not found');

    isDefault = req.body.isDefault === undefined ? Boolean(existing.is_default) : req.body.isDefault;
    if (isDefault) {
      await connection.query(
        'UPDATE addresses SET is_default = FALSE WHERE user_id = ? AND id <> ?',
        [req.user.id, id]
      );
    }
    await connection.query(
      `UPDATE addresses
       SET full_name = ?, phone = ?, street = ?, city = ?, state = ?, postal_code = ?, is_default = ?
       WHERE user_id = ? AND id = ?`,
      [
        address.fullName,
        address.phone,
        address.street,
        address.city,
        address.state,
        address.postalCode,
        isDefault,
        req.user.id,
        id,
      ]
    );
    await connection.commit();
  } catch (err) {
    await connection.rollback();
    throw err;
  } finally {
    connection.release();
  }

  res.json(await getAddress(req.user.id, id));
});

export const deleteAddress = asyncHandler(async (req, res) => {
  const id = parseAddressId(req.params.id);
  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();
    await lockUser(connection, req.user.id);
    const [[existing]] = await connection.query(
      'SELECT id, is_default FROM addresses WHERE user_id = ? AND id = ? FOR UPDATE',
      [req.user.id, id]
    );
    if (!existing) throw new HttpError(404, 'Address not found');

    await connection.query('DELETE FROM addresses WHERE user_id = ? AND id = ?', [req.user.id, id]);
    if (existing.is_default) {
      await connection.query(
        `UPDATE addresses
         SET is_default = TRUE
         WHERE user_id = ?
         ORDER BY id DESC
         LIMIT 1`,
        [req.user.id]
      );
    }
    await connection.commit();
  } catch (err) {
    await connection.rollback();
    throw err;
  } finally {
    connection.release();
  }

  res.json({ message: 'Address deleted' });
});
