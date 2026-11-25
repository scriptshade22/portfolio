'use client';

import { useEffect, useRef } from 'react';
import styles from './aurey-preview.module.css';

type Props = {
  poster: string;
  loop: string | null;
};

export function AureyPreview({ poster, loop }: Props) {
  const ref = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const video = ref.current;
    if (!video || !loop || !('IntersectionObserver' in window)) return;

    const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
    let inView = false;
    let attempt = 0;

    // Removing the source also restores the poster after playback has started.
    function restorePoster(element: HTMLVideoElement) {
      if (element.hasAttribute('src')) {
        element.removeAttribute('src');
        element.load();
      }
    }

    const update = () => {
      const current = ++attempt;
      if (preference.matches) {
        restorePoster(video);
      } else if (!inView || document.hidden) {
        video.pause();
      } else {
        if (!video.hasAttribute('src')) video.src = loop;
        void video.play().catch(() => {
          if (attempt === current) restorePoster(video);
        });
      }
    };

    const observer = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting && entry.intersectionRatio >= 0.1;
      update();
    }, { threshold: [0, 0.1] });
    observer.observe(video);
    preference.addEventListener('change', update);
    document.addEventListener('visibilitychange', update);
    return () => {
      attempt++;
      observer.disconnect();
      preference.removeEventListener('change', update);
      document.removeEventListener('visibilitychange', update);
      restorePoster(video);
    };
  }, [loop]);

  return (
    <video
      ref={ref}
      className={styles.preview}
      width={1128}
      height={640}
      poster={poster}
      preload="none"
      muted
      playsInline
      loop
      aria-label="Aurey.app landing page showing the mascot beside the reflection interface"
    />
  );
}
