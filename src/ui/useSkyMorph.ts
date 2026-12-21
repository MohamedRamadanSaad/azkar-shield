/**
 * The sky picture moving from one weather to the next (Mohamed, 21 Dec: «ترانزيشن مورفنج … تختفي
 * بالراحة، بحيث إن لو حد جه وشافها وهي بتختفي يحس إنها بتختفي فعلًا»; board «weathericons»): the
 * rays draw back into the disc, the sun slips behind, the cloud drifts in and grows, darkens, and last
 * the drops or the lightning fade in; back to a clearer sky the same, the other way round. Under
 * reduced motion the new sky shows at once.
 */
import { useEffect, useRef, useState } from 'react';
import { mixSky, PARAM_ORDER, SEVERITY, skyParams, type SkyParams } from '../art/skyIcon';
import type { WeatherLook } from '../domain/weather';
import { useReducedMotion } from './useBreath';

export const MORPH_MS = 1800;
/** About 30 pictures a second: smooth enough for a slow change, light on the phone. */
const FRAME_MS = 33;

export function useSkyMorph(look: WeatherLook): SkyParams {
  const target = skyParams(look.kind, look.dim);
  const still = useReducedMotion();
  const [shown, setShown] = useState<SkyParams>(target);
  const now = useRef({ shown: target, rank: SEVERITY[look.kind] });
  const key = `${look.kind}${look.dim ? 1 : 0}`;
  useEffect(() => {
    const from = now.current.shown;
    const worse = SEVERITY[look.kind] >= now.current.rank;
    now.current.rank = SEVERITY[look.kind];
    if (PARAM_ORDER.every((k) => Math.abs(from[k] - target[k]) < 1e-3)) return;
    if (still || typeof requestAnimationFrame !== 'function') {
      now.current.shown = target;
      setShown(target);
      return;
    }
    let raf = 0;
    let last = 0;
    const t0 = Date.now();
    const step = () => {
      const x = (Date.now() - t0) / MORPH_MS;
      const t = Date.now();
      if (x >= 1) {
        now.current.shown = target;
        setShown(target);
        return;
      }
      if (t - last >= FRAME_MS) {
        last = t;
        const p = mixSky(from, target, x, worse);
        now.current.shown = p;
        setShown(p);
      }
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
    // The target is a function of the key.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, still]);
  return shown;
}
