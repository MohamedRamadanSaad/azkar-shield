/**
 * The moon as it is in the sky tonight (Mohamed, 21 Dec, board «azkartimesarc», design ج): its real
 * lit share, its bright side turned the way it faces from the user's place (domain/sky moonPhaseAt),
 * the dark part drawn faint so the whole disc reads as the moon and not as a white dot, two soft seas
 * on the lit part, and a soft halo that grows as it fills. One drawing, as a small tree (art/skyIcon
 * SkyNode), for every widget's arc, the small weather picture beside the place, the faint picture
 * behind a widget, and the app's sky arc and weather chip.
 */
import type { MoonPhase } from '../domain/sky';
import type { SkyNode } from './skyIcon';

/** Its colours on a dark card and on a light one (where the pale moon would not show: a deeper gold with a rim). */
export const MOON_INK = {
  dark: { lit: '#F4ECCF', shade: '#55607A', sea: '#B9B39C', rim: null },
  // On a light card the moon is silver with a grey rim, never gold: gold read as the sun (Mohamed, 21 Dec).
  light: { lit: '#DDE2EA', shade: '#B4BCC9', sea: '#B3BBC8', rim: '#6F7A8E' },
} as const;

/** A moon whose phase is not known (an old picture): a full disc, which has no direction to get wrong. */
export const FULL_MOON: Pick<MoonPhase, 'fraction' | 'limb'> = { fraction: 1, limb: 0 };

/** The young crescent is drawn at least this lit, so a disc 13 dp across still shows it. */
export const MIN_LIT = 0.12;

const r2 = (v: number) => Math.round(v * 100) / 100;

/**
 * The lit part: the bright limb as a half circle, closed by the terminator, an ellipse whose width
 * follows the lit share. The limb points at `limb` degrees (0 right, -90 up); the terminator ellipse
 * is turned with it (the arc's x-axis-rotation), so no transform is needed.
 */
export function moonLitPath(cx: number, cy: number, r: number, fraction: number, limb = 0): string {
  const f = Math.max(0, Math.min(1, fraction));
  const a = (limb * Math.PI) / 180;
  // v: the limb's direction turned a quarter clockwise; the half circle runs from -v to +v through the limb.
  const vx = -Math.sin(a);
  const vy = Math.cos(a);
  const A = `${r2(cx - r * vx)} ${r2(cy - r * vy)}`;
  const B = `${r2(cx + r * vx)} ${r2(cy + r * vy)}`;
  if (f > 0.995) return `M${A}A${r2(r)} ${r2(r)} 0 1 1 ${B}A${r2(r)} ${r2(r)} 0 1 1 ${A}Z`;
  const rx = Math.max(0.01, r * Math.abs(1 - 2 * f));
  // Crescent: the terminator curves back towards the limb; gibbous: it bulges past the centre.
  const term = f < 0.5 ? 0 : 1;
  return `M${A}A${r2(r)} ${r2(r)} 0 0 1 ${B}A${r2(rx)} ${r2(r)} ${r2(limb)} 0 ${term} ${A}Z`;
}

export interface MoonDraw {
  readonly surface?: 'dark' | 'light';
  /** One colour for everything (the faint picture behind a widget's content). */
  readonly mono?: string;
  /** The soft halo (off where something else gives the light). */
  readonly halo?: boolean;
  /** Faint, behind a cloud that covers the sky. */
  readonly faint?: boolean;
  /** Its overall opacity (the app's chip as the sky changes). */
  readonly opacity?: number;
}

/** The moon of radius `r` at (cx, cy) as a small tree. */
export function moonNodes(cx: number, cy: number, r: number, phase: Pick<MoonPhase, 'fraction' | 'limb'> | undefined, o: MoonDraw = {}): SkyNode[] {
  const look = phase ?? FULL_MOON;
  const ink = MOON_INK[o.surface === 'light' ? 'light' : 'dark'];
  const f = Math.max(MIN_LIT, Math.min(1, look.fraction));
  const lit = moonLitPath(cx, cy, r, f, look.limb);
  const M = o.mono;
  const kids: SkyNode[] = [];
  if (o.halo ?? true) {
    // Two soft rings, stronger as the moon fills (a radial glow, in shapes every renderer draws).
    const h = Math.min(4, 0.6 * r);
    const k = 0.4 + 0.6 * f;
    kids.push({ t: 'circle', cx: r2(cx), cy: r2(cy), r: r2(r + h), fill: M ?? ink.lit, opacity: r2(0.1 * k) });
    kids.push({ t: 'circle', cx: r2(cx), cy: r2(cy), r: r2(r + 0.5 * h), fill: M ?? ink.lit, opacity: r2(0.14 * k) });
  }
  // The dark part, faint: fainter still under a thin crescent, so the crescent stands out.
  const shade = (o.surface === 'light' ? 0.55 : 0.6) * (f < 0.5 ? 0.6 : 1) * (M ? 0.5 : 1);
  kids.push({ t: 'circle', cx: r2(cx), cy: r2(cy), r: r2(r), fill: M ?? ink.shade, opacity: r2(shade) });
  kids.push({ t: 'path', d: lit, fill: M ?? ink.lit });
  if (!M) {
    kids.push({
      t: 'g',
      clip: lit,
      opacity: 0.32,
      kids: [
        { t: 'circle', cx: r2(cx - 0.28 * r), cy: r2(cy - 0.22 * r), r: r2(0.3 * r), fill: ink.sea },
        { t: 'circle', cx: r2(cx + 0.22 * r), cy: r2(cy + 0.3 * r), r: r2(0.22 * r), fill: ink.sea },
        { t: 'circle', cx: r2(cx + 0.3 * r), cy: r2(cy - 0.32 * r), r: r2(0.14 * r), fill: ink.sea },
      ],
    });
    if (ink.rim) kids.push({ t: 'circle', cx: r2(cx), cy: r2(cy), r: r2(r - 0.3), fill: 'none', stroke: ink.rim, sw: 0.6, opacity: 0.7 });
  }
  const opacity = (o.faint ? 0.35 : 1) * (o.opacity ?? 1);
  return [{ t: 'g', opacity: opacity < 1 ? r2(opacity) : undefined, kids }];
}
