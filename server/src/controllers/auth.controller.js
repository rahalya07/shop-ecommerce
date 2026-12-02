import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import pool from '../config/db.js';
import { HttpError, asyncHandler } from '../middleware/errorHandler.js';
import { isJtiRevoked, passwordVersion, refreshSecret, revokeJti } from '../middleware/auth.js';
import { sendOtpEmail } from '../services/mail.service.js';

const OTP_MINUTES = 5;     // 5-minute OTP expiry per security requirements
const MAX_ATTEMPTS = 5;    // maximum incorrect OTP guesses per code
const RESEND_SECONDS = 45; // 45-second resend cooldown (within 30-60s range)
const ACCESS_EXPIRES = '15m';
const REFRESH_EXPIRES_MS = 7 * 24 * 60 * 60 * 1000;

function normalizeEmail(value) {
  return String(value || '').trim().toLowerCase();
}

function validateEmail(email) {
  if (!email || email.length > 140 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new HttpError(400, 'Enter a valid email address');
  }
}

function validatePassword(password, label = 'Password') {
  if (typeof password !== 'string' || password.length < 6 || password.length > 128) {
    throw new HttpError(400, `${label} must be between 6 and 128 characters`);
  }
}

// Namespace keys inside existing email_otps table so signup, login, and reset OTPs never collide.
function otpKey(purpose, email) {
  if (purpose === 'register') return email;
  if (purpose === 'login') return `L:${email}`;
  if (purpose === 'reset') return `R:${email}`;
  throw new Error(`Unknown OTP purpose: ${purpose}`);
}

function publicUser(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    created_at: user.created_at,
  };
}

function signAccessToken(user) {
  return jwt.sign(
    {
      id: user.id,
      role: user.role,
      pv: passwordVersion(user.password_hash),
      type: 'access',
      jti: crypto.randomUUID(),
    },
    process.env.JWT_SECRET,
    { expiresIn: ACCESS_EXPIRES }
  );
}

function signRefreshToken(user) {
  return jwt.sign(
    {
      id: user.id,
      role: user.role,
      pv: passwordVersion(user.password_hash),
      type: 'refresh',
      jti: crypto.randomUUID(),
    },
    refreshSecret(),
    { expiresIn: '7d' }
  );
}

function getRefreshCookieOptions() {
  const sameSite = process.env.COOKIE_SAME_SITE || 'lax';
  if (!['lax', 'none'].includes(sameSite)) {
    throw new Error('COOKIE_SAME_SITE must be either "lax" or "none"');
  }
  const secure = process.env.NODE_ENV === 'production';
  if (sameSite === 'none' && !secure) {
    throw new Error('COOKIE_SAME_SITE=none requires NODE_ENV=production');
  }

  return {
    httpOnly: true,
    sameSite,
    secure,
    path: '/api/auth',
  };
}

function setRefreshCookie(res, token) {
  res.cookie('refreshToken', token, {
    ...getRefreshCookieOptions(),
    maxAge: REFRESH_EXPIRES_MS,
  });
}

function clearRefreshCookie(res) {
  res.clearCookie('refreshToken', getRefreshCookieOptions());
}

function issueSession(res, user) {
  const token = signAccessToken(user);
  const refresh = signRefreshToken(user);
  setRefreshCookie(res, refresh);
  return { token, user: publicUser(user) };
}

async function issueOtp({ key, name, email, passwordHash, purpose }) {
  const otp = String(crypto.randomInt(100000, 1000000));
  const otpHash = await bcrypt.hash(otp, 8);

  await pool.query(
    `INSERT INTO email_otps (email, name, password_hash, otp_hash, expires_at)
     VALUES (?, ?, ?, ?, DATE_ADD(NOW(), INTERVAL ? MINUTE))
     ON DUPLICATE KEY UPDATE
       name = VALUES(name),
       password_hash = VALUES(password_hash),
       otp_hash = VALUES(otp_hash),
       expires_at = VALUES(expires_at),
       attempts = 0,
       created_at = NOW()`,
    [key, String(name || 'User').slice(0, 100), passwordHash, otpHash, OTP_MINUTES]
  );

  try {
    await sendOtpEmail({ to: email, name, otp, purpose });
  } catch (err) {
    try {
      await pool.query('DELETE FROM email_otps WHERE email = ? AND otp_hash = ?', [key, otpHash]);
    } catch (cleanupError) {
      console.error('Failed to clear OTP after email failure:', {
        code: cleanupError?.code || 'DB_ERROR',
        name: cleanupError?.name || 'Error',
      });
    }

    const providerMessage = err instanceof Error ? err.message : 'Unknown email provider error';
    const isDevelopment = process.env.NODE_ENV === 'development';
    console.error('OTP email delivery failed:', {
      provider: 'resend',
      code: err?.code || 'RESEND_ERROR',
      statusCode: err?.statusCode,
      name: err?.name || 'Error',
      ...(isDevelopment ? { message: providerMessage } : {}),
    });
    throw new HttpError(
      502,
      isDevelopment
        ? `Could not send a verification email: ${providerMessage}`
        : 'Could not send a verification email right now. Please try again later.'
    );
  }
}

