import { useEffect, useRef, useState } from 'react';

/** Animates a number toward its new value (an odometer feel for live counts). */
export function useTicker(value: number, ms = 450) {
  const [shown, setShown] = useState(value);
  const from = useRef(value);

  useEffect(() => {
    const start = from.current;
    const duration = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : ms;
    const t0 = performance.now();
    let raf = 0;
    const step = (t: number) => {
      const k = duration ? Math.min(1, (t - t0) / duration) : 1;
      const eased = 1 - (1 - k) ** 3;
      const v = Math.round(start + (value - start) * eased);
      from.current = v;
      setShown(v);
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value, ms]);

  return shown;
}
