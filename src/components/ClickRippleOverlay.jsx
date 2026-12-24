import React, { useEffect } from 'react';

export default function ClickRippleOverlay() {
  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const prefersReduced = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
    if (prefersReduced) return undefined;

    const handlePointerDown = (e) => {
      if (e.button !== 0) return;
      const target = e.target?.closest?.('button, a, [role="button"], [data-ripple]');
      if (!target) return;

      const ring = document.createElement('span');
      ring.className = 'motion-click-ripple';
      ring.style.left = `${e.clientX}px`;
      ring.style.top = `${e.clientY}px`;
      document.body.appendChild(ring);

      ring.addEventListener('animationend', () => ring.remove(), { once: true });
      setTimeout(() => ring.remove(), 550);
    };

    window.addEventListener('pointerdown', handlePointerDown, { passive: true });
    return () => window.removeEventListener('pointerdown', handlePointerDown);
  }, []);

  return null;
}