async function assertCooldown(key) {
  const [[existing]] = await pool.query(
    'SELECT TIMESTAMPDIFF(SECOND, created_at, NOW()) AS age FROM email_otps WHERE email = ?',
    [key]
  );
  if (existing && existing.age < RESEND_SECONDS) {
    throw new HttpError(429, `Please wait ${RESEND_SECONDS - existing.age} seconds before requesting a new code`);
  }
}

async function verifyStoredOtp({ key, otp }) {
  const code = String(otp || '').trim();
  if (!/^\d{6}$/.test(code)) {
    throw new HttpError(400, 'Enter a valid 6-digit verification code');
  }

  const [[pending]] = await pool.query(
    'SELECT *, expires_at < NOW() AS expired FROM email_otps WHERE email = ?',
    [key]
  );
  if (!pending) {
    throw new HttpError(400, 'No active verification code found. Please request a new one.');
  }
  if (pending.expired) {
    await pool.query('DELETE FROM email_otps WHERE email = ?', [key]);
    throw new HttpError(400, 'This code has expired. Please request a new one.');
  }
  if (pending.attempts >= MAX_ATTEMPTS) {
    throw new HttpError(429, 'Too many incorrect attempts. Please request a new code.');
  }

  const matches = await bcrypt.compare(code, pending.otp_hash);
  if (!matches) {
    await pool.query('UPDATE email_otps SET attempts = attempts + 1 WHERE email = ?', [key]);
    const remaining = MAX_ATTEMPTS - (pending.attempts + 1);
    throw new HttpError(
      remaining > 0 ? 400 : 429,
      remaining > 0
        ? `Incorrect code. ${remaining} attempt${remaining === 1 ? '' : 's'} remaining.`
        : 'Too many incorrect attempts. Please request a new code.'
    );
  }

  // Single-use: consume OTP immediately upon verification.
  await pool.query('DELETE FROM email_otps WHERE email = ?', [key]);
  return pending;
}

// ---- 3.1 Registration & Email Verification ----

export const register = asyncHandler(async (req, res) => {
  const name = String(req.body.name || '').trim();
  const email = normalizeEmail(req.body.email);
  const mobile = String(req.body.mobile || '').trim();
  const { password, confirmPassword } = req.body;

  if (!name || name.length < 2 || name.length > 100) {
    throw new HttpError(400, 'Full name must be between 2 and 100 characters');
  }
  validateEmail(email);
  if (mobile && !/^\+?[0-9\s-]{7,15}$/.test(mobile)) {
    throw new HttpError(400, 'Enter a valid mobile number');
  }
  validatePassword(password);
  if (confirmPassword !== undefined && password !== confirmPassword) {
    throw new HttpError(400, 'Passwords do not match');
  }

  const [existing] = await pool.query('SELECT id FROM users WHERE email = ?', [email]);
  if (existing.length) throw new HttpError(409, 'This email is already registered');

  const key = otpKey('register', email);
  await assertCooldown(key);

  const passwordHash = await bcrypt.hash(password, 10);
  await issueOtp({ key, name, email, passwordHash, purpose: 'register' });

  res.json({
    message: 'Verification code sent to your email',
    email,
    cooldown: RESEND_SECONDS,
    expiresInMinutes: OTP_MINUTES,
  });
});

export const verifyOtp = asyncHandler(async (req, res) => {
  const email = normalizeEmail(req.body.email);
  validateEmail(email);

  const pending = await verifyStoredOtp({ key: otpKey('register', email), otp: req.body.otp });

  let userId;
  try {
    const [result] = await pool.query(
      'INSERT INTO users (name, email, password_hash) VALUES (?, ?, ?)',
      [pending.name, email, pending.password_hash]
    );
    userId = result.insertId;
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') throw new HttpError(409, 'This email is already registered');
    throw err;
  }

  const [[user]] = await pool.query(
    'SELECT id, name, email, role, password_hash, created_at FROM users WHERE id = ?',
    [userId]
  );

  res.status(201).json(issueSession(res, user));
});

export const resendOtp = asyncHandler(async (req, res) => {
  const email = normalizeEmail(req.body.email);
  validateEmail(email);

  const key = otpKey('register', email);
  const [[pending]] = await pool.query('SELECT * FROM email_otps WHERE email = ?', [key]);
  if (!pending) throw new HttpError(400, 'No pending sign-up found for this email. Please sign up again.');

  await assertCooldown(key);
  await issueOtp({
    key,
    name: pending.name,
    email,
    passwordHash: pending.password_hash,
    purpose: 'register',
  });

  res.json({ message: 'A new verification code has been sent', cooldown: RESEND_SECONDS });
});

