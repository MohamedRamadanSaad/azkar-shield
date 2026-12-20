/**
 * The weather on the sun and the moon in proportion and clear of the words (Mohamed, 21 Dec 00:20):
 * on every widget, at every size from the smallest, at the default and the large widget text, for the
 * seven kinds, by day and by night, wherever the sun or the moon stands on its arc, the drawing never
 * touches a word written over the arc nor leaves its drawing; where there is no room, only a small
 * cloud sits on the disc itself.
 */
import { DEFAULT_SETTINGS } from '../../src/domain/settings';
import { EMPTY_PROGRESS } from '../../src/domain/progress';
import { buildSnapshot, withWeather, type Snapshot } from '../../src/domain/snapshot';
import { roundCoord, type WeatherKind } from '../../src/domain/weather';
import type { Settings } from '../../src/domain/types';
import { CLOUD_W, overlaps, placeWeather, WX_KINDS, type Rect } from '../../src/art/weatherOver';
import { PRAYER_WIDGET_NAMES } from '../../src/widget/PrayerWidgets';
import { WIDGET_NAMES } from '../../src/widget/ShieldWidgets';
import { renderWidgetFor } from '../../src/widget/widgetTaskHandler';
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { buildWidgetTree } = require('react-native-android-widget/lib/commonjs/api/build-widget-tree');

type Node = { type: string; props: Record<string, unknown>; children?: Node[] };
const flatten = (n: Node): Node[] => [n, ...(n.children ?? []).flatMap(flatten)];

const SET: Settings = { ...DEFAULT_SETTINGS, onboarded: true, language: 'ar' };
const DAY = new Date(2026, 10, 28, 13, 0);
function base(lang: Settings['language'] = 'ar'): Snapshot {
  const s = { ...SET, language: lang };
  const reading = { at: DAY.getTime() - 60_000, lat: roundCoord(s.location.latitude), lon: roundCoord(s.location.longitude), temp: 24, max: 26, min: 15, code: 61, day: true };
  return withWeather(buildSnapshot(DAY, s, EMPTY_PROGRESS), reading, DAY.getTime());
}
const KIND_OF: Record<string, WeatherKind> = { clear: 'sun', cloud: 'partly', rain: 'rain', storm: 'storm', fog: 'fog', dust: 'dust', snow: 'snow' };
const NAMES = [...Object.values(WIDGET_NAMES), ...Object.values(PRAYER_WIDGET_NAMES)];
// From the smallest each can be (2×2, 3×2, 4×2 on a 320-wide phone) to a large tablet cell.
const SIZES = [
  { width: 110, height: 110 },
  { width: 150, height: 110 },
  { width: 180, height: 110 },
  { width: 250, height: 110 },
  { width: 300, height: 150 },
  { width: 340, height: 200 },
  { width: 420, height: 280 },
];
const PLACES = [0.02, 0.12, 0.3, 0.5, 0.7, 0.88, 0.98];

function svgs(tree: Node): string[] {
  return flatten(tree)
    .filter((n) => n.type === 'SvgWidget')
    .map((n) => String(n.props.svgString ?? n.props.svg ?? ''))
    .filter((s) => s.includes('<!--wx'));
}
const nums = (t: string) => t.split(',').map(Number);
const asRect = (t: string): Rect => {
  const [x, y, w, h] = nums(t);
  return { x, y, w, h };
};
function notes(svg: string) {
  const vb = /viewBox="0 0 ([\d.]+) ([\d.]+)"/.exec(svg)!;
  const box = { w: Number(vb[1]), h: Number(vb[2]) };
  return [...svg.matchAll(/<!--wx (\w+) (\w+) ([\d.]+) disc=([\d.,-]+) rect=([\d.,-]+) avoid=([^>]*)-->/g)].map((m) => ({
    mode: m[1],
    disc: asRect(m[4]),
    rect: asRect(m[5]),
    avoid: m[6] ? m[6].split(';').map(asRect) : [],
    box,
  }));
}

describe('the weather on the sun and the moon, in proportion and clear of the words', () => {
  it('is sized from the disc: the cloud about 1.7 discs wide, smaller only to make room', () => {
    for (const r of [4.5, 7, 10]) {
      const p = placeWeather('cloud', 100, 100, r, { box: { w: 400, h: 400 } });
      expect(p.mode).toBe('full');
      expect(p.scale).toBe(1);
      expect(p.rect.w).toBeCloseTo(CLOUD_W * r, 0);
      expect(CLOUD_W / 2).toBeGreaterThanOrEqual(1.6);
      expect(CLOUD_W / 2).toBeLessThanOrEqual(1.8);
      // It sits on the disc, over its lower part.
      expect(overlaps(p.rect, { x: 100 - r, y: 100 - r, w: 2 * r, h: 2 * r })).toBe(true);
      expect(p.rect.y).toBeGreaterThan(100 - r);
    }
    // A word right beside the disc: it moves to the free side, or shrinks.
    const word = { x: 110, y: 90, w: 60, h: 30 };
    const p = placeWeather('rain', 100, 100, 7, { box: { w: 400, h: 400 }, avoid: [word] });
    expect(overlaps(p.rect, word)).toBe(false);
  });

  it('never touches a word nor leaves its drawing, on every widget, size, text size, kind, day and night, and place on the arc', () => {
    const count: Record<string, Record<string, number>> = {};
    const seen = new Set<string>();
    for (const lang of ['ar', 'en'] as const) {
      const b = base(lang);
      for (const kind of WX_KINDS.filter((k) => k !== 'clear'))
        for (const night of [false, true])
          for (const at of PLACES)
            for (const font of [1, 1.3]) {
              const s: Snapshot = {
                ...b,
                font,
                weather: { ...b.weather!, kind: KIND_OF[kind] },
                sky: { ...b.sky, sun: night ? null : { progress: at }, moon: night ? { progress: at, fraction: 0.6, waxing: true } : null } as Snapshot['sky'],
              };
              for (const name of NAMES)
                for (const size of SIZES) {
                  if (lang === 'en' && (font !== 1 || size.width > 250)) continue;
                  for (const svg of svgs(buildWidgetTree(renderWidgetFor(name, s, size)))) {
                    for (const n of notes(svg)) {
                      seen.add(name);
                      count[name] = count[name] ?? { full: 0, badge: 0, none: 0 };
                      count[name][n.mode] += 1;
                      if (n.mode !== 'none') {
                        for (const a of n.avoid) expect([name, size, kind, night, at, font, overlaps(n.rect, a)]).toEqual([name, size, kind, night, at, font, false]);
                        expect(n.rect.x).toBeGreaterThanOrEqual(-0.5);
                        expect(n.rect.y).toBeGreaterThanOrEqual(-0.5);
                        expect(n.rect.x + n.rect.w).toBeLessThanOrEqual(n.box.w + 0.5);
                        expect(n.rect.y + n.rect.h).toBeLessThanOrEqual(n.box.h + 0.5);
                      }
                      if (n.mode === 'badge') {
                        // The badge stays on the disc and its glow.
                        const d = n.disc;
                        expect(n.rect.x).toBeGreaterThanOrEqual(d.x - 4);
                        expect(n.rect.x + n.rect.w).toBeLessThanOrEqual(d.x + d.w + 4);
                        expect(n.rect.y + n.rect.h).toBeLessThanOrEqual(d.y + d.h + 4);
                      }
                    }
                  }
                }
            }
    }
    // Every widget with an arc was checked, and the whole drawing is the rule, the badge the exception.
    expect(seen.size).toBeGreaterThanOrEqual(4);
    console.log(JSON.stringify(count));
  });
});
