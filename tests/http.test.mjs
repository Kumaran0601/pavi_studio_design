import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import fs from 'node:fs/promises';
Object.assign(process.env, { NODE_ENV: 'test', DATABASE_URL: '', ALLOW_MEMORY_STORE: 'true',
  ADMIN_USERNAME: 'audit-admin', ADMIN_PASSWORD: 'test-only-password-strong', JWT_SECRET: '',
  SESSION_SECRET: 'test-only-secret-with-at-least-32-characters', SITE_URL: 'http://localhost:3000',
  TRUST_PROXY_HOPS: '', ALLOWED_ORIGINS: '' });
const { createApp } = await import('../server/index.js');
const { renderDocument } = await import('../server/seo.js');
const { getPublicData } = await import('../server/rest.js');
let server; let origin; let cookie;
before(async () => {
  const app = await createApp({ development: false });
  await new Promise(resolve => { server = app.listen(0, '127.0.0.1', resolve); });
  origin = `http://127.0.0.1:${server.address().port}`;
  const response = await fetch(origin + '/api/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: 'audit-admin', password: process.env.ADMIN_PASSWORD }) });
  assert.equal(response.status, 200);
  cookie = response.headers.get('set-cookie').split(';')[0];
  assert.match(response.headers.get('set-cookie'), /HttpOnly/);
  assert.equal((await response.json()).data.token, undefined);
});
after(async () => { server?.closeAllConnections(); await new Promise(resolve => server ? server.close(resolve) : resolve()); });

test('public HTML contains real content, one canonical and route-specific social metadata before JavaScript', async () => {
  for (const route of ['/', '/about', '/services', '/services/bridal-blouse', '/classes', '/materials', '/gallery', '/contact']) {
    const response = await fetch(origin + route);
    assert.equal(response.status, 200, route);
    const html = await response.text();
    assert.match(html, /<h1[ >]/, route);
    assert.equal((html.match(/rel="canonical"/g) || []).length, 1);
    assert.match(html, /id="public-data"/);
    assert.doesNotMatch(html, /Preparing the studio experience/);
    assert.doesNotMatch(html, /<!--app-html-->|<!--page-head-->/);
    assert.ok(html.includes(`href="http://localhost:3000${route}"`));
    assert.match(html, /property="og:image" content="http/);
  }
  const html = await (await fetch(origin + '/')).text();
  assert.doesNotMatch(html, /<source[^>]*aari_video/);
  assert.match(html, /preload="none"/);
  assert.match(html, /srcSet=/);
});

test('unknown pages and assets return real 404s; admin carries noindex without public data', async () => {
  for (const route of ['/does-not-exist', '/services/no-such-service', '/images/no-such.jpg', '/assets/missing.js', '/uploads/missing.png']) {
    assert.equal((await fetch(origin + route)).status, 404, route);
  }
  const response = await fetch(origin + '/admin/login');
  assert.equal(response.headers.get('x-robots-tag'), 'noindex');
  assert.doesNotMatch(await response.text(), /admin123|application\/ld\+json/);
});

test('sitemap uses configured origin and follows service publication changes', async () => {
  const before = await (await fetch(origin + '/sitemap.xml', { headers: { 'X-Forwarded-Proto': 'https', Host: 'untrusted.example' } })).text();
  assert.match(before, /http:\/\/localhost:3000\/services\/saree-drape/);
  assert.doesNotMatch(before, /untrusted.example/);
  const create = await fetch(origin + '/api/admin/services', { method: 'POST', headers: { Cookie: cookie, 'Content-Type': 'application/json' },
    body: JSON.stringify({ slug: 'audit-service', title: 'Audit Service', shortDescription: 'Test description' }) });
  assert.equal(create.status, 201);
  const { data } = await create.json();
  assert.match(await (await fetch(origin + '/sitemap.xml')).text(), /\/services\/audit-service/);
  assert.equal((await fetch(origin + `/api/admin/services/${data.id}`, { method: 'PATCH', headers: { Cookie: cookie, 'Content-Type': 'application/json' }, body: JSON.stringify({ isActive: false }) })).status, 200);
  assert.doesNotMatch(await (await fetch(origin + '/sitemap.xml')).text(), /\/services\/audit-service/);
});

test('admin APIs reject anonymous access, arbitrary fields, and cross-origin writes', async () => {
  assert.equal((await fetch(origin + '/api/admin/dashboard')).status, 401);
  const headers = { Cookie: cookie, 'Content-Type': 'application/json' };
  assert.equal((await fetch(origin + '/api/admin/services/1', { method: 'PATCH', headers, body: '{"title = NULL --":"x"}' })).status, 422);
  assert.equal((await fetch(origin + '/api/admin/services/1', { method: 'PATCH', headers: { ...headers, Origin: 'https://evil.example' }, body: '{"title":"test"}' })).status, 403);
  assert.equal((await fetch(origin + '/api/ready')).status, 503);
});

test('uploads decode and re-encode images, reject disguised SVG, and serve normalized media', async () => {
  const bad = new FormData(); bad.set('file', new Blob(['<svg onload="alert(1)"></svg>'], { type: 'image/png' }), 'photo.png');
  assert.equal((await fetch(origin + '/api/admin/media', { method: 'POST', headers: { Cookie: cookie }, body: bad })).status, 422);
  const input = await sharp({ create: { width: 20, height: 20, channels: 3, background: '#72002f' } }).png().toBuffer();
  const body = new FormData(); body.set('file', new Blob([input], { type: 'image/png' }), 'untrusted.html');
  const response = await fetch(origin + '/api/admin/media', { method: 'POST', headers: { Cookie: cookie }, body });
  assert.equal(response.status, 201);
  const { data } = await response.json();
  assert.match(data.publicUrl, /^\/uploads\/[\w-]+\.webp$/);
  const media = await fetch(origin + data.publicUrl);
  assert.equal(media.status, 200); assert.equal(media.headers.get('content-type'), 'image/webp');
  assert.equal((await sharp(Buffer.from(await media.arrayBuffer())).metadata()).format, 'webp');
});

test('HTML serialization escapes stored markup and script terminators', async () => {
  const data = structuredClone(await getPublicData());
  data.settings.businessName = '</script><script>alert(1)</script>$&';
  const template = await fs.readFile('dist/public/index.html', 'utf8');
  const output = renderDocument(template, '/', data, '<h1>Test</h1>');
  assert.doesNotMatch(output, /<script>alert\(1\)<\/script>/);
  assert.match(output, /\\u003c/);
  assert.match(output, /<h1>Test<\/h1>/);
});