// ---- 3.2 Login with OTP Verification ----

export const login = asyncHandler(async (req, res) => {
  const email = normalizeEmail(req.body.email);
  const password = String(req.body.password || '');
  if (!email || !password) throw new HttpError(400, 'Email and password are required');

  const [rows] = await pool.query('SELECT * FROM users WHERE email = ?', [email]);
  const user = rows[0];
  if (!user || !(await bcrypt.compare(password, user.password_hash))) {
    throw new HttpError(401, 'Wrong email or password');
  }

  const key = otpKey('login', email);
  const [[existing]] = await pool.query(
    'SELECT *, expires_at < NOW() AS expired, TIMESTAMPDIFF(SECOND, created_at, NOW()) AS age FROM email_otps WHERE email = ?',
    [key]
  );

  // If a recent unexpired login OTP is still within cooldown, reuse it without spamming email.
  if (existing && !existing.expired && existing.attempts < MAX_ATTEMPTS && existing.age < RESEND_SECONDS) {
    return res.json({
      otpRequired: true,
      email: user.email,
      cooldown: RESEND_SECONDS - existing.age,
      expiresInMinutes: OTP_MINUTES,
      message: 'A verification code was recently sent to your email.',
    });
  }

  await issueOtp({
    key,
    name: user.name,
    email: user.email,
    passwordHash: '__LOGIN_OTP__',
    purpose: 'login',
  });

  res.json({
    otpRequired: true,
    email: user.email,
    cooldown: RESEND_SECONDS,
    expiresInMinutes: OTP_MINUTES,
    message: 'Enter the 6-digit login code sent to your email.',
  });
});

export const verifyLoginOtp = asyncHandler(async (req, res) => {
  const email = normalizeEmail(req.body.email);
  validateEmail(email);

  await verifyStoredOtp({ key: otpKey('login', email), otp: req.body.otp });

  const [[user]] = await pool.query(
    'SELECT id, name, email, role, password_hash, created_at FROM users WHERE email = ?',
    [email]
  );
  if (!user) throw new HttpError(401, 'Account not found');

  res.json(issueSession(res, user));
});

export const resendLoginOtp = asyncHandler(async (req, res) => {
  const email = normalizeEmail(req.body.email);
  validateEmail(email);

  const key = otpKey('login', email);
  const [[pending]] = await pool.query('SELECT * FROM email_otps WHERE email = ?', [key]);
  if (!pending) throw new HttpError(400, 'Please enter your email and password again.');

  await assertCooldown(key);
  await issueOtp({
    key,
    name: pending.name,
    email,
    passwordHash: '__LOGIN_OTP__',
    purpose: 'login',
  });

  res.json({ message: 'A new login code has been sent', cooldown: RESEND_SECONDS });
});

// ---- 3.3 Password Recovery ----

export const forgotPassword = asyncHandler(async (req, res) => {
  const email = normalizeEmail(req.body.email);
  validateEmail(email);

  const [[user]] = await pool.query('SELECT id, name, email FROM users WHERE email = ?', [email]);
  if (user) {
    const key = otpKey('reset', email);
    await assertCooldown(key);
    await issueOtp({
      key,
      name: user.name,
      email: user.email,
      passwordHash: '__RESET_OTP__',
      purpose: 'reset',
    });
  }

  res.json({
    message: 'If an account exists for this email, a 6-digit recovery code has been sent.',
    email,
    cooldown: RESEND_SECONDS,
    expiresInMinutes: OTP_MINUTES,
  });
});

export const verifyResetOtp = asyncHandler(async (req, res) => {
  const email = normalizeEmail(req.body.email);
  validateEmail(email);

  await verifyStoredOtp({ key: otpKey('reset', email), otp: req.body.otp });

  const [[user]] = await pool.query(
    'SELECT id, email, password_hash FROM users WHERE email = ?',
    [email]
  );
  if (!user) throw new HttpError(400, 'Invalid recovery request');

  const resetToken = jwt.sign(
    {
      id: user.id,
      email: user.email,
      pv: passwordVersion(user.password_hash),
      purpose: 'pwd-reset',
      jti: crypto.randomUUID(),
    },
    process.env.JWT_SECRET,
    { expiresIn: '5m' }
  );

  res.json({ resetToken, message: 'Code verified. Set your new password.' });
});

