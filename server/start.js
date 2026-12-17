process.env.NODE_ENV = 'production';
// Load configuration before modules that read authentication settings.
await import('dotenv/config');
const { validateConfig } = await import('./config.js');
validateConfig();
const { getDb } = await import('./db.js');
const { migrateLegacyMedia } = await import('./media.js');
await getDb();
await migrateLegacyMedia();
const { createApp } = await import('./index.js');
const app = await createApp();
app.listen(Number(process.env.PORT || 3000), '0.0.0.0');
