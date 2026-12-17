import { build } from 'vite';
import { optimizeImages } from './optimize-images.mjs';
import path from 'node:path';

await optimizeImages();
await build();
await build({ build: { ssr: path.resolve('client/src/entry-server.jsx'), outDir: path.resolve('dist/server'), copyPublicDir: false, emptyOutDir: true } });
