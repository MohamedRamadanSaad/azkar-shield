/**
 * The weather on the sun and the moon in proportion and clear of the words (Mohamed, 21 Dec 00:20):
 * on every widget, at every size from the smallest, at the default and the large widget text, for the
 * seven kinds, by day and by night, wherever the sun or the moon stands on its arc:
 *   - the drawing never touches a word written over the arc nor leaves its drawing (where only the
 *     small cloud on the disc is left, it is drawn clipped out of the words);
 *   - on the prayer widgets the disc itself never lies on a word: the temperature sits under the
 *     sun's path (or under the horizon on a low arc), and the disc sinks behind the horizon;
 *   - on the dashboard, whose layout stays as it is, the disc passes behind the next prayer and its
 *     countdown: it is drawn clipped out of them;
 *   - and there is always weather on the disc when the weather is not clear.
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
const PRAYER = Object.values(PRAYER_WIDGET_NAMES) as string[];
const NAMES = [...Object.values(WIDGET_NAMES), ...PRAYER];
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
const PLACES = [0, 0.02, 0.12, 0.3, 0.5, 0.7, 0.88, 0.98, 1];

const nums = (t: string) => t.split(',').map(Number);
const asRect = (t: string): Rect => {
  const [x, y, w, h] = nums(t);
  return { x, y, w, h };
};
const rects = (t: string) => (t ? t.split(';').map(asRect) : []);
/** The part of a box above the horizon (the clip's bottom). */
const above = (r: Rect, bottom: number): Rect => ({ ...r, h: Math.max(0, Math.min(r.y + r.h, bottom) - r.y) });

function arcs(tree: Node) {
  return flatten(tree)
    .filter((n) => n.type === 'SvgWidget')
    .map((n) => String(n.props.svgString ?? n.props.svg ?? ''))
    .filter((svg) => svg.includes('<!--disc'))
    .map((svg) => {
      const vb = /viewBox="0 0 ([\d.]+) ([\d.]+)"/.exec(svg)!;
      const clip = /<!--clip bottom=([\d.]+) holes=([^>]*)-->/.exec(svg);
      const wx = /<!--wx (\w+) (\w+) ([\d.]+) disc=([\d.,-]+) rect=([\d.,-]+) avoid=([^>]*)-->/.exec(svg);
      return {
        box: { w: Number(vb[1]), h: Number(vb[2]) },
        disc: asRect(/<!--disc ([\d.,-]+)-->/.exec(svg)![1]),
        clip: clip ? { bottom: Number(clip[1]), holes: rects(clip[2]) } : null,
        wx: wx ? { mode: wx[1], rect: asRect(wx[5]), avoid: rects(wx[6]) } : null,
      };
    });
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

  it('never lies on a word, nor its disc, on every widget, size, text size, kind, day and night, and place on the arc', () => {
    const count: Record<string, Record<string, number>> = {};
    for (const lang of ['ar', 'en'] as const) {
      const b = base(lang);
      for (const kind of WX_KINDS)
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
                  const where = { name, size, kind, night, at, font, lang };
                  for (const a of arcs(buildWidgetTree(renderWidgetFor(name, s, size)))) {
                    if (name === WIDGET_NAMES.board) continue; // its small sky has no words
                    expect([where, !!a.clip]).toEqual([where, true]);
                    const clip = a.clip!;
                    // The disc: on the prayer widgets never on a word (above the horizon, where it is drawn).
                    if (PRAYER.includes(name)) for (const h of clip.holes) if (overlaps(above(a.disc, clip.bottom), h, -1.01)) throw new Error(JSON.stringify({ where, disc: a.disc, bottom: clip.bottom, h, holes: clip.holes, box: a.box }));
                    if (kind === 'clear') {
                      expect(a.wx).toBeNull();
                      continue;
                    }
                    const wx = a.wx!;
                    // Arcs at least 50 dp tall with the sun or the moon high, and the rest (low arcs, near the horizon), apart.
                    const key = `${name}${a.box.h >= 50 && at >= 0.3 && at <= 0.7 ? '' : ' low'}`;
                    count[key] = count[key] ?? { full: 0, badge: 0, tucked: 0, none: 0 };
                    count[key][wx.mode] += 1;
                    // Always some weather on the disc.
                    expect([where, wx.mode]).not.toEqual([where, 'none']);
                    if (wx.mode === 'full' || wx.mode === 'badge') {
                      for (const w of wx.avoid) expect([where, overlaps(wx.rect, w)]).toEqual([where, false]);
                      expect(wx.rect.x).toBeGreaterThanOrEqual(-0.5);
                      expect(wx.rect.y).toBeGreaterThanOrEqual(-0.5);
                      expect(wx.rect.x + wx.rect.w).toBeLessThanOrEqual(a.box.w + 0.5);
                      expect(wx.rect.y + wx.rect.h).toBeLessThanOrEqual(clip.bottom + 0.5);
                    }
                    if (wx.mode !== 'full') {
                      // The small cloud stays on the disc and its glow.
                      const d = a.disc;
                      expect(wx.rect.x).toBeGreaterThanOrEqual(d.x - 4);
                      expect(wx.rect.x + wx.rect.w).toBeLessThanOrEqual(d.x + d.w + 4);
                      expect(wx.rect.y + wx.rect.h).toBeLessThanOrEqual(d.y + d.h + 4);
                    }
                  }
                }
            }
    }
    // Every widget with an arc was checked.
    expect([...new Set(Object.keys(count).map((k) => k.split(' ')[0]))].sort()).toEqual([WIDGET_NAMES.times, ...PRAYER].sort());
    console.log(JSON.stringify(count));
    // With the sun or the moon high on an arc at least 50 dp tall, always the whole drawing.
    for (const [name, c] of Object.entries(count)) if (!name.endsWith('low')) expect([name, c.badge + c.tucked]).toEqual([name, 0]);
  });
});
