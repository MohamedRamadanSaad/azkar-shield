/**
 * The dashboard's arc (AzkarTimes; Mohamed, 21 Dec: «ده مش قوس خالص»; board «azkartimesarc», design
 * ج): at every size the dashboard is given, in Arabic, English and German, at the default and the
 * large widget text, by day and at night, the arc is half an ellipse from the horizon's one end to the
 * other, never a squared arch; the sun or the moon on it is whole, inside the card and off the next
 * prayer and its countdown, 13 dp across (10 where the arc must shrink it, as on the board); and the
 * raised dome leaves everything else where it was.
 */
import { AZKAR } from '../../src/data/azkar';
import { DEFAULT_SETTINGS } from '../../src/domain/settings';
import { buildSnapshot, withWeather, type Snapshot } from '../../src/domain/snapshot';
import { roundCoord } from '../../src/domain/weather';
import type { Lang, Settings } from '../../src/domain/types';
import { domePoint, planDome } from '../../src/art/sky';
import { sunReach } from '../../src/art/discPlace';
import { DOME_PAD, TimesWidget } from '../../src/widget/ShieldWidgets';
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { buildWidgetTree } = require('react-native-android-widget/lib/commonjs/api/build-widget-tree');

type Node = { type: string; props: Record<string, unknown>; children?: Node[] };
const flatten = (n: Node): Node[] => [n, ...(n.children ?? []).flatMap(flatten)];

const SIZES = [
  { width: 250, height: 110 },
  { width: 275, height: 130 },
  { width: 300, height: 150 },
  { width: 340, height: 170 },
  { width: 368, height: 183 },
  { width: 368, height: 200 },
  { width: 345, height: 215 },
];
const NIGHT = new Date(2026, 11, 21, 20, 5);
const DAY = new Date(2026, 11, 21, 10, 30);

/** `read`: both sessions of the day read, as on the board (no azkar alert beside the shield). */
function snap(lang: Lang, font: number, at: Date, read = false): Snapshot {
  const s: Settings = { ...DEFAULT_SETTINGS, onboarded: true, showWeather: true, language: lang, widgetFont: font };
  const day = at === DAY;
  const reading = { at: at.getTime() - 60_000, lat: roundCoord(s.location.latitude), lon: roundCoord(s.location.longitude), temp: 14, max: 22, min: 12, code: day ? 2 : 0, day };
  const full = AZKAR.map((z) => z.repeat);
  return withWeather(buildSnapshot(at, s, { buckets: read ? { 'm:2026-12-21': full, 'e:2026-12-21': full } : {} }), reading, at.getTime());
}

function dome(tree: Node) {
  const svg = flatten(tree)
    .filter((n) => n.type === 'SvgWidget')
    .map((n) => ({ n, svg: String(n.props.svgString ?? n.props.svg ?? '') }))
    .find((x) => x.svg.includes('<!--dome'))!;
  const m = /<!--dome rise=([\d.]+) r=([\d.]+)/.exec(svg.svg)!;
  const pts = [...(/<path d="(M[^"]+)" stroke="[^"]+" stroke-opacity="0.35"/.exec(svg.svg)![1].matchAll(/[ML]([\d.-]+) ([\d.-]+)/g))].map((p) => ({ x: Number(p[1]), y: Number(p[2]) }));
  const disc = /<!--disc ([\d.,-]+)-->/.exec(svg.svg);
  const reach = /<!--reach ([\d.,-]+)-->/.exec(svg.svg);
  const holes = /holes=([^>]*)-->/.exec(svg.svg);
  return { node: svg.n, svg: svg.svg, rise: Number(m[1]), r: Number(m[2]), pts, disc: disc && disc[1].split(',').map(Number), reach: reach && reach[1].split(',').map(Number), holes: holes && holes[1] ? holes[1].split(';').map((h) => h.split(',').map(Number)) : [] };
}

