import React, { useEffect, useRef, useState } from 'react';

/**
 * Smoothly ticks numeric values to their target with tabular-nums (no layout jitter).
 */
export default function AnimatedNumber({ value = 0, duration = 520, suffix = '', prefix = '' }) {
  const numericTarget = Number(value) || 0;
  const [display, setDisplay] = useState(numericTarget);
  const fromRef = useRef(0);
  const rafRef = useRef(null);

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      setDisplay(numericTarget);
      fromRef.current = numericTarget;
      return;
    }

    const startVal = fromRef.current;
    const delta = numericTarget - startVal;
    if (delta === 0) return;

    const startTime = performance.now();
    const tick = (now) => {
      const t = Math.min(1, (now - startTime) / duration);
      // Ease-out cubic for snappy landing
      const eased = 1 - Math.pow(1 - t, 3);
      const current = startVal + delta * eased;
      setDisplay(Math.round(current));
      if (t < 1) {
        rafRef.current = requestAnimationFrame(tick);
      } else {
        fromRef.current = numericTarget;
      }
    };
    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [numericTarget, duration]);

  return (
    <span className="tabular-nums">
      {prefix}
      {display}
      {suffix}
    </span>
  );
}
