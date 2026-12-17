# Setup guide

Use the maintained [deployment and setup guide](DEPLOYMENT.md) and `.env.example`.

The previous instructions for default admin credentials, automatic in-memory fallback and pnpm are superseded. Use npm with package-lock.json and Node 22.12+ or Node 24. Set your own authentication credentials and MySQL connection. Production startup requires an HTTPS SITE_URL and durable database access.

For local MySQL, create an empty database and set DATABASE_URL to its connection URI. The application initializes its tables on startup. Do not use a production connection for disposable previews or tests.
