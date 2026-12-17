import React from 'react';
import manifest from '../../data/image-manifest.json';

export function optimizedImageUrl(src) {
  return manifest[src]?.variants.at(-1)?.src || src;
}

export function OptimizedImage({ src, alt, sizes = '(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 40vw', loading = 'lazy', ...props }) {
  const image = manifest[src];
  return <img src={optimizedImageUrl(src)} alt={alt} loading={loading} decoding="async"
    width={image?.width} height={image?.height}
    srcSet={image?.variants.map(v => `${v.src} ${v.width}w`).join(', ')} sizes={image ? sizes : undefined}
    {...props} />;
}
