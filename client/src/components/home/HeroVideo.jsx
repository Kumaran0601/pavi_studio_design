import React, { useEffect, useRef, useState } from 'react';
import { optimizedImageUrl } from '../common/OptimizedImage';

export function HeroVideo({ poster }) {
  const video = useRef(null);
  const [play, setPlay] = useState(false);
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || navigator.connection?.saveData) return;
    // Paint the poster and text before competing for bandwidth with the decorative video.
    const start = () => setPlay(true);
    const idle = window.requestIdleCallback?.(start, { timeout: 2000 });
    const timer = idle == null ? window.setTimeout(start, 1000) : null;
    return () => { if (idle != null) window.cancelIdleCallback(idle); if (timer != null) clearTimeout(timer); };
  }, []);
  useEffect(() => {
    if (!play || !video.current) return;
    video.current.load();
    video.current.play().catch(() => {});
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) video.current?.play().catch(() => {});
      else video.current?.pause();
    });
    observer.observe(video.current);
    return () => observer.disconnect();
  }, [play]);
  return <video ref={video} className="hero-video" autoPlay={play} loop muted playsInline preload="none"
    poster={optimizedImageUrl(poster)} aria-hidden="true">
    {play && <source src="/images/aari_video-optimized.mp4" type="video/mp4" />}
  </video>;
}
