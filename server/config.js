import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const isProduction = process.env.NODE_ENV === 'production';
export const demoMode = !isProduction && process.env.ALLOW_MEMORY_STORE === 'true';

export function siteOrigin() {
  const url = new URL(process.env.SITE_URL || 'http://localhost:3000');
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password || url.pathname !== '/' || url.search || url.hash) {
    throw new Error('SITE_URL must be an origin, without credentials, path, query, or fragment.');
  }
  return url.origin;
}

export function validateConfig() {
  const origin = siteOrigin();
  if (!isProduction) return;
  const secret = process.env.JWT_SECRET || process.env.SESSION_SECRET;
  if (!secret || secret.length < 32 || secret.startsWith('replace-') || secret === 'pavi-designer-studio-secret-key-32chars') {
    throw new Error('Production requires a unique SESSION_SECRET of at least 32 characters.');
  }
  if (!process.env.ADMIN_USERNAME || !process.env.ADMIN_PASSWORD || process.env.ADMIN_PASSWORD.startsWith('replace-') || process.env.ADMIN_PASSWORD.length < 12 || process.env.ADMIN_PASSWORD === 'admin123') {
    throw new Error('Production requires ADMIN_USERNAME and a strong ADMIN_PASSWORD (at least 12 characters).');
  }
  if (!process.env.DATABASE_URL) throw new Error('Production requires DATABASE_URL; in-memory writes are disabled.');
  if (!process.env.SITE_URL || !origin.startsWith('https://')) throw new Error('Production requires an HTTPS SITE_URL.');
}
