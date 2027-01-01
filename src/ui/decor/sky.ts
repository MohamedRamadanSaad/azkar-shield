/**
 * The twin of modules/sky-fireworks (SkyView.kt), line for line, on a canvas: only the web gallery of the screens draws with it.
 * Everything is a function of time, so a frame may be drawn at any moment.
 */
import { RISE_S, type Burst, type Shell } from '../../domain/fireworks';

interface Look { readonly n: number; readonly life: number; readonly drag: number; readonly g: number; readonly tail: number; readonly cut: number }
const LOOK: Readonly<Record<Shell, Look>> = {
  peony: { n: 150, life: 1.9, drag: 2.5, g: 62, tail: 0.15, cut: 3 },
  willow: { n: 130, life: 3, drag: 2, g: 78, tail: 0.44, cut: 6 },
  ring: { n: 64, life: 1.7, drag: 2.4, g: 55, tail: 0.12, cut: 3 },
  crackle: { n: 120, life: 2.4, drag: 2.6, g: 58, tail: 0.09, cut: 3 },
};
const LEVELS = 5;
type Rgb = readonly [number, number, number];
interface Spark { readonly vx: number; readonly vy: number; readonly l: number; readonly h: number; readonly c: number }
export interface Ready extends Burst { readonly look: Look; readonly sparks: readonly Spark[]; readonly A: Rgb; readonly B: Rgb }

const hex = (h: string): Rgb => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as unknown as Rgb;
const mix = (a: Rgb, b: Rgb, k: number): Rgb => a.map((v, i) => v + (b[i]! - v) * k) as unknown as Rgb;
function chanceFrom(seed: number): () => number {
  let x = seed | 0 || 1;
  return () => {
    x ^= x << 13;
    x ^= x >>> 17;
    x ^= x << 5;
    return (x >>> 0) / 4294967296;
  };
}

export function ready(p: Burst): Ready {
  const look = LOOK[p.kind];
  const r = chanceFrom(p.s);
  for (let i = 0; i < 8; i++) r();
  const sparks: Spark[] = [];
  for (let i = 0; i < look.n; i++) {
    let vx: number;
    let vy: number;
    if (p.kind === 'ring') {
      const a = (i / look.n) * 6.28318;
      const x = Math.cos(a);
      const y = Math.sin(a) * 0.42;
      vx = x * 0.8776 - y * 0.4794;
      vy = x * 0.4794 + y * 0.8776;
    } else {
      // Points of a ball, seen from the side.
      const z = 2 * r() - 1;
      const a = 6.28318 * r();
      const q = Math.sqrt(1 - z * z);
      let w = 0.86 + 0.14 * r();
      if (r() < 0.22) w *= 0.5;
      vx = q * Math.cos(a) * w;
      vy = z * w;
    }
    sparks.push({ vx: vx * p.r * look.drag, vy: vy * p.r * look.drag, l: look.life * (0.72 + 0.28 * r()), h: r(), c: r() < 0.5 ? 0 : 1 });
  }
  return { ...p, look, sparks, A: hex(p.a), B: hex(p.b) };
}