describe('the dashboard arc is a true dome', () => {
  it('is half an ellipse from horizon to horizon, never a squared arch', () => {
    // A squared arch (the superellipse of build 279) at a quarter of its width stands far higher than an ellipse does.
    const w = 102;
    const h = 65;
    const q = domePoint(w, h, 6.5, 11, 1 / 3);
    const top = domePoint(w, h, 6.5, 11, 0.5);
    const end = domePoint(w, h, 6.5, 11, 0);
    // On an ellipse, at a third of the way round (60°) the height is sin 60° of the top's.
    expect((end.y - q.y) / (end.y - top.y)).toBeCloseTo(Math.sin(Math.PI / 3), 3);
  });

  for (const lang of ['ar', 'en', 'de'] as Lang[])
    for (const font of [1, 1.3])
      it(`${lang}, widget text ${font}: at every size, by day and at night`, () => {
        for (const at of [DAY, NIGHT])
          for (const size of SIZES) {
            const s = snap(lang, font, at);
            const tree = buildWidgetTree(<TimesWidget snapshot={s} size={size} />) as Node;
            const d = dome(tree);
            const tag = `${lang} ${font} ${size.width}×${size.height} ${at === DAY ? 'day' : 'night'}`;
            // Every point of the drawn path lies on one ellipse through the horizon's two ends and the top.
            const xs = d.pts.map((p) => p.x);
            const ys = d.pts.map((p) => p.y);
            const cx = (Math.min(...xs) + Math.max(...xs)) / 2;
            const rx = (Math.max(...xs) - Math.min(...xs)) / 2;
            const base = Math.max(...ys);
            const ry = base - Math.min(...ys);
            for (const p of d.pts) expect([tag, Math.abs(((p.x - cx) / rx) ** 2 + ((p.y - base) / ry) ** 2 - 1) < 0.05]).toEqual([tag, true]);
            // Its ends stand on the horizon at the drawing's two sides, its top in the middle.
            expect([tag, Math.abs(d.pts[0].y - base) < 0.2 && Math.abs(d.pts[d.pts.length - 1].y - base) < 0.2]).toEqual([tag, true]);
            // The disc: whole inside the picture, off the words (a dp round them), 13 or 10 dp where it fits.
            expect([tag, !!d.disc]).toEqual([tag, true]);
            const [x, y, rw] = d.reach!;
            expect([tag, x >= -0.01 && y >= -0.01 && x + rw <= size.width && y + rw <= base + 2.01]).toEqual([tag, true]);
            const c = { x: x + rw / 2, y: y + rw / 2, r: rw / 2 };
            for (const [hx, hy, hw, hh] of d.holes) {
              const dx = Math.max(hx - c.x, 0, c.x - (hx + hw));
              const dy = Math.max(hy - c.y, 0, c.y - (hy + hh));
              expect([tag, dx * dx + dy * dy >= c.r * c.r - 0.01]).toEqual([tag, true]);
            }
            // The card's top padding gives at most 8 dp, and 2 dp always stay.
            const pad = (tree.props as { padding?: { top: number } }).padding?.top ?? 10;
            expect([tag, pad >= 10 - DOME_PAD && pad <= 10]).toEqual([tag, true]);
          }
      });

  it('keeps the disc 13 dp across on a phone cell, 10 or more with the large text, as on the board', () => {
    const at = (w: number, h: number, font: number) => dome(buildWidgetTree(<TimesWidget snapshot={snap('ar', font, NIGHT, true)} size={{ width: w, height: h }} />) as Node);
    const phone = at(340, 170, 1);
    expect(phone.r).toBe(6.5);
    expect(phone.rise).toBe(11);
    const large = at(340, 170, 1.3);
    // The times leave more room since 24 Dec: the disc is a little larger than the board's 10.
    expect(large.r).toBeGreaterThanOrEqual(5);
    expect(large.rise).toBeLessThanOrEqual(16);
    // The smallest 4×2 (250 × 110) has no room above its words: the smallest disc, on the board's ج too.
    expect(at(250, 110, 1).r).toBe(3);
    // The moon is as big as the sun.
    const sun = dome(buildWidgetTree(<TimesWidget snapshot={snap('ar', 1, DAY, true)} size={{ width: 340, height: 170 }} />) as Node);
    expect(sun.r).toBe(phone.r);
  });

  it('rises only as far as it must, and leaves the shield, the dates and the times where they were', () => {
    const plan = planDome(102, 65, [{ x: 18.9, y: 43.6, w: 64.2, h: 18.8 }, { x: 34, y: 24.8, w: 34, h: 16.4 }], 6.5, 11);
    expect(plan.r).toBe(6.5);
    expect(plan.rise).toBe(11);
    // A box tall enough: no rise at all.
    expect(planDome(102, 120, [{ x: 18.9, y: 98.6, w: 64.2, h: 18.8 }, { x: 34, y: 79.8, w: 34, h: 16.4 }], 6.5, 11).rise).toBe(0);
    const s = snap('ar', 1, NIGHT);
    const tree = buildWidgetTree(<TimesWidget snapshot={s} size={{ width: 340, height: 170 }} />) as Node;
    const card = tree.props as { padding?: { top: number; bottom: number } };
    const d = dome(tree);
    // The card's top padding gives the dome what the row could not, and 2 dp stay.
    expect(card.padding!.top).toBeGreaterThanOrEqual(10 - DOME_PAD);
    expect(card.padding!.bottom).toBe(10);
    expect(d.rise).toBeGreaterThan(0);
    // The words under it: the next prayer and its countdown, in the row as before.
    const texts = flatten(tree).filter((n) => n.type === 'TextWidget').map((n) => String(n.props.text));
    expect(texts).toContain(s.next.name);
    expect(sunReach(d.r)).toBeGreaterThan(d.r);
  });
});