export const resetPassword = asyncHandler(async (req, res) => {
  const { resetToken, newPassword, confirmPassword } = req.body;
  if (!resetToken) throw new HttpError(400, 'Verification token is required');
  validatePassword(newPassword, 'New password');
  if (newPassword !== confirmPassword) throw new HttpError(400, 'Passwords do not match');

  let payload;
  try {
    payload = jwt.verify(resetToken, process.env.JWT_SECRET);
  } catch {
    throw new HttpError(400, 'Reset session expired. Please request a new code.');
  }

  if (payload.purpose !== 'pwd-reset' || isJtiRevoked(payload.jti)) {
    throw new HttpError(400, 'Invalid or already-used reset token');
  }

  const [[user]] = await pool.query('SELECT id, password_hash FROM users WHERE id = ?', [payload.id]);
  if (!user || passwordVersion(user.password_hash) !== payload.pv) {
    throw new HttpError(400, 'Reset token is no longer valid');
  }

  const newHash = await bcrypt.hash(newPassword, 10);
  await pool.query('UPDATE users SET password_hash = ? WHERE id = ?', [newHash, user.id]);
  revokeJti(payload.jti, payload.exp);
  clearRefreshCookie(res);

  res.json({ message: 'Password reset successful. Please log in with your new password.' });
});

// ---- Session Refresh, Logout & Profile ----

export const refreshSession = asyncHandler(async (req, res) => {
  const token = req.cookies?.refreshToken;
  if (!token) throw new HttpError(401, 'Session expired, please log in again');

  let payload;
  try {
    payload = jwt.verify(token, refreshSecret());
  } catch {
    clearRefreshCookie(res);
    throw new HttpError(401, 'Session expired, please log in again');
  }

  if (payload.type !== 'refresh' || isJtiRevoked(payload.jti)) {
    clearRefreshCookie(res);
    throw new HttpError(401, 'Session revoked, please log in again');
  }

  const [[user]] = await pool.query(
    'SELECT id, name, email, role, password_hash, created_at FROM users WHERE id = ?',
    [payload.id]
  );
  if (!user || passwordVersion(user.password_hash) !== payload.pv) {
    clearRefreshCookie(res);
    throw new HttpError(401, 'Session invalid, please log in again');
  }

  // Rotate refresh token: revoke the old JTI and issue a fresh pair.
  revokeJti(payload.jti, payload.exp);
  res.json(issueSession(res, user));
});

export const logout = asyncHandler(async (req, res) => {
  const refresh = req.cookies?.refreshToken;
  if (refresh) {
    try {
      const payload = jwt.verify(refresh, refreshSecret());
      revokeJti(payload.jti, payload.exp);
    } catch {
      // ignore expired/invalid refresh cookie on logout
    }
  }
  const authHeader = req.headers.authorization || '';
  if (authHeader.startsWith('Bearer ')) {
    try {
      const accessPayload = jwt.verify(authHeader.slice(7).trim(), process.env.JWT_SECRET);
      revokeJti(accessPayload.jti, accessPayload.exp);
    } catch {
      // ignore expired/invalid access token on logout
    }
  }
  clearRefreshCookie(res);
  res.json({ message: 'Logged out' });
});

export const getProfile = asyncHandler(async (req, res) => {
  res.json({ user: publicUser(req.user) });
});

export const updateProfile = asyncHandler(async (req, res) => {
  const name = String(req.body.name || '').trim();
  if (!name || name.length < 2 || name.length > 100) {
    throw new HttpError(400, 'Full name must be between 2 and 100 characters');
  }

  await pool.query('UPDATE users SET name = ? WHERE id = ?', [name, req.user.id]);
  const [[updated]] = await pool.query(
    'SELECT id, name, email, role, created_at FROM users WHERE id = ?',
    [req.user.id]
  );
  res.json({ user: publicUser(updated), message: 'Profile updated' });
});

export const changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword, confirmPassword } = req.body;
  if (!currentPassword) throw new HttpError(400, 'Current password is required');
  validatePassword(newPassword, 'New password');
  if (newPassword !== confirmPassword) throw new HttpError(400, 'New passwords do not match');

  const [[user]] = await pool.query('SELECT * FROM users WHERE id = ?', [req.user.id]);
  if (!user || !(await bcrypt.compare(String(currentPassword), user.password_hash))) {
    throw new HttpError(401, 'Current password is incorrect');
  }
  if (await bcrypt.compare(newPassword, user.password_hash)) {
    throw new HttpError(400, 'New password must be different from your current password');
  }

  const newHash = await bcrypt.hash(newPassword, 10);
  await pool.query('UPDATE users SET password_hash = ? WHERE id = ?', [newHash, user.id]);
  user.password_hash = newHash;

  // Revoke old access token JTI and issue rotated session tokens for current user.
  revokeJti(req.user.jti, req.user.exp);
  res.json({ ...issueSession(res, user), message: 'Password updated and other sessions signed out' });
});
