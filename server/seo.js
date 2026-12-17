import { pageMetadata } from '../shared/seo.js';
import { siteOrigin } from './config.js';
import { createRequire } from 'node:module';

const imageManifest = createRequire(import.meta.url)('../client/src/data/image-manifest.json');

export const escapeHtml = value => String(value).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const safeJson = value => JSON.stringify(value).replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/&/g, '\\u0026').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');

export function routeMetadata(pathname, data) {
  const service = data?.services?.find(item => `/services/${item.slug}` === pathname);
  const admin = pathname === '/admin' || pathname.startsWith('/admin/');
  const meta = pageMetadata[pathname] || (service && {
    title: `${service.title} | Pavi Designer Studio`, description: service.shortDescription,
  });
  return {
    ...(meta || { title: admin ? 'Studio Admin | Pavi Designer Studio' : 'Page not found | Pavi Designer Studio',
      description: admin ? 'Secure administrative workspace for Pavi Designer Studio.' : 'The page you requested could not be found.' }),
    image: service?.imageUrl || data?.settings?.heroImageUrl || '/images/bridal-blouse_3987d927.jpg',
    noindex: admin || !meta,
    status: meta || admin ? 200 : 404,
  };
}

export function buildSitemap(data) {
  const paths = [...new Set([...Object.keys(pageMetadata), ...data.services.map(s => `/services/${s.slug}`)])];
  return `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${paths.map(p => `<url><loc>${escapeHtml(siteOrigin() + p)}</loc></url>`).join('')}</urlset>`;
}

export function renderDocument(template, pathname, data, appHtml = '') {
  const origin = siteOrigin();
  const meta = routeMetadata(pathname, data);
  const canonical = origin + pathname;
  const image = new URL(meta.image, origin).href;
  const settings = data?.settings;
  const poster = imageManifest[meta.image]?.variants.at(-1)?.src || meta.image;
  const structured = settings ? {
    '@context': 'https://schema.org', '@type': 'LocalBusiness', '@id': origin + '/#business',
    name: settings.businessName, url: origin + '/', image, telephone: settings.phones,
    address: { '@type': 'PostalAddress', streetAddress: settings.addressLines?.join(', ') }, sameAs: settings.instagramUrl ? [settings.instagramUrl] : [],
  } : null;
  const head = `<title>${escapeHtml(meta.title)}</title>
    <meta name="site-url" content="${escapeHtml(origin)}" />
    <meta name="description" content="${escapeHtml(meta.description)}" />
    <meta name="robots" content="${meta.noindex ? 'noindex, follow' : 'index, follow, max-image-preview:large'}" />
    <link rel="canonical" href="${escapeHtml(canonical)}" />
    ${pathname === '/' ? `<link rel="preload" as="image" href="${escapeHtml(poster)}" fetchpriority="high" />` : ''}
    <meta property="og:type" content="website" />
    <meta property="og:locale" content="en_IN" />
    <meta property="og:title" content="${escapeHtml(meta.title)}" />
    <meta property="og:description" content="${escapeHtml(meta.description)}" />
    <meta property="og:url" content="${escapeHtml(canonical)}" />
    <meta property="og:image" content="${escapeHtml(image)}" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${escapeHtml(meta.title)}" />
    <meta name="twitter:description" content="${escapeHtml(meta.description)}" />
    <meta name="twitter:image" content="${escapeHtml(image)}" />
    ${structured ? `<script type="application/ld+json">${safeJson(structured)}</script>` : ''}`;
  return template.replace('<!--page-head-->', () => head).replace('<!--app-html-->', () => appHtml)
    .replace('<!--app-data-->', () => `<script id="public-data" type="application/json">${safeJson(data)}</script>`);
}
