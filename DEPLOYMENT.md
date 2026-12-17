# Deployment and verification

The public design is unchanged. Express now renders the existing React pages and embeds their public data, canonical URL, social metadata, and business schema into the initial HTML. The browser hydrates that output. Deploy this as a Node web service, not as the `dist/public` folder alone.

## Required configuration

Use Node 22.12+ (Node 22 is selected in `.nvmrc`) or Node 24. Install using `npm ci`, build using `npm run build`, and start using `npm start`. The build emits both `dist/public` and `dist/server`. npm/package-lock.json is the supported package manager/lockfile.

Set these variables in the hosting dashboard before deploying:

| Variable | Value |
| --- | --- |
| NODE_ENV | `production` |
| SITE_URL | Your preferred HTTPS origin, e.g. `https://pavi-studio-design.onrender.com`, without a path |
| DATABASE_URL | Your existing MySQL connection URI, with the host's required TLS configuration |
| ADMIN_USERNAME | Your chosen administrator username |
| ADMIN_PASSWORD | A unique strong password, at least 12 characters; no default password is accepted |
| SESSION_SECRET | A newly generated random secret, at least 32 characters |
| PORT | Use the port supplied by your hosting platform |
| TRUST_PROXY_HOPS | Configure only for your verified reverse-proxy topology; do not enable arbitrary proxy trust |

Generate a session secret locally with `node -e "console.log(require('node:crypto').randomBytes(48).toString('hex'))"`. Store it only in your environment/secret manager. Changing the signing secret invalidates old sessions. A legacy `JWT_SECRET` takes precedence over `SESSION_SECRET`; remove it or rotate it as well. Production startup intentionally fails for missing database/HTTPS URL/secure authentication configuration. Existing `.env` files are not rewritten by these changes.

The application uses same-origin cookies. Keep `ALLOWED_ORIGINS` empty for the combined deployment. A genuinely separate frontend requires deliberate cookie/proxy configuration; enabling arbitrary CORS is not supported.

## Persistence and uploads

- Missing or failing database operations return errors; production never silently saves to RAM.
- Initialization is serialized. Startup creates missing tables and seeds empty content tables as before, plus a `media` table for image bytes. The database user needs those table-creation permissions during initialization.
- New JPG/PNG/WebP/AVIF uploads are decoded, resized without enlarging, stripped of metadata and re-encoded as WebP. SVG/HTML uploads are rejected. Media bytes live in MySQL, so successful uploads survive web-service redeploys. Monitor database storage usage and keep backups; image storage counts against the database plan.
- Startup imports valid legacy JPG/PNG/WebP/AVIF files present in `uploads/` into MySQL while retaining their URLs. Existing files already lost from a previous ephemeral host cannot be recovered by this code. Export any remaining runtime-only files from the old service before redeploying and include them in the migration. Legacy SVG uploads must be reviewed and converted separately.
- `/api/health` checks process liveness. `/api/ready` checks the database; use it for deployment readiness.
- Per-IP throttles protect login, enquiries and uploads on a single instance. Configure trusted proxy hops correctly, and use a shared rate-limit store if deploying multiple instances.

## Performance and SEO

- Admin UI dependencies are lazy-loaded. Public pages reuse server-provided data and share settings rather than making duplicate initial requests.
- Content reads are cached for up to 30 seconds per process. Successful admin changes invalidate that process's cache immediately. Other instances, if added later, can take up to 30 seconds to reflect changes. An already open browser page keeps its loaded data until refresh.
- Static photos have generated responsive WebP variants with dimensions. Run `node scripts/optimize-images.mjs` after replacing photos; it also runs during builds. Preserve original images for editing.
- `aari_video-optimized.mp4` preserves the existing 10-second scene and is committed as a ready-to-serve asset. Video starts after the initial poster/text paint and is skipped for reduced-motion/data-saving preferences. Regenerate only when the source changes with `node scripts/optimize-video.mjs`.
- Responses use compression; hashed JavaScript/CSS and generated media support caching.
- `/sitemap.xml` comes from the active services and configured `SITE_URL`. `/robots.txt` points to its absolute URL. These are server endpoints, not static files.
- Missing pages/services return 404. Admin responses carry noindex. The robots file allows crawlers to see the admin noindex directive; authentication protects the API.
- The preferred domain redirects alternate hosts for page requests. A custom-domain change requires updating `SITE_URL` and verifying DNS/TLS in the hosting dashboard.

## External steps still required

Render's free web service sleep and automatic robots response are host behavior that application code cannot override. Use an always-on compute plan for this combined SSR deployment. A static/CDN architecture would require a separate publishing workflow; uploading only `dist/public` is not sufficient. See [Render limitations](https://render.com/docs/free).

Verify ownership in Google Search Console, submit the sitemap, and inspect the homepage plus key service/class pages. Set up or update the business's Google Business Profile with accurate contact details and hours. These account changes are not performed by the application. See [Google Search Console guidance](https://developers.google.com/search/docs/monitor-debug/search-console-start). Indexing and ranking are not guaranteed by deploying the fixes.

Confirm the actual Aiven plan/trial and backup coverage in the account. No hosting plan, billing, credentials, or production data was changed during implementation.

## Local verification

Run `npm run build`, then `npm test`, then `npm audit`. Tests use explicit disposable in-memory data and never connect to the configured production database. They cover server-rendered pages, real 404s, sitemap changes, origin checks, upload decoding, session validation, and failure on unavailable persistence.

For a disposable visual preview without MySQL, set `NODE_ENV=development`, clear `DATABASE_URL`, set `ALLOW_MEMORY_STORE=true`, choose your own admin password, and run `npm run dev`. Demo state disappears when the server stops and is never enabled in production.