export function drawSky(g: CanvasRenderingContext2D, W: number, H: number, all: readonly Ready[], T: number): void {
  g.globalCompositeOperation = 'lighter';
  g.lineCap = 'round';
  const glow = (x: number, y: number, r: number, c: Rgb, a: number) => {
    const q = g.createRadialGradient(x, y, 0, x, y, r);
    q.addColorStop(0, `rgba(${c.map(Math.round)},${a})`);
    q.addColorStop(0.35, `rgba(${c.map(Math.round)},${a * 0.32})`);
    q.addColorStop(1, `rgba(${c.map(Math.round)},0)`);
    g.fillStyle = q;
    g.fillRect(x - r, y - r, 2 * r, 2 * r);
  };
  const lines = (at: readonly number[], w: number, c: Rgb, a: number) => {
    if (!at.length) return;
    g.strokeStyle = `rgba(${c.map(Math.round)},${Math.min(1, a)})`;
    g.lineWidth = w;
    for (let i = 0; i < at.length; i += 4) {
      g.beginPath();
      g.moveTo(at[i]!, at[i + 1]!);
      g.lineTo(at[i + 2]! + 0.01, at[i + 3]!);
      g.stroke();
    }
  };
  for (const p of all) {
    const X = p.x * W;
    const Y = p.y * H;
    const t = T - p.t;
    const k = p.look;
    if (t > -RISE_S && t < 0.02) {
      const u = 1 + t / RISE_S;
      const lean = ((p.s % 7) - 3) * 6;
      const px = (v: number) => X + lean * (1 - v) + Math.sin(v * 17 + (p.s % 100)) * 1.2;
      const py = (v: number) => H * 1.02 + (Y - H * 1.02) * (1 - (1 - v) * (1 - v));
      for (let i = 0; i < 7; i++) {
        const b = u - (i + 1) * 0.022;
        if (b < 0) break;
        lines([px(b + 0.022), py(b + 0.022), px(b), py(b)], 2.4 - i * 0.25, [255, 214, 150], 0.55 * (1 - i / 7) * (1 - u * 0.35));
      }
      glow(px(u), py(u), 9, [255, 220, 170], 0.5 * (1 - u * 0.4));
      continue;
    }
    if (t < 0 || t > k.life) continue;
    const q = t / k.life;
    if (t < 0.5) {
      const f = Math.exp(-t * 9);
      glow(X, Y, p.r * 1.9, p.A, 0.55 * f);
      glow(X, Y, p.r * 0.55, [255, 250, 235], 0.9 * f);
    }
    glow(X, Y + k.g * 0.12 * t * t, p.r * 1.5, p.A, 0.15 * (1 - q));
    const willow = p.kind === 'willow';
    const white = Math.max(0.05, 1 - t * 6);
    const tint = (base: Rgb): Rgb => {
      const c = mix(base, [255, 255, 255], white);
      return willow ? mix(c, [255, 120, 40], q * 0.6) : c;
    };
    const colours = [tint(p.A), tint(p.B)];
    const tail = Math.min(k.tail * (1 + q * 0.6), t);
    // The sparks by colour and by how bright they are, so that each pile is drawn in one go.
    const body: number[][] = Array.from({ length: 2 * LEVELS * k.cut }, () => []);
    const head: number[][] = Array.from({ length: 2 * LEVELS }, () => []);
    for (const s of p.sparks) {
      if (t >= s.l) continue;
      const o = t / s.l;
      let al = o < 0.55 ? 1 : 1 - (o - 0.55) / 0.45;
      if (p.kind === 'crackle' && o > 0.45) al *= Math.sin(t * 60 + s.h * 50) > 0.25 ? 1 : 0.08;
      else if (o > 0.6) al *= 0.65 + 0.35 * Math.sin(t * 38 + s.h * 40);
      const level = Math.ceil(al * LEVELS) - 1;
      if (level < 0) continue;
      const pile = (willow ? 0 : s.c) * LEVELS + level;
      const far = (v: number) => (1 - Math.exp(-k.drag * v)) / k.drag;
      let e = far(t);
      let ax = X + s.vx * e;
      let ay = Y + s.vy * e + (k.g * (t - e)) / k.drag;
      head[pile]!.push(ax, ay, ax, ay);
      for (let i = 0; i < k.cut; i++) {
        const v = t - (tail * (i + 1)) / k.cut;
        e = far(v);
        const bx = X + s.vx * e;
        const by = Y + s.vy * e + (k.g * (v - e)) / k.drag;
        body[pile * k.cut + i]!.push(ax, ay, bx, by);
        ax = bx;
        ay = by;
      }
    }
    for (let pile = 0; pile < 2 * LEVELS; pile++) {
      const c = colours[pile < LEVELS ? 0 : 1]!;
      const al = ((pile % LEVELS) + 1) / LEVELS;
      lines(body[pile * k.cut]!, 6, c, al * 0.16);
      for (let i = 0; i < k.cut; i++) {
        const f = 1 - i / k.cut;
        lines(body[pile * k.cut + i]!, 1.8 * f + 0.6, c, al * f * (willow ? 0.66 : 0.95));
      }
      if (!willow || q < 0.7) lines(head[pile]!, p.kind === 'crackle' && q > 0.4 ? 2.8 : 2.2, mix(c, [255, 255, 255], 0.5), al);
    }
  }
  g.globalCompositeOperation = 'source-over';
}
