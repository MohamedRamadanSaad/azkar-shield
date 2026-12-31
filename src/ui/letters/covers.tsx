/** The eight covers of «بريد درع المسلم», drawn, by the numbers the site gives them (frontend/src/letters/covers.tsx there). */
import { memo } from 'react';
import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

/** A field of eight-pointed stars, as one path: `d` for a star of half-side `r` at every point. */
export function starsPath(points: readonly (readonly [number, number])[], r: number): string {
  const far = r * Math.SQRT2;
  return points.map(([x, y]) => `M${x - r} ${y - r}h${2 * r}v${2 * r}h${-2 * r}ZM${x} ${(y - far).toFixed(1)}L${(x + far).toFixed(1)} ${y}L${x} ${(y + far).toFixed(1)}L${(x - far).toFixed(1)} ${y}Z`).join('');
}
export const grid = (cols: number, rows: number, w: number, h: number, x0: number, y0: number) =>
  Array.from({ length: cols * rows }, (_, i) => [(i % cols) * w + x0, Math.floor(i / cols) * h + y0] as const);
/** `n` rays around a point, from one angle to another, between two distances. */
export const raysPath = (n: number, from: number, to: number, a: number, b: number, cx: number, cy: number) =>
  Array.from({ length: n }, (_, i) => {
    const t = ((from + ((to - from) * i) / (n - 1)) * Math.PI) / 180;
    return `M${(cx + a * Math.cos(t)).toFixed(1)} ${(cy + a * Math.sin(t)).toFixed(1)}L${(cx + b * Math.cos(t)).toFixed(1)} ${(cy + b * Math.sin(t)).toFixed(1)}`;
  }).join('');

const FIELD = starsPath(grid(5, 6, 80, 80, 40, 40), 17);
const GROUND = ['#1c3763', '#7c4a12', '#0f5a43', '#4b2f63', '#0e4f5c', '#6b2f2a', '#23415c', '#5a5120'];
const LEAF = 'M0-30C18-12 18 12 0 30-18 12-18-12 0-30Z';
const LEAVES = [[180, 92, 0], [138, 120, -42], [222, 120, 42], [128, 168, -70], [232, 168, 70]] as const;

/** `shade`: darker towards its foot, where the title is written. */
export const Cover = memo(function Cover({ k, shade = false, id }: { k: number; shade?: boolean; id: string }) {
  return (
    <Svg width="100%" height="100%" viewBox="0 0 360 400" preserveAspectRatio="xMidYMid slice" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Rect width={360} height={400} fill={GROUND[k] ?? GROUND[0]} />
      <Path d={FIELD} fill="none" stroke="#fff" strokeWidth={1.5} opacity={0.13} />
      {k === 0 ? (
        <>
          {[26, 58, 96, 140].map((r, i) => <Ellipse key={r} cx={180} cy={215} rx={r} ry={r * 0.3} fill="none" stroke="#8fc4ea" strokeWidth={3 - i * 0.5} opacity={1 - i * 0.2} />)}
          <Path d="M180 78c17 27 27 43 27 60a27 27 0 0 1-54 0c0-17 10-33 27-60Z" fill="#8fc4ea" />
        </>
      ) : k === 1 ? (
        <>
          <Circle cx={180} cy={190} r={66} fill="#f0c65a" />
          <Path d={raysPath(7, 200, 340, 86, 108, 180, 190)} stroke="#f0c65a" strokeWidth={6} strokeLinecap="round" />
          <Path d="M0 196q90-26 180 0t180 0v204H0Z" fill="#59340b" />
        </>
      ) : k === 2 ? (
        <>
          <Path d="M180 250V130M120 252h120" stroke="#f3e2b6" strokeWidth={8} strokeLinecap="round" />
          {LEAVES.map(([x, y, r]) => <G key={r} transform={`translate(${x} ${y}) rotate(${r})`}><Path d={LEAF} fill="#7fd0a6" /></G>)}
        </>
      ) : k === 3 ? (
        <>
          <Path d="M222 208A72 72 0 1 1 158 96a58 58 0 0 0 64 112Z" fill="#f3e2b6" />
          <Path d={starsPath([[236, 120]], 11)} fill="none" stroke="#fff" strokeWidth={1.5} />
          <Path d={starsPath([[270, 166]], 7)} fill="none" stroke="#fff" strokeWidth={1.5} opacity={0.8} />
        </>
      ) : k === 4 ? (
        <>
          <Path d="M180 96c-26-16-60-20-92-16v132c32-4 66 0 92 16 26-16 60-20 92-16V80c-32-4-66 0-92 16Z" fill="#f3e2b6" />
          <Path d="M180 96v132M106 108c20-1 38 2 56 9M106 136c20-1 38 2 56 9M106 164c20-1 38 2 56 9M254 108c-20-1-38 2-56 9M254 136c-20-1-38 2-56 9M254 164c-20-1-38 2-56 9" stroke="#0e4f5c" strokeWidth={4} fill="none" strokeLinecap="round" />
        </>
      ) : k === 5 ? (
        <>
          <Path d="M180 50v36" stroke="#f0c65a" strokeWidth={4} />
          <Path d="M158 86h44l12 22v62l-20 26h-28l-20-26v-62Z" fill="#f0c65a" />
          <Path d="M180 116c12 16 18 24 18 34a18 18 0 0 1-36 0c0-10 6-18 18-34Z" fill="#fff6dc" />
        </>
      ) : k === 6 ? (
        <>
          <Path d="M0 262h52V150l13-22 13 22v112h34c0-50 40-66 60-96 4-6 6-10 8-16 2 6 4 10 8 16 20 30 60 46 60 96h34V150l13-22 13 22v112h52v138H0Z" fill="#dbe7f2" opacity={0.92} />
          <Path d="M180 150v-24" stroke="#f0c65a" strokeWidth={4} strokeLinecap="round" />
        </>
      ) : (
        <>
          <Path d="M180 214c-52-34-78-60-78-92a40 40 0 0 1 78-14 40 40 0 0 1 78 14c0 32-26 58-78 92Z" fill="#f0c65a" />
          <Path d={raysPath(9, 190, 350, 128, 146, 180, 150)} stroke="#f0c65a" strokeWidth={5} strokeLinecap="round" />
        </>
      )}
      {shade ? (
        <>
          <Defs>
            <LinearGradient id={`shade-${id}`} x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0.3" stopColor="#000" stopOpacity={0} />
              <Stop offset="1" stopColor="#000" stopOpacity={0.72} />
            </LinearGradient>
          </Defs>
          <Rect width={360} height={400} fill={`url(#shade-${id})`} />
        </>
      ) : null}
    </Svg>
  );
});
