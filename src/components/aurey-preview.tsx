'use client';

import Image from 'next/image';
import { useEffect, useRef } from 'react';
import styles from './aurey-preview.module.css';

const assets = '/assets/projects/aurey';

export function AureyPreview() {
  const sceneRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const scene = sceneRef.current;
    const video = videoRef.current;
    if (!scene || !video || !('IntersectionObserver' in window)) return;

    const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
    let inView = false;
    let attempt = 0;

    const restoreStill = () => {
      if (video.hasAttribute('src')) {
        video.removeAttribute('src');
        video.load();
      }
    };

    const update = () => {
      const current = ++attempt;
      if (preference.matches) {
        restoreStill();
      } else if (!inView || document.hidden) {
        video.pause();
      } else {
        if (!video.hasAttribute('src')) video.src = `${assets}/videos/aurey-hero-transparent.webm`;
        void video.play().catch(() => {
          if (attempt === current) restoreStill();
        });
      }
    };

    const observer = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting && entry.intersectionRatio >= 0.1;
      update();
    }, { threshold: [0, 0.1] });
    observer.observe(scene);
    preference.addEventListener('change', update);
    document.addEventListener('visibilitychange', update);
    return () => {
      ++attempt;
      observer.disconnect();
      preference.removeEventListener('change', update);
      document.removeEventListener('visibilitychange', update);
      video.pause();
    };
  }, []);

  return (
    <div className={styles.preview}>
      <div className={styles.scene} ref={sceneRef}>
        <Image
          className={styles.landing}
          src={`${assets}/images/landing-no-hero.png`}
          width={1121}
          height={639}
          alt="Aurey.app landing page with Aurey facing the mirror beside the reflection prompt"
          unoptimized
        />
        <video
          className={styles.mascot}
          ref={videoRef}
          width={1920}
          height={1080}
          poster={`${assets}/images/mascot-rest.webp`}
          preload="none"
          muted
          playsInline
          loop
          aria-hidden="true"
        />
      </div>
    </div>
  );
}
