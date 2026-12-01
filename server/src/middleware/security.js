import { HttpError } from './errorHandler.js';

// Applies defensive HTTP response headers (Helmet-style) without external dependencies.
export function securityHeaders(req, res, next) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
  res.removeHeader('X-Powered-By');
  next();
}

// Parses Cookie header into req.cookies object.
export function cookieParser(req, res, next) {
  const raw = req.headers.cookie;
  const cookies = {};
  if (raw) {
    for (const part of raw.split(';')) {
      const idx = part.indexOf('=');
      if (idx === -1) continue;
      const key = part.slice(0, idx).trim();
      const val = part.slice(idx + 1).trim();
      if (key) {
        try {
          cookies[key] = decodeURIComponent(val);
        } catch {
          cookies[key] = val;
        }
      }
    }
  }
  req.cookies = cookies;
  next();
}

// In-memory sliding-window rate limiter per client IP + route group.
export function createRateLimiter({ windowMs = 15 * 60 * 1000, max = 30, message = 'Too many requests, please try again later.' } = {}) {
  const hits = new Map();

  // Periodically prune expired buckets to keep memory bounded.
  const timer = setInterval(() => {
    const now = Date.now();
    for (const [key, entries] of hits.entries()) {
      const active = entries.filter((ts) => now - ts < windowMs);
      if (active.length === 0) hits.delete(key);
      else hits.set(key, active);
    }
  }, Math.min(windowMs, 5 * 60 * 1000));
  if (timer.unref) timer.unref();

  return function rateLimiter(req, res, next) {
    const ip = req.ip || req.socket?.remoteAddress || 'unknown';
    const now = Date.now();
    const recent = (hits.get(ip) || []).filter((ts) => now - ts < windowMs);

    if (recent.length >= max) {
      const retryAfter = Math.max(1, Math.ceil((recent[0] + windowMs - now) / 1000));
      res.setHeader('Retry-After', String(retryAfter));
      return next(new HttpError(429, message));
    }

    recent.push(now);
    hits.set(ip, recent);
    next();
  };
}

// Protects cookie-authenticated endpoints against cross-site request forgery.
export function requireSameOrigin(req, res, next) {
  const allowedOrigin = (process.env.CLIENT_URL || 'http://localhost:5173').replace(/\/+$/, '');
  const origin = req.headers.origin;
  const referer = req.headers.referer;

  if (origin && origin.replace(/\/+$/, '') !== allowedOrigin) {
    return next(new HttpError(403, 'Cross-site request blocked'));
  }
  if (!origin && referer && !referer.startsWith(allowedOrigin)) {
    return next(new HttpError(403, 'Cross-site request blocked'));
  }
  next();
}
