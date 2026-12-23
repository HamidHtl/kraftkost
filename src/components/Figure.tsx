import { useEffect, useState } from 'react';
import { motionFor } from '../data/motions';
import { cycle, frontSvg, sideSvg, viewBoxFor } from '../lib/figure';

export const hasFigure = (id: string) => !!motionFor(id);

/** Strichfigur einer Übung: animiert (Start -> Ende) oder als Standbild */
export default function Figure({ id, animate = false, paused = false, t = 0 }: { id: string; animate?: boolean; paused?: boolean; t?: number }) {
  const m = motionFor(id);
  const [tt, setTt] = useState(t);

  useEffect(() => {
    if (!animate || paused) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const i = window.setInterval(() => setTt((x) => (x ? 0 : 1)), 1400);
      return () => window.clearInterval(i);
    }
    let raf = 0;
    const t0 = performance.now();
    const loop = (now: number) => {
      setTt(cycle(now - t0));
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [animate, paused]);

  if (!m) return null;
  const inner = 'front' in m && m.front ? frontSvg(m, animate ? tt : t) : sideSvg(m as never, animate ? tt : t);
  return <svg className="fig" viewBox={viewBoxFor(m)} aria-hidden="true" dangerouslySetInnerHTML={{ __html: inner }} />;
}
