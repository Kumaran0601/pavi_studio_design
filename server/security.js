import { isProduction, siteOrigin } from './config.js';

export function securityHeaders(req, res, next) {
  res.set({
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
  });
  if (isProduction) res.set('Strict-Transport-Security', 'max-age=31536000');
  if (/^\/(admin|api)(\/|$)/.test(req.path)) res.set({ 'X-Robots-Tag': 'noindex', 'Cache-Control': 'no-store' });
  next();
}

export function corsAndOrigin(req, res, next) {
  const allowed = new Set([siteOrigin(), ...(process.env.ALLOWED_ORIGINS || '').split(',').map(s => s.trim()).filter(Boolean)]);
  if (!isProduction) { allowed.add('http://localhost:5173'); allowed.add('http://localhost:3000'); }
  const origin = req.get('Origin');
  const unsafe = !['GET', 'HEAD', 'OPTIONS'].includes(req.method);
  if ((origin && !allowed.has(origin)) || (unsafe && req.get('Sec-Fetch-Site') === 'cross-site' && !allowed.has(origin))) {
    return res.status(403).json({ error: { code: 'ORIGIN_REJECTED', message: 'Request origin is not allowed.' } });
  }
  if (origin) {
    res.vary('Origin');
    res.set({ 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Credentials': 'true',
      'Access-Control-Allow-Methods': 'GET, POST, PATCH, DELETE, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization' });
  }
  if (req.method === 'OPTIONS') return res.sendStatus(204);
  next();
}

// Per-process protection for the current single-instance deployment. Use a shared store when scaling out.
export function rateLimit({ limit, windowMs }) {
  const clients = new Map();
  return (req, res, next) => {
    const now = Date.now();
    for (const [key, record] of clients) if (record.reset <= now) clients.delete(key);
    const key = req.ip;
    let record = clients.get(key);
    if (!record) {
      if (clients.size >= 10000) return res.status(503).json({ error: { message: 'Please try again shortly.' } });
      record = { count: 0, reset: now + windowMs }; clients.set(key, record);
    }
    if (++record.count > limit) {
      res.set('Retry-After', String(Math.ceil((record.reset - now) / 1000)));
      return res.status(429).json({ error: { code: 'RATE_LIMITED', message: 'Too many attempts. Please try again later.' } });
    }
    next();
  };
}

export const asyncRoute = handler => (req, res, next) => Promise.resolve().then(() => handler(req, res, next)).catch(next);

export function errorHandler(error, req, res, next) {
  if (res.headersSent) return next(error);
  const status = error.status || (error.code === 'LIMIT_FILE_SIZE' ? 413 : error.code?.startsWith('LIMIT_') ? 422 : 500);
  if (status >= 500) console.error('[Request failed]', error.code || error.name);
  if (status === 503) res.set('Retry-After', '30');
  res.status(status).json({ error: { code: error.code || 'REQUEST_FAILED',
    message: status >= 500 ? 'The service is temporarily unavailable. Please try again.' : error.message } });
}
