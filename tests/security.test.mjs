import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';

Object.assign(process.env, { NODE_ENV: 'production', DATABASE_URL: '', ALLOW_MEMORY_STORE: 'false',
  ADMIN_USERNAME: 'audit-admin', ADMIN_PASSWORD: 'test-only-password-strong',
  JWT_SECRET: '', SESSION_SECRET: 'test-only-secret-with-at-least-32-characters', SITE_URL: 'https://studio.example' });
const { validateFields } = await import('../server/validation.js');
const { authenticate, verifyToken } = await import('../server/auth.js');
const { withDb } = await import('../server/db.js');
const { validateConfig } = await import('../server/config.js');
const { rateLimit } = await import('../server/security.js');

test('failed persistence cannot report success or run a write without a database', async () => {
  let wrote = false;
  await assert.rejects(withDb(() => { wrote = true; }, null), { code: 'DATABASE_UNAVAILABLE', status: 503 });
  assert.equal(wrote, false);
  assert.throws(validateConfig, /DATABASE_URL/);
});

test('SQL identifiers and value types are restricted for each editable resource', () => {
  for (const type of ['services', 'materials', 'gallery', 'courses', 'settings']) {
    assert.throws(() => validateFields(type, { 'title = NULL WHERE 1=1 --': 'x' }), /Unsupported field/);
    assert.throws(() => validateFields(type, { id: 1 }), /Unsupported field/);
  }
  assert.deepEqual(validateFields('services', { isActive: false, sortOrder: '4', slug: 'new-service' }), { isActive: 0, sortOrder: 4, slug: 'new-service' });
  assert.throws(() => validateFields('services', { imageUrl: 'javascript:alert(1)' }), /HTTPS/);
  assert.throws(() => validateFields('services', { slug: '../outside' }), /slug/);
  assert.throws(() => validateFields('services', { isActive: 'false' }), /boolean/);
});

test('sessions reject wrong passwords, tampering, missing expiry and expired tokens', () => {
  assert.equal(authenticate('audit-admin', 'admin123'), null);
  const result = authenticate('audit-admin', process.env.ADMIN_PASSWORD);
  assert.equal(verifyToken(result.token).role, 'admin');
  assert.equal(verifyToken(result.token + 'x'), null);
  const sign = payload => {
    const data = Buffer.from(JSON.stringify(payload)).toString('base64url');
    return data + '.' + crypto.createHmac('sha256', process.env.SESSION_SECRET).update(data).digest('base64url');
  };
  assert.equal(verifyToken(sign({ username: 'audit-admin', role: 'admin' })), null);
  assert.equal(verifyToken(sign({ username: 'audit-admin', role: 'admin', exp: 1 })), null);
  assert.equal(verifyToken('data.' + 'é'.repeat(43)), null);
});

test('rate limit produces retry-after after the configured attempt count', () => {
  const limiter = rateLimit({ limit: 2, windowMs: 60000 });
  let allowed = 0; let status; const headers = {};
  const response = { set: (k, v) => { headers[k] = v; }, status: code => { status = code; return response; }, json: () => {} };
  for (let i = 0; i < 3; i++) limiter({ ip: 'test-client' }, response, () => allowed++);
  assert.equal(allowed, 2); assert.equal(status, 429); assert.equal(headers['Retry-After'], '60');
});
