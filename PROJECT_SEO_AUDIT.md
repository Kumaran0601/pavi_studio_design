# Pavi Designer Studio: code and SEO audit

Implementation update: this is the original baseline audit. See [IMPLEMENTATION_NOTES.md](IMPLEMENTATION_NOTES.md) for completed fixes, validation, and remaining hosting/account tasks, and [DEPLOYMENT.md](DEPLOYMENT.md) before deploying.

Reviewed: 17 December 2026. Scope: current local React/Vite/Express/MySQL project, existing audit notes, accessible shared-chat context, and official hosting/Google documentation. Application source was not changed.

## Assessment

The project has useful SEO foundations: descriptive page titles, descriptions, semantic headings, clean router paths, image alt text, some lazy loading, LocalBusiness JSON-LD, and sitemap/robots endpoints. However, production security, durable storage, crawlability, and initial page performance need attention before investing heavily in search promotion.

The shared conversation describes Render hosting, an Aiven SQL database, slow initial loading, and absence from Google results. Its user messages were readable; the earlier assistant responses appeared as empty content regions, so their advice could not be fully reviewed. The local code is a combined frontend/backend deployment; the actual deployed revision and hosting settings are unverified.

## Highest-priority issues

| Priority | Finding and evidence | Impact and recommended action |
| --- | --- | --- |
| Critical if defaults are active | `server/auth.js:5-7` has fallback signing secret and admin credentials. `client/src/admin/AdminLoginPage.jsx:16-17` prepopulates the login, and the page displays demo credentials. | If production environment variables are missing, an outsider can gain admin access; the known signing secret also permits token forgery. Require explicit production secrets/passwords, fail startup when absent, remove demo credentials from the UI/logs, and rotate deployed defaults. Deployment exposure was not tested. |
| High | `server/db.js:191-199` silently returns fallback values on missing DB or query failure. `server/rest.js:188-203` then stores an enquiry in memory and returns 201. Admin writes follow the same pattern. | Customers and owners can receive success despite failed persistence. Data can disappear on process restart or become invisible when the database recovers. Permit in-memory demo mode only explicitly outside production; return failure for unsuccessful durable writes and expose DB readiness separately from process liveness. |
| High | `server/rest.js:24-41` stores uploads in local `uploads/`. | Runtime uploads can disappear on ephemeral hosting even when MySQL retains their URLs. Use durable object storage or a configured persistent disk. Files committed to the deployment are distinct from runtime uploads. |
| High | PATCH handlers interpolate request-body keys into SQL at `server/rest.js:339`, `398`, `457`, and `492`. | Values are parameterized, but SQL identifiers are not. Authenticated callers can inject SQL fragments or update unintended fields. Use explicit field allowlists, type validation, and fixed/escaped identifiers. |
| Medium | `server/index.js:40-45` reflects arbitrary origins while allowing credentials. Login and enquiry routes have no rate limiter. | Restrict CORS to configured frontend origins, add appropriate origin/CSRF protection for authenticated mutations, and throttle login/enquiry traffic. SameSite=Lax mitigates some cross-site cookie attacks, so reflected CORS alone does not establish universal exploitation. |
| Medium | Upload validation trusts supplied MIME type and preserves the original extension; SVG is accepted (`server/rest.js:24-43`). | MIME claims do not establish safe file contents. Validate actual image bytes, enforce matching safe extensions, remove or sanitize SVG, and serve uploads with suitable security headers or from an isolated media origin. |

## SEO and performance findings

