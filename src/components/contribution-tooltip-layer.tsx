'use client';

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

type ActiveTooltip = {
  element: HTMLButtonElement;
  label: string;
};

type TooltipPosition = {
  left: number;
  top: number;
  maxWidth: number;
  placement: 'above' | 'below';
};

function contributionButton(target: EventTarget | null): HTMLButtonElement | null {
  if (!(target instanceof Element)) return null;
  const element = target.closest('.contribution-day');
  return element instanceof HTMLButtonElement ? element : null;
}

function clamp(value: number, minimum: number, maximum: number): number {
  return Math.min(maximum, Math.max(minimum, value));
}

export function ContributionTooltipLayer() {
  const [active, setActive] = useState<ActiveTooltip | null>(null);
  const [position, setPosition] = useState<TooltipPosition | null>(null);
  const tooltipRef = useRef<HTMLDivElement>(null);
  const activeRef = useRef<ActiveTooltip | null>(null);
  const pointerTargetRef = useRef<HTMLButtonElement | null>(null);
  const focusTargetRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    const syncActiveTarget = () => {
      const element = focusTargetRef.current ?? pointerTargetRef.current;
      if (!element) {
        activeRef.current = null;
        setPosition(null);
        setActive(null);
        return;
      }

      const label = element.dataset.tooltip ?? element.getAttribute('aria-label') ?? '';
      if (!label) return;

      if (activeRef.current?.element === element && activeRef.current.label === label) return;
      const next = { element, label };
      activeRef.current = next;
      setActive(next);
    };

    const onPointerOver = (event: PointerEvent) => {
      const element = contributionButton(event.target);
      if (!element) return;
      pointerTargetRef.current = element;
      syncActiveTarget();
    };

    const onPointerOut = (event: PointerEvent) => {
      const element = contributionButton(event.target);
      const next = contributionButton(event.relatedTarget);
      if (!element || element === next || pointerTargetRef.current !== element) return;
      pointerTargetRef.current = null;
      syncActiveTarget();
    };

    const onFocusIn = (event: FocusEvent) => {
      const element = contributionButton(event.target);
      if (!element) return;
      focusTargetRef.current = element;
      syncActiveTarget();
    };

    const onFocusOut = (event: FocusEvent) => {
      const element = contributionButton(event.target);
      const next = contributionButton(event.relatedTarget);
      if (!element || element === next || focusTargetRef.current !== element) return;
      focusTargetRef.current = null;
      syncActiveTarget();
    };

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      pointerTargetRef.current = null;
      focusTargetRef.current = null;
      syncActiveTarget();
    };

    document.addEventListener('pointerover', onPointerOver);
    document.addEventListener('pointerout', onPointerOut);
    document.addEventListener('focusin', onFocusIn);
    document.addEventListener('focusout', onFocusOut);
    document.addEventListener('keydown', onKeyDown);

    return () => {
      document.removeEventListener('pointerover', onPointerOver);
      document.removeEventListener('pointerout', onPointerOut);
      document.removeEventListener('focusin', onFocusIn);
      document.removeEventListener('focusout', onFocusOut);
      document.removeEventListener('keydown', onKeyDown);
      pointerTargetRef.current = null;
      focusTargetRef.current = null;
      activeRef.current = null;
    };
  }, []);

  useLayoutEffect(() => {
    if (!active) return;

    const positionTooltip = () => {
      const tooltip = tooltipRef.current;
      const scrollViewport = active.element.closest<HTMLElement>('.contribution-scroll');
      if (!tooltip || !scrollViewport || !active.element.isConnected) {
        setPosition(null);
        return;
      }

      const anchor = active.element.getBoundingClientRect();
      const viewport = scrollViewport.getBoundingClientRect();
      const leftEdge = Math.max(8, viewport.left + 6);
      const rightEdge = Math.min(window.innerWidth - 8, viewport.right - 6);
      const availableWidth = Math.max(96, rightEdge - leftEdge);
      const maxWidth = Math.min(280, window.innerWidth - 24, availableWidth);
      tooltip.style.maxWidth = `${maxWidth}px`;
      const tooltipBox = tooltip.getBoundingClientRect();

      const anchorVisible =
        anchor.right > leftEdge &&
        anchor.left < rightEdge &&
        anchor.bottom > viewport.top &&
        anchor.top < viewport.bottom &&
        anchor.bottom > 0 &&
        anchor.top < window.innerHeight;

      if (!anchorVisible || (!active.element.matches(':hover') && !active.element.matches(':focus'))) {
        setPosition(null);
        return;
      }

      const left = clamp(
        anchor.left + anchor.width / 2 - tooltipBox.width / 2,
        leftEdge,
        Math.max(leftEdge, rightEdge - tooltipBox.width),
      );

      const viewportTop = 8;
      const viewportBottom = window.innerHeight - 8;
      const clipTop = Math.max(viewportTop, viewport.top + 4);
      const clipBottom = Math.min(viewportBottom, viewport.bottom - 4);
      const spaceAbove = anchor.top - clipTop;
      const spaceBelow = clipBottom - anchor.bottom;
      const requiredSpace = tooltipBox.height + 8;

      let placement: TooltipPosition['placement'];
      if (spaceBelow >= requiredSpace) {
        placement = 'below';
      } else if (spaceAbove >= requiredSpace) {
        placement = 'above';
      } else {
        const viewportSpaceAbove = anchor.top - viewportTop;
        const viewportSpaceBelow = viewportBottom - anchor.bottom;
        placement = viewportSpaceBelow > viewportSpaceAbove ? 'below' : 'above';
      }

      const desiredTop = placement === 'below'
        ? anchor.bottom + 8
        : anchor.top - tooltipBox.height - 8;
      const top = clamp(desiredTop, viewportTop, Math.max(viewportTop, viewportBottom - tooltipBox.height));

      setPosition({ left, top, maxWidth, placement });
    };

    positionTooltip();
    document.addEventListener('scroll', positionTooltip, true);
    window.addEventListener('resize', positionTooltip);

    return () => {
      document.removeEventListener('scroll', positionTooltip, true);
      window.removeEventListener('resize', positionTooltip);
    };
  }, [active]);

  if (!active || typeof document === 'undefined') return null;

  return createPortal(
    <div
      ref={tooltipRef}
      id="contribution-day-tooltip"
      className="contribution-tooltip"
      role="tooltip"
      aria-hidden={!position}
      data-placement={position?.placement}
      style={{
        left: position?.left ?? -10000,
        top: position?.top ?? 0,
        maxWidth: position?.maxWidth ?? 280,
        visibility: position ? 'visible' : 'hidden',
      }}
    >
      {active.label}
    </div>,
    document.body,
  );
}