# Pavi Designer Studio

React 19, Vite, Express and MySQL studio website with a protected content-management workspace.

Public pages are server rendered using the existing React design. The application includes dynamic SEO metadata and sitemap, responsive images, a deferred optimized hero video, durable MySQL image uploads, and lazy-loaded admin screens.

Use Node 22.12+ or Node 24 and npm. See [DEPLOYMENT.md](DEPLOYMENT.md) for required environment variables, migration notes and hosting setup.

```sh
npm ci
npm run build
npm test
npm start
```

For development, copy `.env.example` to `.env`, set your own database and admin credentials, then run `npm run dev`. There is no built-in admin password. In-memory previews require explicit opt-in outside production.

The original findings are in [PROJECT_SEO_AUDIT.md](PROJECT_SEO_AUDIT.md); the implemented behavior and remaining hosting/account steps are documented in [DEPLOYMENT.md](DEPLOYMENT.md).
