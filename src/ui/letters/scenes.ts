/**
 * The covers of «بريد درع المسلم», by the numbers the site gives them, each drawn in layers that may move (Mohamed, 1 Jan 2027:
 * «الصور فيها حركة زي gif والعنوان عليها»). The site has this same file (frontend/src/letters/scenes.ts): one is never changed
 * without the other. Everything is in a picture of 360 by 400.
 *
 * 0 to 7 are the eight of the first version; an app older than 8 to 13 shows the first in their place.
 */
export interface Shape {
  readonly d: string;
  readonly f?: string;
  readonly s?: string;
  readonly w?: number;
  readonly o?: number;
  readonly t?: string;
  /** Its fill is light: full in the middle, gone at its edge. */
  readonly glow?: boolean;
}
/** Where a layer is at a moment: moved, turned (degrees), grown, seen. */
export interface Pose {
  readonly x: number;
  readonly y: number;
  readonly r: number;
  readonly kx: number;
  readonly ky: number;
  readonly o: number;
}
type Part = keyof Pose;
/** Round and round: how much, how many times in the whole, and from where in its turn (0 to 1). */
type Wave = readonly [amount: number, times: number, from?: number];
export interface Motion {
  /** Seconds to come back to where it began. */
  readonly s: number;
  readonly wave?: Partial<Record<Part, Wave>>;
  /** From one pose to the next, in straight lines: the moment (0 to 1), and what it is there. */
  readonly keys?: readonly (readonly [number, Partial<Pose>])[];
  /** Where in its turn it begins, for `keys`. */
  readonly from?: number;
}
export interface Layer {
  /** The part of the picture it is in, before it moves: x, y, width, height. */
  readonly box: readonly [number, number, number, number];
  readonly shapes: readonly Shape[];
  readonly move?: Motion;
  /** What it turns and grows around; the middle of its box when not said. */
  readonly pin?: readonly [number, number];
}
export interface Scene {
  /** From the top to the foot; one alone is flat. */
  readonly sky: readonly string[];
  /** The stars of the app's pattern over a flat sky. */
  readonly field?: boolean;
  readonly layers: readonly Layer[];
}

