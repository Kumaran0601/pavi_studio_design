import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import sharp from 'sharp';

export async function optimizeImages() {
  const root = path.resolve('client/public/images');
  const directory = path.join(root, 'optimized');
  await fs.mkdir(directory, { recursive: true });
  const manifest = {};
  for (const filename of await fs.readdir(root)) {
    if (!/\.(jpg|jpeg|png)$/i.test(filename)) continue;
    const input = await fs.readFile(path.join(root, filename));
    const hash = crypto.createHash('sha256').update(input).digest('hex').slice(0, 10);
    const metadata = await sharp(input).metadata();
    const variants = [];
    for (const width of [...new Set([480, 960, 1600].map(w => Math.min(w, metadata.width)))]) {
      const name = `${path.parse(filename).name}-${hash}-${width}.webp`;
      const output = path.join(directory, name);
      try { await fs.access(output); } catch {
        await sharp(input).rotate().resize({ width, withoutEnlargement: true }).webp({ quality: 85 }).toFile(output);
      }
      variants.push({ src: `/images/optimized/${name}`, width });
    }
    manifest[`/images/${filename}`] = { width: metadata.width, height: metadata.height, variants };
  }
  await fs.writeFile('client/src/data/image-manifest.json', JSON.stringify(manifest, null, 2) + '\n');
  console.log(`Prepared responsive WebP variants for ${Object.keys(manifest).length} photos.`);
}

if (process.argv[1]?.endsWith('optimize-images.mjs')) await optimizeImages();
