import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import pool from '../config/db.js';

// Tracks explicitly logged-out / rotated JTIs until their expiry.
const revokedJtis = new Map();

export function revokeJti(jti, expSeconds) {
  if (!jti) return;
  const expiresAt = expSeconds ? expSeconds * 1000 : Date.now() + 7 * 24 * 60 * 60 * 1000;
  revokedJtis.set(jti, expiresAt);
}

export function isJtiRevoked(jti) {
  if (!jti) return false;
  const exp = revokedJtis.get(jti);
  if (!exp) return false;
  if (Date.now() > exp) {
    revokedJtis.delete(jti);
    return false;
  }
  return true;
}

// Derived from password_hash so changing or resetting a password revokes all prior tokens without DB changes.
export function passwordVersion(passwordHash) {
  return crypto.createHash('sha256').update(String(passwordHash || '')).digest('hex').slice(0, 16);
}

export function refreshSecret() {
  return process.env.REFRESH_SECRET || `${process.env.JWT_SECRET}:refresh`;
}

// Reads "Authorization: Bearer <token>", verifies signature, DB user, and password version.
export async function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : null;
  if (!token) return res.status(401).json({ message: 'Please log in first' });

  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    if (payload.type && payload.type !== 'access') {
      return res.status(401).json({ message: 'Invalid session token' });
    }
    if (isJtiRevoked(payload.jti)) {
      return res.status(401).json({ message: 'Session has been revoked, please log in again' });
    }

    const [[user]] = await pool.query(
      'SELECT id, name, email, role, password_hash, created_at FROM users WHERE id = ?',
      [payload.id]
    );
    if (!user || passwordVersion(user.password_hash) !== payload.pv) {
      return res.status(401).json({ message: 'Session expired, please log in again' });
    }

    req.user = {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      created_at: user.created_at,
      jti: payload.jti,
      exp: payload.exp,
    };
    next();
  } catch {
    res.status(401).json({ message: 'Session expired, please log in again' });
  }
}

// Use after requireAuth on routes only admins may call.
export function requireAdmin(req, res, next) {
  if (req.user?.role !== 'admin') {
    return res.status(403).json({ message: 'Admin access only' });
  }
  next();
}