const n1 = (n: number) => Math.round(n * 10) / 10;
export const circle = (x: number, y: number, r: number) => `M${n1(x - r)} ${n1(y)}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;
const oval = (x: number, y: number, rx: number, ry: number) => `M${x - rx} ${y}a${rx} ${ry} 0 1 0 ${2 * rx} 0a${rx} ${ry} 0 1 0 ${-2 * rx} 0Z`;
/** An eight-pointed star. */
const star = (x: number, y: number, r: number) => {
  const f = n1(r * Math.SQRT2);
  return `M${n1(x - r)} ${n1(y - r)}h${2 * r}v${2 * r}h${-2 * r}ZM${x} ${n1(y - f)}l${f} ${f} ${-f} ${f} ${-f} ${-f}Z`;
};
export const FIELD = Array.from({ length: 30 }, (_, i) => star((i % 5) * 80 + 40, Math.floor(i / 5) * 80 + 40, 17)).join('');
const rays = (n: number, from: number, to: number, a: number, b: number, cx: number, cy: number) =>
  Array.from({ length: n }, (_, i) => {
    const t = ((from + ((to - from) * i) / (n - 1)) * Math.PI) / 180;
    return `M${n1(cx + a * Math.cos(t))} ${n1(cy + a * Math.sin(t))}L${n1(cx + b * Math.cos(t))} ${n1(cy + b * Math.sin(t))}`;
  }).join('');
/** Numbers that look like chance and are always the same. */
const some = (i: number, k: number) => {
  const x = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453;
  return x - Math.floor(x);
};

const CRESCENT = 'M222 208A72 72 0 1 1 158 96a58 58 0 0 0 64 112Z';
const LEAF = 'M0-30C18-12 18 12 0 30-18 12-18-12 0-30Z';
const LEAVES = [[180, 92, 0], [138, 120, -42], [222, 120, 42], [128, 168, -70], [232, 168, 70]] as const;
const CLOUD = 'M0 40q-2-22 22-22 8-20 32-16 16-14 34 0 26-4 30 18 16 2 14 20Z';
const cloud = (x: number, y: number, k: number, f: string, o: number, s: number, from: number, way: 1 | -1 = 1): Layer => ({
  box: [x - 1, y - 6 * k, 136 * k + 2, 46 * k],
  shapes: [{ d: CLOUD, f, o, t: `translate(${x} ${y}) scale(${k})` }],
  move: { s, from, keys: [[0, { x: way > 0 ? -x - 140 * k : 364 - x }], [1, { x: way > 0 ? 364 - x : -x - 140 * k }]] },
});
/** Stars of the night in three groups, each seen and unseen in its own time. */
const night = (to: number): Layer[] =>
  [0, 1, 2].map((g) => ({
    box: [0, 0, 360, to],
    shapes: [{ d: Array.from({ length: 15 }, (_, i) => circle(n1(some(i * 3 + g, 1) * 350 + 5), n1(some(i * 3 + g, 2) * (to - 12) + 6), i % 5 === 0 ? 1.9 : 1.1)).join(''), f: '#fff' }],
    move: { s: 6 + g * 2, wave: { o: [-0.36, 2 + g, g / 3] } },
  }));
const windows = (at: readonly (readonly [number, number])[]): Layer[] =>
  at.map(([x, y], i) => ({ box: [x - 8, y, 16, 24], shapes: [{ d: `M${x - 6} ${y + 22}v-14a6 7 0 0 1 12 0v14Z`, f: '#ffcf6b' }], move: { s: 7 + i, wave: { o: [-0.17, 3, i / 5] } } }));
const sea = (y: number, f: string, s: number, high: number): Layer => ({
  box: [0, y - high, 540, 410 - y + high],
  shapes: [{ d: `M0 ${y}${`q45-${high} 90 0t90 0`.repeat(3)}V410H0Z`, f }],
  move: { s, keys: [[0, { x: 0 }], [1, { x: -180 }]] },
});
const ring = (x: number, y: number, rx: number, s: number, from: number, c: string, w: number): Layer => ({
  box: [x - rx - 4, y - rx * 0.3 - 4, 2 * rx + 8, rx * 0.6 + 8],
  shapes: [{ d: oval(x, y, rx, n1(rx * 0.3)), s: c, w }],
  move: { s, from, keys: [[0, { kx: 0.15, ky: 0.15, o: 0 }], [0.2, { o: 1, kx: 0.32, ky: 0.32 }], [1, { kx: 1.05, ky: 1.05, o: 0 }]] },
});

export const SCENES: readonly Scene[] = [
  // A drop of water.
  {
    sky: ['#1c3763'],
    field: true,
    layers: [
      ...[0.2, 0.53, 0.86].map((from) => ring(180, 228, 140, 3.6, from, '#8fc4ea', 3)),
      {
        box: [150, 76, 60, 92],
        shapes: [{ d: 'M180 78c17 27 27 43 27 60a27 27 0 0 1-54 0c0-17 10-33 27-60Z', f: '#8fc4ea' }],
        pin: [180, 165],
        move: { s: 3.6, from: 0.3, keys: [[0, { y: -60, o: 0 }], [0.14, { y: -34, o: 1 }], [0.34, { y: 0, o: 1 }], [0.5, { y: 58, o: 1 }], [0.54, { y: 66, kx: 1.5, ky: 0.15, o: 0 }], [1, { y: -60, o: 0 }]] },
      },
    ],
  },
  // The sun behind the dunes.
  {
    sky: ['#7c4a12'],
    field: true,
    layers: [
      { box: [64, 70, 232, 232], shapes: [{ d: rays(14, 0, 334.3, 88, 110, 180, 186), s: '#f0c65a', w: 6 }], pin: [180, 186], move: { s: 48, keys: [[0, { r: 0 }], [1, { r: 360 }]] } },
      { box: [112, 118, 136, 136], shapes: [{ d: circle(180, 186, 66), f: '#f0c65a' }], move: { s: 6, wave: { kx: [0.03, 2], ky: [0.03, 2] } } },
      { box: [0, 170, 360, 230], shapes: [{ d: 'M0 196q90-26 180 0t180 0v204H0Z', f: '#59340b' }] },
    ],
  },
  // A seedling.
  {
    sky: ['#0f5a43'],
    field: true,
    layers: [
      { box: [112, 122, 136, 138], shapes: [{ d: 'M180 250V130M120 252h120', s: '#f3e2b6', w: 8 }] },
      ...LEAVES.map(([x, y, r], i): Layer => {
        const t = (r * Math.PI) / 180;
        return { box: [x - 34, y - 34, 68, 68], shapes: [{ d: LEAF, f: '#7fd0a6', t: `translate(${x} ${y}) rotate(${r})` }], pin: [n1(x - 30 * Math.sin(t)), n1(y + 30 * Math.cos(t))], move: { s: 9, wave: { r: [i % 2 ? 8 : -7, i % 3 ? 3 : 2, i / 5] } } };
      }),
    ],
  },
  // The crescent.
  {
    sky: ['#4b2f63'],
    field: true,
    layers: [
      { box: [70, 84, 156, 160], shapes: [{ d: CRESCENT, f: '#f3e2b6' }], move: { s: 9, wave: { r: [5, 1] } } },
      ...([[236, 120, 11], [270, 166, 7], [88, 84, 6], [304, 92, 5], [70, 214, 7]] as const).map(([x, y, r], i): Layer => ({ box: [x - 17, y - 17, 34, 34], shapes: [{ d: star(x, y, r), f: '#fff' }], move: { s: 6 + i, wave: { o: [-0.35, 2, i / 5], kx: [0.14, 2, i / 5], ky: [0.14, 2, i / 5] } } })),
    ],
  },
  // An open book, its page turned.
  {
    sky: ['#0e4f5c'],
    field: true,
    layers: [
      { box: [84, 74, 192, 160], shapes: [{ d: 'M180 96c-26-16-60-20-92-16v132c32-4 66 0 92 16 26-16 60-20 92-16V80c-32-4-66 0-92 16Z', f: '#f3e2b6' }, { d: 'M180 96v132M106 108c20-1 38 2 56 9M106 136c20-1 38 2 56 9M106 164c20-1 38 2 56 9M254 108c-20-1-38 2-56 9M254 136c-20-1-38 2-56 9M254 164c-20-1-38 2-56 9', s: '#0e4f5c', w: 4 }] },
      { box: [84, 74, 192, 160], shapes: [{ d: 'M180 96c26-16 60-20 92-16v132c-32-4-66 0-92 16Z', f: '#f3e2b6' }, { d: 'M180 96v132M254 108c-20-1-38 2-56 9M254 136c-20-1-38 2-56 9M254 164c-20-1-38 2-56 9', s: '#0e4f5c', w: 4 }], move: { s: 5, keys: [[0, { kx: 1, ky: 1 }], [0.35, { kx: 1, ky: 1 }], [0.5, { kx: 0.02, ky: 1.06 }], [0.65, { kx: -1, ky: 1 }], [1, { kx: -1, ky: 1 }]] } },
    ],
  },
  // A lantern.
  {
    sky: ['#6b2f2a'],
    field: true,
    layers: [
      { box: [60, 20, 240, 240], shapes: [{ d: circle(180, 142, 112), f: '#ffd25e', glow: true, o: 0.6 }], pin: [180, 0], move: { s: 8, wave: { r: [5, 2], o: [-0.14, 7] } } },
      { box: [144, 0, 72, 202], shapes: [{ d: 'M180 0v86', s: '#f0c65a', w: 4 }, { d: 'M158 86h44l12 22v62l-20 26h-28l-20-26v-62Z', f: '#f0c65a' }], pin: [180, 0], move: { s: 8, wave: { r: [5, 2] } } },
      { box: [158, 112, 44, 60], shapes: [{ d: 'M180 116c12 16 18 24 18 34a18 18 0 0 1-36 0c0-10 6-18 18-34Z', f: '#fff6dc' }], pin: [180, 0], move: { s: 8, wave: { r: [5, 2], o: [-0.12, 9] } } },
    ],
  },
  // A mosque by day.
  {
    sky: ['#23415c'],
    field: true,
    layers: [
      cloud(40, 92, 1, '#dbe7f2', 0.35, 46, 0.3),
      cloud(200, 150, 0.8, '#dbe7f2', 0.28, 60, 0.7, -1),
      { box: [0, 120, 360, 280], shapes: [{ d: 'M0 262h52V150l13-22 13 22v112h34c0-50 40-66 60-96 4-6 6-10 8-16 2 6 4 10 8 16 20 30 60 46 60 96h34V150l13-22 13 22v112h52v138H0Z', f: '#dbe7f2', o: 0.92 }, { d: 'M180 150v-24', s: '#f0c65a', w: 4 }] },
    ],
  },
  // A heart.
  {
    sky: ['#5a5120'],
    field: true,
    layers: [
      { box: [30, 0, 300, 134], shapes: [{ d: rays(9, 190, 350, 128, 146, 180, 150), s: '#f0c65a', w: 5 }], pin: [180, 150], move: { s: 5, wave: { o: [-0.3, 3], kx: [0.03, 3], ky: [0.03, 3] } } },
      { box: [98, 78, 164, 140], shapes: [{ d: 'M180 214c-52-34-78-60-78-92a40 40 0 0 1 78-14 40 40 0 0 1 78 14c0 32-26 58-78 92Z', f: '#f0c65a' }], move: { s: 1.9, keys: [[0, { kx: 1, ky: 1 }], [0.12, { kx: 1.07, ky: 1.07 }], [0.24, { kx: 0.99, ky: 0.99 }], [0.36, { kx: 1.04, ky: 1.04 }], [0.5, { kx: 1, ky: 1 }], [1, { kx: 1, ky: 1 }]] } },
    ],
  },
  // The mosque at night.
  {
    sky: ['#0c1434', '#2c3d78', '#6a5a8c'],
    layers: [
      ...night(216),
      { box: [142, 40, 66, 68], shapes: [{ d: CRESCENT, f: '#fff3cf', t: 'translate(116 8) scale(.4)' }], move: { s: 10, wave: { r: [4, 1] } } },
      { box: [292, 18, 46, 30], shapes: [{ d: 'M296 44 334 22', s: '#fff', w: 2 }], move: { s: 8, from: 0.1, keys: [[0, { o: 0 }], [0.8, { x: 0, y: 0, o: 0 }], [0.82, { o: 1 }], [0.9, { x: -190, y: 110, o: 0 }], [1, { o: 0 }]] } },
      cloud(20, 150, 0.9, '#c7cff0', 0.16, 56, 0.35),
      cloud(230, 112, 0.75, '#c7cff0', 0.14, 70, 0.6, -1),
      { box: [0, 122, 360, 278], shapes: [{ d: 'M0 268h52V150l13-26 13 26v118h30c0-56 44-70 64-104 4-7 6-12 8-20 2 8 4 13 8 20 20 34 64 48 64 104h30V150l13-26 13 26v118h52v132H0Z', f: '#101a38' }] },
      ...windows([[65, 172], [295, 172], [152, 226], [180, 216], [208, 226]]),
    ],
  },
  // Sunrise over the sea.
  {
    sky: ['#f7b267', '#f79d65', '#e4677a'],
    layers: [
      { box: [40, 54, 280, 280], shapes: [{ d: circle(180, 194, 138), f: '#fff3c9', glow: true }], move: { s: 10, wave: { kx: [0.06, 1], ky: [0.06, 1], y: [-9, 1] } } },
      { box: [132, 146, 96, 96], shapes: [{ d: circle(180, 194, 46), f: '#fff0bd' }], move: { s: 10, wave: { y: [-9, 1] } } },
      { box: [40, 74, 100, 44], shapes: [{ d: 'M52 88q8-10 15 0 8-10 15 0M92 108q8-10 15 0 8-10 15 0M44 112q7-8 13 0 7-8 13 0', s: '#7a2e3f', w: 3 }], move: { s: 30, from: 0.35, keys: [[0, { x: -150, y: 14 }], [0.5, { y: -12 }], [1, { x: 330, y: 8 }]] } },
      sea(238, '#b8475f', 11, 15),
      sea(266, '#8a3350', 8, 14),
      sea(300, '#5d2440', 6, 13),
    ],
  },
  // Rain over the hills.
  {
    sky: ['#37536a', '#1d3b3c'],
    layers: [
      cloud(30, 60, 1.5, '#a9bfcd', 0.45, 64, 0.35),
      cloud(190, 96, 1.2, '#a9bfcd', 0.38, 52, 0.6, -1),
      { box: [0, 250, 360, 150], shapes: [{ d: 'M0 300q90-50 190-20t170-26v146H0Z', f: '#1f6147' }, { d: 'M0 330q110-34 360 0v70H0Z', f: '#164a37' }] },
      { box: [-10, -130, 380, 530], shapes: [{ d: Array.from({ length: 19 }, (_, i) => [0, 1, 2, 3].map((k) => `M${n1(some(i, 3) * 372)} ${n1(some(i, 4) * 114 - 128 + 130 * k)}l-3 15`).join('')).join(''), s: '#d6e9f3', w: 1.8, o: 0.65 }], move: { s: 0.6, keys: [[0, { y: 0 }], [1, { y: 130 }]] } },
      ring(90, 348, 22, 1.5, 0.1, '#d6e9f3', 1.5),
      ring(214, 362, 22, 1.5, 0.45, '#d6e9f3', 1.5),
      ring(292, 344, 22, 1.5, 0.8, '#d6e9f3', 1.5),
    ],
  },
  // A garden.
  {
    sky: ['#7cc9bf', '#e9f0c4'],
    layers: [
      { box: [22, 24, 120, 120], shapes: [{ d: circle(82, 84, 58), f: '#fff1b8', glow: true }, { d: circle(82, 84, 28), f: '#fff1b8' }], move: { s: 8, wave: { kx: [0.05, 1], ky: [0.05, 1] } } },
      cloud(150, 40, 0.9, '#ffffff', 0.6, 58, 0.5),
      { box: [0, 146, 360, 254], shapes: [{ d: 'M0 250q100-54 200-14t160-20v184H0Z', f: '#5fae7b' }, { d: 'M0 292q120-36 360 4v110H0Z', f: '#35805a' }, { d: 'M214 306c4-50-2-96 6-150', s: '#6b4a2b', w: 13 }] },
      ...([[176, 142, 38], [264, 142, 40], [204, 86, 36], [246, 92, 34], [220, 118, 50]] as const).map(([x, y, r], i): Layer => ({
        box: [x - r - 1, y - r - 1, 2 * r + 2, 2 * r + 2],
        shapes: [{ d: circle(x, y, r), f: i % 2 ? '#2f7d4f' : '#348656' }, ...(i === 4 ? [] : [{ d: circle(x + 8, y + 12, 6), f: '#f2a33c' }])],
        pin: [220, 200],
        move: { s: 10, wave: { r: [2.4, 2, i / 9], x: [1.6, 3, i / 5] } },
      })),
      ...([[250, 0.05], [312, 0.4], [196, 0.7], [346, 0.88]] as const).map(([x, from]): Layer => ({ box: [x - 8, 0, 16, 20], shapes: [{ d: `M${x} 1c10 4 10 12 0 18-10-6-10-14 0-18Z`, f: '#c8d96a' }], move: { s: 9, from, keys: [[0, { x: 0, y: 60, r: 0, o: 0 }], [0.08, { o: 1 }], [0.5, { x: -50, r: 200 }], [0.92, { o: 1 }], [1, { x: -90, y: 380, r: 420, o: 0 }]] } })),
    ],
  },
  // The desert at night.
  {
    sky: ['#14193a', '#473a6b', '#b06a6a'],
    layers: [
      ...night(200),
      { box: [186, 24, 128, 128], shapes: [{ d: circle(250, 88, 62), f: '#fff3cf', glow: true, o: 0.6 }, { d: circle(250, 88, 30), f: '#fff3cf' }], move: { s: 8, wave: { o: [-0.06, 1] } } },
      { box: [0, 204, 360, 196], shapes: [{ d: 'M0 250q70-44 150-20 90 26 210-26v196H0Z', f: '#8a5a4a' }, { d: 'M0 300q120-58 230-16 70 26 130 0v116H0Z', f: '#6d4038' }, { d: 'M0 352q90-34 190-6t170-14v68H0Z', f: '#4d2b2b' }] },
      ...[0, 1, 2].map((i): Layer => ({ box: [0, 232 + i * 46, 120, 14], shapes: [{ d: `M4 ${240 + i * 46}q28-7 54 0t54 0`, s: '#f0d2a8', w: 1.6 }], move: { s: 9 + i * 2, from: i / 3, keys: [[0, { x: -130, o: 0 }], [0.3, { o: 0.5 }], [0.7, { o: 0.5 }], [1, { x: 370, o: 0 }]] } })),
    ],
  },
  // Mountains and clouds.
  {
    sky: ['#5f9fd0', '#cfe6f2'],
    layers: [
      { box: [224, 26, 112, 112], shapes: [{ d: circle(280, 82, 54), f: '#fffbe2', glow: true }, { d: circle(280, 82, 26), f: '#fffbe2' }], move: { s: 8, wave: { kx: [0.06, 1], ky: [0.06, 1] } } },
      cloud(40, 54, 1, '#ffffff', 0.75, 62, 0.35),
      { box: [0, 110, 360, 290], shapes: [{ d: 'M-10 300 96 134 168 240 232 166 370 300V400H-10Z', f: '#54738e' }, { d: 'M96 134 66 181l18-8 14 12 12-10 20 10ZM232 166l-26 30 14-3 12 9 14-8 18 6Z', f: '#f4fafd' }] },
      cloud(190, 196, 1.3, '#ffffff', 0.7, 48, 0.55, -1),
      { box: [0, 250, 360, 150], shapes: [{ d: 'M0 300q80-44 170-16t190-22v138H0Z', f: '#3f7a5c' }, { d: 'M0 346q120-40 360-4v58H0Z', f: '#2c5f48' }] },
      { box: [60, 148, 90, 30], shapes: [{ d: 'M70 166q8-10 15 0 8-10 15 0M108 156q7-8 13 0 7-8 13 0', s: '#2b4257', w: 2.6 }], move: { s: 26, from: 0.3, keys: [[0, { x: 320, y: 10 }], [0.5, { y: -14 }], [1, { x: -170, y: 4 }]] } },
    ],
  },
];
export const COVERS = SCENES.length;

const AT_REST: Pose = { x: 0, y: 0, r: 0, kx: 1, ky: 1, o: 1 };
const PARTS = Object.keys(AT_REST) as Part[];
/** What moves of a layer: the rest need not be told to the phone. */
export const partsOf = (m: Motion): Part[] => PARTS.filter((p) => m.wave?.[p] || m.keys?.some(([, k]) => k[p] !== undefined));
/** Where it is at `u` of its turn, 0 to 1. Seen is never more than whole: its wave goes down from there. */
export function poseAt(m: Motion | undefined, u: number): Pose {
  if (!m) return AT_REST;
  const out: Record<Part, number> = { ...AT_REST };
  for (const p of PARTS) {
    const w = m.wave?.[p];
    if (w) out[p] += p === 'o' ? w[0] * (1 - Math.cos(2 * Math.PI * (w[1] * u + (w[2] ?? 0)))) : w[0] * Math.sin(2 * Math.PI * (w[1] * u + (w[2] ?? 0)));
    const said = m.keys?.filter(([, k]) => k[p] !== undefined);
    if (!said?.length) continue;
    const at = (u + (m.from ?? 0)) % 1;
    const next = said.find(([t]) => t >= at) ?? said[said.length - 1]!;
    const before = [...said].reverse().find(([t]) => t <= at) ?? said[0]!;
    const [a, b] = [before[1][p]!, next[1][p]!];
    out[p] = next[0] > before[0] ? a + ((b - a) * (at - before[0])) / (next[0] - before[0]) : a;
  }
  return out;
}
/** The moments at which a motion is told to the phone or the browser, which draw straight lines between them. */
export function momentsOf(m: Motion): readonly number[] {
  const most = Math.max(0, ...Object.values(m.wave ?? {}).map((w) => w[1]));
  const even = most ? Array.from({ length: most * 12 + 1 }, (_, i) => i / (most * 12)) : [0, 1];
  const turns = (m.keys ?? []).map(([t]) => (t - (m.from ?? 0) + 1) % 1);
  // Where its turn ends and begins again, a hair before and after: it jumps there, unseen.
  const jump = m.keys && m.from ? [1 - m.from - 1e-4, 1 - m.from + 1e-4] : [];
  return [...new Set([...even, ...turns, ...jump].map((t) => Math.round(t * 1e5) / 1e5))].filter((t) => t >= 0 && t <= 1).sort((a, b) => a - b);
}
export const pinOf = (l: Layer): readonly [number, number] => l.pin ?? [l.box[0] + l.box[2] / 2, l.box[1] + l.box[3] / 2];
/** A layer where it stands at a moment, for a picture that does not move. */
export function standing(l: Layer, u = 0): { readonly transform: string; readonly opacity: number } {
  const p = poseAt(l.move, u);
  const [px, py] = pinOf(l);
  return { transform: `translate(${n1(px + p.x)} ${n1(py + p.y)}) rotate(${n1(p.r)}) scale(${Math.round(p.kx * 1000) / 1000} ${Math.round(p.ky * 1000) / 1000}) translate(${-px} ${-py})`, opacity: Math.round(p.o * 1000) / 1000 };
}
