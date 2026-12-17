import crypto from 'node:crypto';
import { parse as parseCookieHeader } from 'cookie';

const SESSION_COOKIE = 'app_session_id';
const SECRET_KEY = process.env.JWT_SECRET || process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const ADMIN_USER = process.env.ADMIN_USERNAME || 'admin';
const ADMIN_PASS = process.env.ADMIN_PASSWORD;

function signToken(payload) {
  const data = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const signature = crypto.createHmac('sha256', SECRET_KEY).update(data).digest('base64url');
  return `${data}.${signature}`;
}

export function verifyToken(token) {
  if (!token || typeof token !== 'string' || token.length > 4096) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [data, signature] = parts;
  if (!/^[A-Za-z0-9_-]{43}$/.test(signature)) return null;
  const expectedSig = crypto.createHmac('sha256', SECRET_KEY).update(data).digest('base64url');
  if (signature.length !== expectedSig.length || !crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expectedSig))) return null;
  try {
    const payload = JSON.parse(Buffer.from(data, 'base64url').toString('utf-8'));
    if (!Number.isFinite(payload.exp) || Date.now() >= payload.exp || payload.role !== 'admin' || payload.username !== ADMIN_USER) return null;
    return payload;
  } catch {
    return null;
  }
}

export function authenticate(username, password) {
  if (ADMIN_PASS && username === ADMIN_USER && crypto.timingSafeEqual(crypto.createHash('sha256').update(password).digest(), crypto.createHash('sha256').update(ADMIN_PASS).digest())) {
    const expiresAt = Date.now() + 8 * 60 * 60 * 1000; // 8 hours
    const token = signToken({
      username,
      role: 'admin',
      name: 'Pavi Studio Administrator',
      exp: expiresAt,
    });
    return {
      token,
      user: {
        username,
        role: 'admin',
        name: 'Pavi Studio Administrator',
      },
    };
  }
  return null;
}

export function getSessionUser(req) {
  let token = null;
  // 1. Try cookie
  const cookieHeader = req.headers.cookie;
  if (cookieHeader) {
    const cookies = parseCookieHeader(cookieHeader);
    token = cookies[SESSION_COOKIE];
  }
  // 2. Try Authorization header
  if (!token && req.headers.authorization && req.headers.authorization.startsWith('Bearer ')) {
    token = req.headers.authorization.slice(7).trim();
  }
  return verifyToken(token);
}

export function requireAdmin(req, res, next) {
  const user = getSessionUser(req);
  if (!user || user.role !== 'admin') {
    return res.status(401).json({
      error: { code: 'UNAUTHORIZED', message: 'Admin sign-in required.' },
    });
  }
  req.adminUser = user;
  next();
}

export { SESSION_COOKIE };