1. **Hosting may block crawling during idle periods.** Render documents that free web services sleep after 15 idle minutes, take about a minute to wake, and return a disallow-all robots response while asleep without waking the service. This matches the reported loading symptom, but the actual plan is unverified. A custom domain alone does not remove this behavior. See [Render free-service limitations](https://render.com/docs/free).

2. **Public content depends on JavaScript and the API.** `client/index.html:41` contains an empty root. `client/src/App.jsx:26` fetches the full home payload on every initial route, and HomePage waits for it before rendering the main content. Route-specific metadata is applied by an effect in `usePageMeta.js`. Google can render JavaScript; this is not automatic exclusion from search. However, API/cold-start failures and delayed rendering add avoidable dependencies, and non-JavaScript preview bots receive generic metadata. Prerender or server-render public pages with their content and route metadata in the initial HTML. See [Google JavaScript SEO guidance](https://developers.google.com/search/docs/crawling-indexing/javascript/javascript-seo-basics).

3. **Sitemap generation has two inconsistent implementations.** `server/index.js:81-93` constructs origin from request protocol and host without proxy configuration; behind TLS termination this can advertise HTTP URLs. Use one validated canonical HTTPS `SITE_URL`. `client/public/sitemap.xml` uses relative locations and `robots.txt` a relative sitemap reference, which are unsuitable for the proposed static deployment. The Express routes currently take precedence in the combined deployment. Generate absolute canonical URLs for either deployment. Service paths are hardcoded, so added, renamed, or unpublished services are not reflected. Include active service URLs from the same content source. See [Google sitemap requirements](https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap).

4. **Missing pages return the SPA shell with HTTP 200.** `server/index.js:128-132` sends index.html for unknown frontend routes. `NotFoundPage.jsx:7` sets a canonical to `/404` without noindex; invalid service paths also show an error within a 200 page. Return actual 404 status for missing content. Ensure missing production image/assets also receive 404 rather than HTML. Keep API outage errors distinct from genuinely missing services.

5. **Admin pages have no noindex directive.** Robots disallow is not a reliable removal mechanism and prevents crawlers from seeing page-level directives. Add server-side `X-Robots-Tag: noindex` for admin pages and apply a consistent crawl/index policy. API authentication remains the security control.

6. **Canonical and social metadata need consistency.** `usePageMeta.js:22` uses whichever origin the visitor opened; this will not consolidate a custom domain and onrender alias. Use a configured preferred domain with redirects for aliases. Twitter tags remain the homepage values on all routes. Initial OG/Twitter images are relative SVG URLs. Provide route-specific initial metadata and absolute share-friendly JPEG/PNG URLs.

7. **Public users download admin code.** `App.jsx:22-23` eagerly imports admin components and their Ant Design dependencies. The measured build emits one **864.30 KB JavaScript file, 263.10 KB gzip**, plus **110.99 KB CSS, 20.50 KB gzip**. Lazy-load admin routes first; then evaluate route splitting for public pages. The previous audit's claim of separate React/vendor/icon/UI chunks does not describe the current build.

8. **Hero video is large.** `HomePage.jsx:58-67` autoplays `aari_video.mp4`, which is **8,464,680 bytes (8.46 MB)**. Use a compressed/resized short video and a fast poster, defer video where appropriate, and respect reduced-motion preferences. Several JPEGs are modest in size already; optimize based on measurements rather than converting everything blindly. Add responsive image sources and reserve image dimensions where missing. No live Core Web Vitals score was measured.

9. **Repeated and oversized data fetching.** `PublicShell.jsx:10` separately fetches settings already included in `/public/home`. Even a contact or admin route initiates the home request, including full gallery/materials. Share cached settings, fetch route-specific data, and paginate growing galleries. Prerendered public content should remain useful while an optional API wakes.

10. **Local-business data can diverge.** JSON-LD in `client/index.html:20-37` is hardcoded while visible contact settings are editable in MySQL. Generate both from one source. Add canonical URL, stable business identity, absolute image URL, and verified opening hours/location details. Validate using Google's Rich Results Test; do not invent reviews or ratings. See [LocalBusiness documentation](https://developers.google.com/search/docs/appearance/structured-data/local-business).

11. **Service detail loading is treated as not-found.** `ServiceDetailPage.jsx:11-22` immediately shows an error when data has not arrived. Handle loading and API errors first; show missing-service output only after a successful fetch establishes absence.

## Other engineering findings

- Build passed, but local Node **20.14.0** is below the build tool's reported requirement of **20.19+ or 22.12+**. Pin a currently supported compatible Node version in deployment and package configuration.
- `getDb()` exposes `pool` before connection/schema initialization finishes (`server/db.js:15-27`). Concurrent first requests can use it before tables exist. Initialization also catches errors internally, allowing the caller to mark it complete. Serialize initialization with a shared promise and propagate failures; preferably run schema migrations separately.
- Both package-lock.json and pnpm-lock.yaml exist. Pick one package manager/lockfile for reproducible deployment. No test or lint scripts are configured in package.json.
- A separate static frontend is not a drop-in deployment: `client/src/data/constants.js:1` fixes the API at `/api`; the Vite dev proxy is not a production proxy. Plan a same-origin reverse proxy or configurable API origin, restricted CORS, session-cookie behavior, and absolute media URLs.
- The viewport includes `maximum-scale=1`; remove zoom restrictions to improve accessibility.

## Recommended delivery order

**First: production safety and reliability.** Require secure auth configuration, make DB failures visible, move runtime images to durable storage, allowlist SQL update fields, validate uploads, and add abuse controls. Verify the actual Render compute tier and Aiven service plan.

**Next: crawlable and fast public pages.** For the smallest deployment change, retain Express on an always-on service and add prerendering or SSR. For a low-cost static architecture, prerender the brochure pages to a CDN/static host and keep the API separate; publish content updates through a rebuild or regeneration workflow. Merely moving this unchanged SPA to static hosting leaves its primary content dependent on the backend. Fix canonical HTTPS URLs, sitemap generation, real 404s, noindex rules, and route-specific metadata. Split admin code and optimize the hero video.

**Then: search setup and useful local content.** Verify the preferred URL/domain in Google Search Console; submit the corrected sitemap; inspect the homepage and key service/class URLs, including their rendered content; review the actual exclusion reasons. Establish or update the studio's Google Business Profile with accurate name, address, phone, hours, and photos. Develop helpful service content around Aari embroidery in Padi/Chennai, bridal blouse work, and Aari classes: authentic examples, process, lead times, class format, and FAQs. Avoid repetitive keyword pages. Track enquiries and search impressions/clicks. Search Console submission helps diagnosis/discovery but does not guarantee indexing or ranking. See [Google Search Console guidance](https://developers.google.com/search/docs/monitor-debug/search-console-start).

**Hosting/billing caveat:** The current Aiven documentation lists free tiers for selected products but does not list MySQL there; it lists MySQL under Developer tier. This project uses MySQL. Do not assume the existing database is indefinitely free: verify the exact plan, trial status, and estimated charges in the account. No account billing was accessed. See [Aiven service pricing](https://aiven.io/docs/platform/concepts/service-pricing).

## Verification and limits

- Production build: passed, with bundle-size and Node-version warnings above.
- Static review: source, route handling, metadata, API/storage/auth flow, asset sizes, and previous audit notes inspected.
- Live site/robots/sitemap requests: failed through available network paths; no uptime conclusion can be drawn.
- Local production server: started and was stopped after HTTP verification encountered connection timeouts. No HTTP assertions or test enquiry submission completed.
- Dependency security audit: could not complete because registry.npmjs.org DNS resolution failed. No vulnerability count is claimed.
- Search Console, Render/Aiven account configuration, production environment variables, DB connectivity/TLS, Google indexing status, and mobile performance remain unverified. No secrets were read, no production records were changed, and no login/security exploit was attempted.

Completion criteria for the implementation: durable writes fail clearly when DB is unavailable; uploaded images survive redeployment; public HTML includes meaningful content and unique metadata; sitemap uses preferred HTTPS URLs and active services; missing pages return 404; admin pages are not indexable; mobile performance is measured; and Search Console URL Inspection can read the key pages.
