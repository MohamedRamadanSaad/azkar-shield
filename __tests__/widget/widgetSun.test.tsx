/**
 * The sun and the moon on every widget's arc are drawn whole (Mohamed, 21 Dec 07:23: «الشمس متاكلة،
 * فين التست»): on every widget, at every size from the smallest (2×2, 3×2, 4×2 on a 320-wide phone)
 * to a tablet cell, at the default and the large widget text, from sunrise to sunset every 5 % and at
 * night, the disc with its glow lies inside the drawing, above the horizon and off every word; it
 * moves on as the day goes; and the part of the path already travelled is drawn.
 */
import { DEFAULT_SETTINGS } from '../../src/domain/settings';
import { EMPTY_PROGRESS } from '../../src/domain/progress';
import { buildSnapshot, withWeather, type Snapshot } from '../../src/domain/snapshot';
import { roundCoord } from '../../src/domain/weather';
import type { Settings } from '../../src/domain/types';
import { discFits, fitDisc, placeDisc, sunReach } from '../../src/art/discPlace';
import { arcSvg } from '../../src/art/sky';
import { prayerArcSvg } from '../../src/widget/prayerArt';
import { PRAYER_WIDGET_NAMES } from '../../src/widget/PrayerWidgets';
import { WIDGET_NAMES } from '../../src/widget/ShieldWidgets';
import { renderWidgetFor } from '../../src/widget/widgetTaskHandler';
import type { Rect } from '../../src/art/weatherOver';
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { buildWidgetTree } = require('react-native-android-widget/lib/commonjs/api/build-widget-tree');

type Node = { type: string; props: Record<string, unknown>; children?: Node[] };
const flatten = (n: Node): Node[] => [n, ...(n.children ?? []).flatMap(flatten)];

const SET: Settings = { ...DEFAULT_SETTINGS, onboarded: true, language: 'ar' };
const DAY = new Date(2026, 11, 21, 7, 23);
function base(lang: Settings['language']): Snapshot {
  const s = { ...SET, language: lang };
  const reading = { at: DAY.getTime() - 60_000, lat: roundCoord(s.location.latitude), lon: roundCoord(s.location.longitude), temp: 6, max: 18, min: 5, code: 0, day: true };
  return withWeather(buildSnapshot(DAY, s, EMPTY_PROGRESS), reading, DAY.getTime());
}
// The hadith and the alerts have no sky.
const NAMES = [...Object.values(WIDGET_NAMES).filter((n) => n !== WIDGET_NAMES.hadith && n !== WIDGET_NAMES.alerts), ...(Object.values(PRAYER_WIDGET_NAMES) as string[])];
const SIZES = [
  { width: 110, height: 110 },
  { width: 150, height: 110 },
  { width: 180, height: 110 },
  { width: 250, height: 110 },
  { width: 300, height: 150 },
  { width: 340, height: 200 },
  { width: 420, height: 280 },
];
/** The smallest size Android lets each widget be resized to (app.json: minResizeWidth/Height, else minWidth/Height). */
const MIN: Record<string, { width: number; height: number }> = {
  AzkarTimes: { width: 250, height: 110 },
  AzkarShield: { width: 110, height: 110 },
  AzkarBoard: { width: 250, height: 180 },
  AzkarWird: { width: 250, height: 110 },
  AzkarAll: { width: 250, height: 110 },
  AzkarHadith: { width: 250, height: 110 },
  AzkarAlerts: { width: 250, height: 110 },
  PrayerWide: { width: 180, height: 110 },
  PrayerLine: { width: 180, height: 110 },
  PrayerList: { width: 250, height: 110 },
  PrayerArc: { width: 250, height: 110 },
  PrayerTimes: { width: 110, height: 110 },
};
const PLACES = Array.from({ length: 21 }, (_, i) => i / 20);

const asRect = (t: string): Rect => {
  const [x, y, w, h] = t.split(',').map(Number);
  return { x, y, w, h };
};
const rects = (t: string) => (t ? t.split(';').map(asRect) : []);
const over = (a: Rect, b: Rect) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

function arcs(tree: Node) {
  return flatten(tree)
    .filter((n) => n.type === 'SvgWidget')
    .map((n) => String(n.props.svgString ?? n.props.svg ?? ''))
    .filter((svg) => svg.includes('<!--bounds'))
    .map((svg) => {
      const bounds = /<!--bounds ([\d.]+) ([\d.]+)-->/.exec(svg)!;
      const clip = /<!--clip bottom=([\d.]+) holes=([^>]*)-->/.exec(svg);
      const reach = /<!--reach ([\d.,-]+)-->/.exec(svg);
      const el = /<!--elapsed ([\d.]+)-->/.exec(svg);
      return {
        box: { w: Number(bounds[1]) },
        bottom: Number(bounds[2]),
        reach: reach ? asRect(reach[1]) : null,
        // The clip's holes are the words, a dp larger all round; the disc keeps a dp off the words themselves.
        words: clip ? rects(clip[2]) : [],
        elapsed: el ? Number(el[1]) : 0,
      };
    });
}

