# SEO, loading and reliability improvements

Implemented 17 December 2026. The public layout, typography, colors, content, navigation, gallery and contact controls were retained. The application stylesheet was not changed. Default login credentials were removed from the admin page.

## Measured build/asset changes

| Item | Before | After |
| --- | --- | --- |
| Initial JavaScript | 864.30 KB / 263.10 KB gzip | About 321 KB / 99.25 KB gzip |
| Hero video | 8,464,680 bytes | 1,895,631 bytes |
| Admin UI code | Included in initial public bundle | Separate chunks loaded on admin routes |
| First public content | Empty root, then JS and API fetch | Existing React content in server-rendered HTML |
| Initial content/settings API calls | Home payload plus duplicate settings request | Embedded public data reused during hydration |

The JavaScript payload is approximately 63% smaller and the hero video approximately 78% smaller. These are build/asset measurements, not a claimed Lighthouse score or production load-time guarantee. The stylesheet remains approximately 111 KB / 20.5 KB gzip. Seven original photos now have responsive WebP derivatives with intrinsic dimensions; original files remain available.

## Implemented fixes

- Server rendering, per-page initial title/description/canonical/social tags, consistent configured origin, JSON-LD derived from editable business settings, hero-poster preload, and page-specific client metadata.
- Dynamic sitemap from active services, absolute sitemap reference, real 404 responses for missing pages/services/assets, admin noindex, and page-host canonical redirects.
- Lazy admin imports, response compression, cache headers, shared public data, short server-side content caching with admin invalidation, responsive image selection, deferred video with reduced-motion/data-saving support and offscreen pausing.
- Mandatory secure production authentication configuration, timing-safe signature/password comparisons, required token expiry, shorter sessions, no token returned to client JavaScript, origin restrictions, security headers and request throttling.
- SQL field allowlists and value validation, rejected asynchronous errors routed through Express's error handler, explicit database failures instead of silent RAM persistence, serialized DB initialization, readiness endpoint, and upload decoding/re-encoding.
- Durable MySQL media storage and import of available legacy raster uploads. New images retain the existing `/uploads/...` URL shape.
- Patched dependencies, npm lockfile standardization, supported Node runtime declaration, removal of viewport zoom restriction, service loading/error handling and maintained setup/deployment documentation.

## Verification

- Browser and SSR production builds pass under Node 22.
- Automated tests cover rendered public HTML, canonical metadata, 404s, publication-sensitive sitemap, anonymous admin rejection, malicious field rejection, cross-origin rejection, invalid-image rejection, successful normalized-image serving, safe JSON serialization, required database persistence, session tampering/expiry, and throttling.
- Browser verification: desktop homepage; mobile homepage/gallery/contact; gallery filters and lightbox; mobile menu; lazy-loaded admin login. No console errors or warnings on the tested screens, no broken loaded gallery images, and no horizontal overflow in the mobile gallery check. Hydration completed without reported mismatch errors.
- Dependency audit reports zero known vulnerabilities after compatible updates.
- No production account settings, credentials, records or hosting plans were changed. Tests used disposable local data; no live MySQL integration or hosted performance score is claimed.

## Deployment requirements

Follow [DEPLOYMENT.md](DEPLOYMENT.md) before deploying. Production now requires your own credentials, a unique signing secret, a database and an HTTPS `SITE_URL`. Use `npm ci`, `npm run build`, and `npm start` with Node 22.12+ or Node 24. Deploy both build outputs through the Node service.

Render's free-service sleep/robots behavior, Search Console verification/submission, Google Business Profile updates, Aiven billing/backups, and migration of files that exist only on the old host remain account/hosting work. The code cannot override those platform settings or recover files already lost. For growing galleries or multiple app instances, introduce pagination and a shared cache/rate-limit store when needed; this implementation preserves the current gallery experience.
