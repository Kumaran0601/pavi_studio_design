import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import multer from 'multer';
import { withDb } from './db.js';
import { demoMode, projectRoot } from './config.js';
import { invalid } from './validation.js';

const demoMedia = new Map();
export const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024, files: 1, fields: 2, parts: 3 },
  fileFilter: (_req, file, cb) => cb(null, ['image/jpeg', 'image/png', 'image/webp', 'image/avif'].includes(file.mimetype)),
});

export async function saveMedia(file) {
  if (!file) throw invalid('Choose a JPG, PNG, WebP, or AVIF image. SVG uploads are not supported.');
  let content;
  try {
    const input = sharp(file.buffer, { limitInputPixels: 40000000, animated: false });
    const metadata = await input.metadata();
    if (!['jpeg', 'png', 'webp', 'avif', 'heif'].includes(metadata.format)) throw new Error('Unsupported image');
    content = await input.rotate().resize({ width: 1920, height: 1920, fit: 'inside', withoutEnlargement: true }).webp({ quality: 85 }).toBuffer();
  } catch { throw invalid('The file is not a supported, valid image.'); }
  const filename = `${crypto.randomUUID()}.webp`;
  const mimeType = 'image/webp';
  await withDb(db => db.query('INSERT INTO media (filename, mimeType, content) VALUES (?, ?, ?)', [filename, mimeType, content]), null);
  if (demoMode && !process.env.DATABASE_URL) demoMedia.set(filename, { mimeType, content });
  return { publicUrl: `/uploads/${filename}`, filename, fileSizeBytes: content.length };
}

export async function serveMedia(req, res, next) {
  const filename = req.params.filename;
  if (!/^[a-zA-Z0-9_-]+\.(webp|png|jpe?g|avif)$/.test(filename)) return res.sendStatus(404);
  const media = await withDb(async db => {
    const [rows] = await db.query('SELECT mimeType, content FROM media WHERE filename = ?', [filename]);
    return rows[0];
  }, demoMedia.get(filename));
  if (!media) return next();
  res.set('Cache-Control', 'public, max-age=31536000, immutable').type(media.mimeType).send(media.content);
}

// Preserve the URLs of legacy uploads that are present in this deployment.
export async function migrateLegacyMedia() {
  if (demoMode && !process.env.DATABASE_URL) return;
  const directory = path.join(projectRoot, 'uploads');
  const files = await fs.readdir(directory).catch(error => { if (error.code === 'ENOENT') return []; throw error; });
  for (const filename of files) {
    if (!/^[a-zA-Z0-9_-]+\.(webp|png|jpe?g|avif)$/.test(filename)) continue;
    const exists = await withDb(async db => (await db.query('SELECT filename FROM media WHERE filename = ?', [filename]))[0].length, false);
    if (exists) continue;
    const file = path.join(directory, filename);
    if ((await fs.stat(file)).size > 10 * 1024 * 1024) continue;
    const content = await fs.readFile(file);
    const { format } = await sharp(content, { limitInputPixels: 40000000 }).metadata();
    const mimeType = { jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', avif: 'image/avif', heif: 'image/avif' }[format];
    if (!mimeType) continue;
    await withDb(db => db.query('INSERT IGNORE INTO media (filename, mimeType, content) VALUES (?, ?, ?)', [filename, mimeType, content]), null);
  }
}