describe('the sun and the moon on the widgets are drawn whole', () => {
  it('places a disc only where it fits whole, and smaller when it fits nowhere', () => {
    const line = (t: number) => ({ x: 10 + 80 * t, y: 50 });
    const word = { x: 40, y: 40, w: 20, h: 20 };
    const at = placeDisc(line, 0.5, 8, 100, 100, [word])!;
    expect(discFits(at.x, at.y, 8, 100, 100, [word])).toBe(true);
    // Rise and set: the ends of the stretch where it fits.
    expect(placeDisc(line, 0, 8, 100, 100, [])!.x).toBeCloseTo(10, 0);
    expect(placeDisc(line, 1, 8, 100, 100, [])!.x).toBeCloseTo(90, 0);
    // Too tall for the box: a smaller disc.
    const f = fitDisc(line, 0.5, 12, sunReach, 100, 60, []);
    expect(sunReach(f.r) + 50).toBeLessThanOrEqual(60.01);
  });

  it('the dashboard and the prayer arcs at sunrise keep the whole sun inside, the elapsed line drawn', () => {
    for (const svg of [
      arcSvg({ sun: { progress: 0.06 }, moon: null }, '#fff', 110, 68, undefined, 'clear', [{ x: 8, y: 44, w: 94, h: 22 }, { x: 36, y: 26, w: 38, h: 17 }]),
      prayerArcSvg({ sun: { progress: 0.06 }, moon: null } as unknown as Parameters<typeof prayerArcSvg>[0], 180, 80),
    ]) {
      const r = asRect(/<!--reach ([\d.,-]+)-->/.exec(svg)![1]);
      expect(r.x).toBeGreaterThanOrEqual(-0.01);
      expect(r.y).toBeGreaterThanOrEqual(-0.01);
      expect(svg).toMatch(/<!--elapsed 0\.\d*[1-9]/);
    }
  });

  it('knows every widget\'s smallest size as app.json declares it', () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const app = require('../../app.json');
    const found: Record<string, { width: number; height: number }> = {};
    const walk = (o: unknown): void => {
      if (Array.isArray(o)) o.forEach(walk);
      else if (o && typeof o === 'object') {
        const w = (o as { widgets?: unknown }).widgets;
        if (Array.isArray(w))
          for (const x of w as Record<string, string>[])
            found[x.name] = { width: parseInt(x.minResizeWidth ?? x.minWidth, 10), height: parseInt(x.minResizeHeight ?? x.minHeight, 10) };
        Object.values(o).forEach(walk);
      }
    };
    walk(app);
    expect(found).toEqual(MIN);
    for (const name of NAMES) expect([name, !!MIN[name]]).toEqual([name, true]);
  });

  it('on every widget, size, text size, place from sunrise to sunset and at night: whole, above the horizon, off the words, moving on', () => {
    let checked = 0;
    for (const lang of ['ar', 'en'] as const) {
      const b = base(lang);
      for (const night of [false, true])
        for (const font of [1, 1.3]) {
          if (lang === 'en' && font !== 1) continue;
          for (const name of NAMES)
            for (const size of SIZES) {
              const min = MIN[name];
              if (min && (size.width < min.width || size.height < min.height)) continue;
              // «الكل في واحد» draws the dashboard's own card in a narrower room: one phone's size is enough here.
              if (name === WIDGET_NAMES.all && size.width !== 340) continue;
              let lastT = -1;
              const xs: number[] = [];
              let boxW = 0;
              for (const at of PLACES) {
                const s: Snapshot = {
                  ...b,
                  font,
                  sky: { ...b.sky, sun: night ? null : { progress: at }, moon: night ? { progress: at, fraction: 0.6, waxing: true } : null } as Snapshot['sky'],
                };
                const where = { name, size, font, lang, night, at };
                for (const a of arcs(buildWidgetTree(renderWidgetFor(name, s, size)))) {
                  checked += 1;
                  // Always a disc: the sun by day, the moon by night.
                  expect([where, !!a.reach]).toEqual([where, true]);
                  const d = a.reach!;
                  expect([where, d.x >= -0.05, d.y >= -0.05, d.x + d.w <= a.box.w + 0.05, d.y + d.h <= a.bottom + 0.05]).toEqual([where, true, true, true, true]);
                  // Off every word: the words are the holes less their dp of gap.
                  for (const h of a.words) {
                    const w = { x: h.x + 1, y: h.y + 1, w: h.w - 2, h: h.h - 2 };
                    const cx = d.x + d.w / 2;
                    const cy = d.y + d.h / 2;
                    const rr = d.w / 2;
                    const dx = Math.max(w.x - cx, 0, cx - (w.x + w.w));
                    const dy = Math.max(w.y - cy, 0, cy - (w.y + w.h));
                    if (dx * dx + dy * dy < rr * rr - 0.05) throw new Error(JSON.stringify({ where, reach: d, word: w, over: over(d, w) }));
                  }
                  // The path travelled is drawn once the day has begun, and the disc never goes back.
                  if (at > 0) expect([where, a.elapsed > 0]).toEqual([where, true]);
                  expect([where, a.elapsed + 0.0001 >= lastT]).toEqual([where, true]);
                  lastT = a.elapsed;
                  xs.push(d.x + d.w / 2);
                  boxW = a.box.w;
                }
              }
              // It travels: from sunrise to sunset it crosses at least half the drawing, never standing in one place;
              // on the dashboard's smallest cell (250 × 110), whose dome has no room above the next prayer, a
              // third of it, as the board «azkartimesarc» showed for design ج.
              const least = name === 'AzkarTimes' && size.height <= 110 ? 0.3 : 0.5;
              // «خط اليوم» places it by the clock among the prayers, not along an arc: its own test (prayerWidgets).
              if (xs.length && name !== 'PrayerLine') expect([name, size, font, lang, night, xs[xs.length - 1] - xs[0] >= least * boxW]).toEqual([name, size, font, lang, night, true]);
            }
        }
    }
    expect(checked).toBeGreaterThan(1000);
  });
});
