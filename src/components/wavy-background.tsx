'use client';

import { useEffect, useRef } from 'react';

type Tile = {
  x: number;
  y: number;
  tone: number;
  across: number;
  diagonal: number;
  sway: number;
  weight: number;
  lift: number;
  pitch: number;
  roll: number;
};

type Mode = 'normal' | 'debug' | 'geometry';
const frameInterval = 1000 / 30;
const tones = ['#0b0c0f', '#0d0e11', '#0f1013', '#101115'];

function hexagon(radius: number) {
  const path = new Path2D();
  for (let i = 0; i < 6; i++) {
    const angle = (i - 0.5) * Math.PI / 3;
    const x = radius * Math.cos(angle);
    const y = radius * Math.sin(angle);
    if (i === 0) path.moveTo(x, y);
    else path.lineTo(x, y);
  }
  path.closePath();
  return path;
}

// Signed distance to the nearest crest. Heights and slopes meet the resting plane smoothly.
function phase(distance: number, spacing: number, breadth: number) {
  return (distance - spacing * Math.floor(distance / spacing + 0.5)) / breadth;
}

function surface(canvas: HTMLCanvasElement, mode: Mode) {
  const context = canvas.getContext('2d', { alpha: false });
  const backing = document.createElement('canvas');
  const backingContext = backing.getContext('2d', { alpha: false });
  if (!context || !backingContext) return;
  const g = context;
  const base = backingContext;
  const exaggerate = mode !== 'normal';
  const bed = mode === 'geometry' ? '#505058' : '#1a1822';
  const seam = Array.from({ length: 64 }, (_, i) => {
    const n = i / 63 * (exaggerate ? 1.75 : 1);
    return `rgb(${Math.round(26 + 56 * n)} ${Math.round(24 + 45 * n)} ${Math.round(34 + 112 * n)})`;
  });
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let width = 0;
  let height = 0;
  let dpr = 0;
  let ratio = 1;
  let radius = 15;
  let socket = new Path2D();
  let face = new Path2D();
  const tiles: Tile[] = [];
  const moving: Tile[] = [];
  let elapsed = 0;
  let frame = 0;
  let last = 0;
  let next = 0;

  function resize() {
    if (document.hidden) return;
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (!w || !h) return;
    if (w === width && h === height && window.devicePixelRatio === dpr) return;
    width = w;
    height = h;
    dpr = window.devicePixelRatio || 1;
    ratio = Math.min(dpr, 2, Math.sqrt(3_000_000 / (w * h)));
    canvas.width = backing.width = Math.max(1, Math.round(w * ratio));
    canvas.height = backing.height = Math.max(1, Math.round(h * ratio));
    radius = Math.max(w < 600 ? 12 : 15, Math.sqrt(w * h / (2.598 * 2400)));
    socket = hexagon(radius);
    face = hexagon(radius - 0.38);
    base.fillStyle = bed;
    base.fillRect(0, 0, backing.width, backing.height);
    const pitch = Math.sqrt(3) * radius;
    tiles.length = 0;
    for (let row = -2; row * 1.5 * radius <= h + 2 * radius; row++) {
      for (let col = -2; col * pitch <= w + 2 * pitch; col++) {
        const x = (col + (row & 1) / 2) * pitch;
        const y = row * 1.5 * radius;
        const u = x / radius;
        const v = y / radius;
        // Bent arrival contours and unequal spacing break up uniform diagonal sweeps.
        const across = u * 0.84 + v * 0.46 + 5.5 * Math.sin(v * 0.095 + u * 0.023);
        const diagonal = v * 0.92 - u * 0.32 + 4.7 * Math.sin(u * 0.11 - v * 0.026);
        const sway = Math.sin(v * 0.121 - u * 0.047);
        const weight = 0.76 + 0.24 * Math.cos(v * 0.088 - u * 0.034);
        const hash = Math.imul(col + 97, 73856093) ^ Math.imul(row + 61, 19349663);
        const tone = (hash ^ (hash >>> 9) ^ (hash >>> 17)) & 3;
        tiles.push({ x, y, tone, across, diagonal, sway, weight, lift: 0, pitch: 0, roll: 0 });
        base.setTransform(ratio, 0, 0, ratio, x * ratio, y * ratio);
        base.fillStyle = tones[tone];
        base.fill(face);
      }
    }
    render();
    return true;
  }

  function render() {
    if (!width) return;
    g.resetTransform();
    g.drawImage(backing, 0, 0);
    if (motion.matches) return;
    moving.length = 0;
    const drift = 2 * Math.sin(elapsed * 0.19);
    const travelA = elapsed * 2.85 + 11;
    const travelB = elapsed * 2.12 + 24;
    // First uncover the sockets. The drawing order keeps light underneath every raised face.
    for (const tile of tiles) {
      const a = phase(tile.across + drift * tile.sway - travelA, 47, 5.5);
      const b = phase(tile.diagonal - drift * tile.weight - travelB, 61, 5);
      const pa = Math.max(0, 1 - a * a) ** 2 * tile.weight;
      const pb = Math.max(0, 1 - b * b) ** 2 * (1.07 - tile.weight * 0.42);
      const lift = pa + pb - pa * pb;
      if (lift < 0.001) continue;
      tile.lift = lift;
      tile.pitch = (0.29 * pa - 0.35 * b * pb) * (exaggerate ? 2.15 : 1);
      tile.roll = (0.41 * a * pa + 0.24 * pb + 0.1 * pa) * (exaggerate ? 2.15 : 1);
      g.setTransform(ratio, 0, 0, ratio, tile.x * ratio, tile.y * ratio);
      g.fillStyle = mode === 'geometry' ? bed : seam[Math.round(63 * lift)];
      g.fill(socket);
      moving.push(tile);
    }

    // Project a rigid plane rotated about X then Y. All six corners share this matrix.
    // The oblique view projects height Z to (+0.23 Z, -0.58 Z) on screen.
    for (const tile of moving) {
      const sx = Math.sin(tile.pitch);
      const cx = Math.cos(tile.pitch);
      const sy = Math.sin(tile.roll);
      const cy = Math.cos(tile.roll);
      const z = radius * (exaggerate ? 1.05 : 0.53) * tile.lift;
      g.setTransform(
        (cy - 0.23 * sy) * ratio, 0.58 * sy * ratio,
        (sy + 0.23 * cy) * sx * ratio, (cx - 0.58 * cy * sx) * ratio,
        (tile.x + 0.23 * z) * ratio, (tile.y - 0.58 * z) * ratio,
      );
      g.fillStyle = tones[tile.tone];
      g.fill(face);
    }
  }

  function tick(now: number) {
    frame = 0;
    if (document.hidden || motion.matches) return;
    if (now >= next - 0.5) {
      elapsed += last ? Math.min((now - last) / 1000, 0.1) : 0;
      last = now;
      next = next && now < next + frameInterval ? next + frameInterval : now + frameInterval;
      if (window.devicePixelRatio !== dpr) resize();
      else render();
    }
    frame = requestAnimationFrame(tick);
  }

  function sync() {
    cancelAnimationFrame(frame);
    frame = 0;
    last = next = 0;
    if (document.hidden) return;
    if (!resize()) render();
    if (!motion.matches) frame = requestAnimationFrame(tick);
  }

  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  document.addEventListener('visibilitychange', sync);
  motion.addEventListener('change', sync);
  window.addEventListener('resize', resize);
  sync();
  return () => {
    cancelAnimationFrame(frame);
    observer.disconnect();
    document.removeEventListener('visibilitychange', sync);
    motion.removeEventListener('change', sync);
    window.removeEventListener('resize', resize);
  };
}

export function WavyBackground() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (!ref.current) return;
    const requested = process.env.NODE_ENV === 'development'
      ? new URLSearchParams(window.location.search).get('tiles')
      : null;
    return surface(ref.current, requested === 'debug' || requested === 'geometry' ? requested : 'normal');
  }, []);
  return <canvas ref={ref} className="cellular-surface" aria-hidden="true" />;
}
