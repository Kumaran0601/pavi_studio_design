import { useEffect } from 'react';
import { defaultHeroImage } from '../data/constants';

export function usePageMeta(title, description, path, image, noindex = false) {
  useEffect(() => {
    document.title = title;
    const upsert = (selector, attributes, content) => {
      let el = document.head.querySelector(selector);
      if (!el) {
        el = document.createElement(selector.startsWith('link') ? 'link' : 'meta');
        document.head.appendChild(el);
      }
      Object.entries(attributes).forEach(([key, value]) => el.setAttribute(key, value));
      if ('content' in el) el.content = content;
    };

    upsert('meta[name="description"]', { name: 'description' }, description);
    upsert('meta[property="og:title"]', { property: 'og:title' }, title);
    upsert('meta[property="og:description"]', { property: 'og:description' }, description);
    upsert('meta[property="og:type"]', { property: 'og:type' }, 'website');

    const origin = document.querySelector('meta[name="site-url"]')?.content || window.location.origin;
    const canonical = `${origin}${path}`;
    const imgUrl = image ? new URL(image, origin).toString() : `${origin}${defaultHeroImage}`;
    upsert('meta[property="og:image"]', { property: 'og:image' }, imgUrl);
    upsert('meta[property="og:url"]', { property: 'og:url' }, canonical);

    upsert('meta[name="twitter:title"]', { name: 'twitter:title' }, title);
    upsert('meta[name="twitter:description"]', { name: 'twitter:description' }, description);
    upsert('meta[name="twitter:image"]', { name: 'twitter:image' }, imgUrl);
    upsert('meta[name="robots"]', { name: 'robots' }, noindex || path.startsWith('/admin') ? 'noindex, follow' : 'index, follow, max-image-preview:large');

    let link = document.head.querySelector('link[rel="canonical"]');
    if (!link) {
      link = document.createElement('link');
      link.rel = 'canonical';
      document.head.appendChild(link);
    }
    link.href = canonical;
  }, [title, description, path, image, noindex]);
}
