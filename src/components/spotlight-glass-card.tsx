'use client';
import { useRef, type CSSProperties, type ReactNode, type PointerEvent } from 'react';
export function SpotlightGlassCard({ children, className = '' }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLElement>(null);
  function move(event: PointerEvent<HTMLElement>) {
    if (event.pointerType === 'touch' || !ref.current) return;
    const box = ref.current.getBoundingClientRect();
    ref.current.style.setProperty('--spot-x', `${event.clientX - box.left}px`);
    ref.current.style.setProperty('--spot-y', `${event.clientY - box.top}px`);
  }
  return <article ref={ref} onPointerMove={move} className={`glass-card ${className}`} style={{ '--spot-x': '50%', '--spot-y': '50%' } as CSSProperties}>{children}</article>;
}
