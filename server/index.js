import 'dotenv/config';
import express from 'express';
import compression from 'compression';
import fs from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { registerRestRoutes, getPublicData } from './rest.js';
import { getDb } from './db.js';
import { projectRoot, isProduction, siteOrigin, validateConfig } from './config.js';
import { securityHeaders, corsAndOrigin, asyncRoute, errorHandler } from './security.js';
import { serveMedia, migrateLegacyMedia } from './media.js';
import { buildSitemap, renderDocument, routeMetadata } from './seo.js';

export async function createApp({ development = !isProduction } = {}) {
  const app = express();
  app.disable('x-powered-by');
  // Set only for a known reverse proxy. Never blindly trust client forwarding headers.
  if (process.env.TRUST_PROXY_HOPS) app.set('trust proxy', Number(process.env.TRUST_PROXY_HOPS));
  app.use(securityHeaders);
  app.use(compression());
  app.use(corsAndOrigin);
  app.use(express.json({ limit: '128kb' }));
  app.use(express.urlencoded({ limit: '128kb', extended: false, parameterLimit: 100 }));

  app.get('/uploads/:filename', asyncRoute(serveMedia));
  app.use('/uploads', (_req, res) => res.sendStatus(404));
  app.use('/images', express.static(path.join(projectRoot, 'client/public/images'), { maxAge: '1d', fallthrough: false }));

  app.use('/api', (_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
    next();
  });

  registerRestRoutes(app);
  app.use('/api', (_req, res) => res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Endpoint not found.' } }));
  app.get('/robots.txt', (_req, res) => res.type('text/plain').send(`User-agent: *
Allow: /
Disallow: /api/
Sitemap: ${siteOrigin()}/sitemap.xml
`));
  app.get('/sitemap.xml', asyncRoute(async (_req, res) => res.type('application/xml').send(buildSitemap(await getPublicData()))));

  let vite;
  let template;
  let render;
  if (development) {
    const { createServer } = await import('vite');
    vite = await createServer({ server: { middlewareMode: true }, appType: 'custom',
      root: path.join(projectRoot, 'client'), configFile: path.join(projectRoot, 'vite.config.js') });
    app.use(vite.middlewares);
    app.locals.close = () => vite.close();
  } else {
    const dist = path.join(projectRoot, 'dist/public');
    template = await fs.readFile(path.join(dist, 'index.html'), 'utf8');
    ({ render } = await import(pathToFileURL(path.join(projectRoot, 'dist/server/entry-server.js')).href));
    app.use('/assets', express.static(path.join(dist, 'assets'), { maxAge: '1y', immutable: true, fallthrough: false }));
  }

  app.get('*', asyncRoute(async (req, res) => {
    if (path.extname(req.path)) return res.sendStatus(404);
    const pathname = req.path.length > 1 ? req.path.replace(/\/+$/, '') : req.path;
    if (isProduction && (req.get('host') !== new URL(siteOrigin()).host || req.path !== pathname)) {
      return res.redirect(308, siteOrigin() + pathname + (req.url.includes('?') ? req.url.slice(req.url.indexOf('?')) : ''));
    }
    const admin = /^\/admin(\/|$)/.test(pathname);
    const data = admin ? null : await getPublicData();
    let source = template;
    let renderer = render;
    if (vite) {
      source = await vite.transformIndexHtml(req.originalUrl, await fs.readFile(path.join(projectRoot, 'client/index.html'), 'utf8'));
      renderer = (await vite.ssrLoadModule('/src/entry-server.jsx')).render;
    }
    const meta = routeMetadata(pathname, data);
    res.status(meta.status).type('html').set('Cache-Control', 'no-cache');
    if (meta.noindex) res.set('X-Robots-Tag', 'noindex');
    res.send(renderDocument(source, pathname, data, admin ? '' : renderer(req.originalUrl, data)));
  }));
  app.use(errorHandler);
  return app;
}

async function startServer() {
  validateConfig();
  await getDb();
  await migrateLegacyMedia();
  const app = await createApp();
  const port = Number(process.env.PORT || 3000);
  const server = app.listen(port, '0.0.0.0', () => console.log(`Pavi Designer Studio listening on port ${port}`));
  server.on('error', error => { console.error('[Server]', error.message); process.exitCode = 1; });
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  startServer().catch(error => {
    const cause = error.cause;
    const detail = cause ? ` (${[cause.code, cause.sqlMessage || cause.message].filter(Boolean).join(': ')})` : '';
    console.error('[Startup]', `${error.message}${detail}`);
    process.exitCode = 1;
  });
}
