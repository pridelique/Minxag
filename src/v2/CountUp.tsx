import { useEffect, useRef, useState } from 'react';
import { V2, prefersReduced } from './flag';

/** In ver.2, numbers roll up to their value; otherwise the value is shown as is. */
export default function CountUp({ value }: { value: number }) {
  const animate = V2.on && !prefersReduced();
  const [n, setN] = useState(animate ? 0 : value);
  const from = useRef(animate ? 0 : value);

  useEffect(() => {
    if (!animate) {
      setN(value);
      return;
    }
    const start = performance.now();
    const a = from.current;
    const dur = 750;
    let raf = 0;
    const step = (t: number) => {
      const p = Math.min(1, (t - start) / dur);
      const eased = 1 - Math.pow(1 - p, 3);
      setN(Math.round(a + (value - a) * eased));
      if (p < 1) raf = requestAnimationFrame(step);
      else from.current = value;
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value, animate]);

  return <>{n}</>;
}
