/** The fireworks in the pictures of the screens: the twin of the phone's drawing, on a canvas. `?sky=2.6` in the address stops it there. */
import { createElement, memo, useEffect, useRef } from 'react';
import type { Burst } from '../../domain/fireworks';
import { drawSky, ready } from './sky';

export const Fireworks = memo(function Fireworks({ plan }: { plan: readonly Burst[] }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const el = ref.current;
    const g = el?.getContext('2d');
    if (!el || !g) return undefined;
    const all = plan.map(ready);
    const k = window.devicePixelRatio || 1;
    const began = performance.now();
    const held = Number(new URLSearchParams(window.location.search).get('sky')) || (window as { __sky?: number }).__sky || 0;
    let id = 0;
    const draw = () => {
      const w = el.clientWidth;
      const h = el.clientHeight;
      el.width = w * k;
      el.height = h * k;
      g.setTransform(k, 0, 0, k, 0, 0);
      drawSky(g, w, h, all, held || (performance.now() - began) / 1000);
      if (!held) id = requestAnimationFrame(draw);
    };
    draw();
    return () => cancelAnimationFrame(id);
  }, [plan]);
  return createElement('canvas', { ref, style: { position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none' } });
});
