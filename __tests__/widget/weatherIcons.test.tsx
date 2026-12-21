/**
 * The weather pictures (board «weathericons», 21 Dec, design أ):
 *   - the arc's sun and the small picture beside the place show the same sky (Mohamed's 15°: a sun
 *     with a cloud on the arc, a cloud alone beside «الرياض»);
 *   - a bright sun has rays, one that is not is a plain disc, partly behind a cloud 1.7 times as wide;
 *   - under a covering cloud the arc keeps the disc, faint, so its place shows;
 *   - one size of sun on every widget: 13 dp across, 10 on a widget 130 dp tall or less;
 *   - its light never more than ¾ of its radius;
 *   - the change from one sky to the next goes part by part, and back the other way.
 */
import { DEFAULT_SETTINGS } from '../../src/domain/settings';
import { EMPTY_PROGRESS } from '../../src/domain/progress';
import { buildSnapshot, withWeather, type Snapshot } from '../../src/domain/snapshot';
import { roundCoord, WEATHER_KINDS, type Clouds } from '../../src/domain/weather';
import { cloudBox, KIND_PARAMS, mixSky, nodesSvg, skyIconSvg, skyNodes, skyParams, type SkyNode } from '../../src/art/skyIcon';
import { DISC, discFor, sunGlow, moonHalo } from '../../src/art/discPlace';
import { weatherSvg } from '../../src/art/weather';
import { markGlyph } from '../../src/art/weatherMark';
import { renderWidgetFor } from '../../src/widget/widgetTaskHandler';
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { buildWidgetTree } = require('react-native-android-widget/lib/commonjs/api/build-widget-tree');

type Node = { type: string; props: Record<string, unknown>; children?: Node[] };
const flatten = (n: Node): Node[] => [n, ...(n.children ?? []).flatMap(flatten)];
const svgsOf = (tree: Node) => flatten(tree).filter((n) => n.type === 'SvgWidget').map((n) => String(n.props.svgString ?? n.props.svg ?? ''));

const SET = { ...DEFAULT_SETTINGS, onboarded: true, language: 'ar' as const };
const NOON = new Date(2026, 11, 21, 12, 42);
function snap(code: number, clouds?: Clouds, at = 0.5, night = false, size = SET): Snapshot {
  const reading = { at: NOON.getTime() - 60_000, lat: roundCoord(size.location.latitude), lon: roundCoord(size.location.longitude), temp: 15, max: 18, min: 9, code, day: true, ...(clouds ? { clouds } : {}) };
  const b = withWeather(buildSnapshot(NOON, size, EMPTY_PROGRESS), reading, NOON.getTime());
  return { ...b, sky: { ...b.sky, sun: night ? null : { progress: at }, moon: night ? { progress: at, fraction: 0.6, waxing: true } : null } as Snapshot['sky'] };
}
const THIN: Clouds = { low: 0, mid: 0, high: 100, sun: 1 };
const disc = (svg: string) => {
  const m = /<!--disc ([\d.-]+),([\d.-]+),([\d.]+),[\d.]+-->/.exec(svg);
  return m ? Number(m[3]) : null;
};
const SUN_RAY = /<line [^>]*stroke="#F6D27A"/;

describe('the arc and the small picture agree', () => {
  it('code 3 under thin high cloud and full sunshine: a plain disc behind a cloud, on the arc and beside the place', () => {
    const s = snap(3, THIN);
    expect(s.weather?.kind).toBe('partly');
    expect(s.weather?.cond).toBe('غائم جزئيًا');
    const svgs = svgsOf(buildWidgetTree(renderWidgetFor('AzkarTimes', s, { width: 340, height: 170 })));
    // Beside «الرياض»: exactly the drawing of «غائم جزئيًا» (a sun disc, a cloud, no rays).
    expect(svgs).toContain(weatherSvg('partly', s.theme === 'light', false, false));
    const arc = svgs.find((x) => x.includes('<!--disc'))!;
    // On the arc: a cloud on the disc, and the disc without rays.
    expect(arc).toContain('<!--wx full');
    expect(arc).not.toMatch(SUN_RAY);
  });

  it('a reading kept from before (no clouds): code 3 a cloud alone beside the place, and over the faint disc on the arc', () => {
    const s = snap(3);
    expect(s.weather?.kind).toBe('cloud');
    const svgs = svgsOf(buildWidgetTree(renderWidgetFor('AzkarTimes', s, { width: 340, height: 170 })));
    expect(svgs).toContain(weatherSvg('cloud', s.theme === 'light', false, false));
    const arc = svgs.find((x) => x.includes('<!--disc'))!;
    expect(arc).toContain('<g opacity="0.35">');
  });

  it('a clear bright day: rays on the arc and in the picture; at night the moon', () => {
    const s = snap(0, { low: 0, mid: 0, high: 0, sun: 1 });
    const arc = svgsOf(buildWidgetTree(renderWidgetFor('PrayerWide', s, { width: 340, height: 170 }))).find((x) => x.includes('<!--disc'))!;
    expect(arc).toMatch(SUN_RAY);
    expect(arc).not.toContain('<!--wx');
    // Not bright (it shone a fifth of the time): no rays on either.
    const dim = snap(0, { low: 0, mid: 0, high: 0, sun: 0.2 });
    expect(dim.weather?.dim).toBe(true);
    const arc2 = svgsOf(buildWidgetTree(renderWidgetFor('PrayerWide', dim, { width: 340, height: 170 }))).find((x) => x.includes('<!--disc'))!;
    expect(arc2).not.toMatch(SUN_RAY);
    expect(weatherSvg('sun', false, false, true)).not.toContain('stroke-linecap');
    expect(weatherSvg('sun', false)).toContain('stroke-linecap');
  });
});

describe('one size of sun on every widget', () => {
  it('13 dp across on each widget at the phone sizes, 10 on the short ones', () => {
    expect(DISC).toEqual({ r: 6.5, small: 5 });
    expect([discFor(110), discFor(130), discFor(131), discFor(330)]).toEqual([5, 5, 6.5, 6.5]);
    const cases: [string, number, number, number][] = [
      ['AzkarTimes', 340, 170, 13],
      ['AzkarTimes', 420, 200, 13],
      ['AzkarBoard', 340, 330, 13],
      ['PrayerWide', 340, 170, 13],
      ['PrayerWide', 250, 110, 10],
      ['PrayerLine', 340, 170, 13],
      ['PrayerLine', 250, 110, 10],
      ['PrayerArc', 340, 300, 13],
      ['PrayerArc', 250, 110, 10],
      ['PrayerList', 340, 200, 13],
      ['PrayerTimes', 180, 180, 10],
    ];
    for (const at of [0.1, 0.5, 0.9])
      for (const [name, width, height, d] of cases) {
        const arc = svgsOf(buildWidgetTree(renderWidgetFor(name, snap(3, THIN, at), { width, height }))).find((x) => x.includes('<!--disc'));
        expect([name, width, height, at, arc ? disc(arc) : null]).toEqual([name, width, height, at, d]);
      }
    // The dashboard at its smallest (250 × 110): its dome has no room above the next prayer, so the disc is
    // the smallest there, as the board «azkartimesarc» showed for design ج (Mohamed, 21 Dec 20:43).
    const small = svgsOf(buildWidgetTree(renderWidgetFor('AzkarTimes', snap(3, THIN), { width: 250, height: 110 }))).find((x) => x.includes('<!--disc'))!;
    expect(disc(small)).toBeGreaterThanOrEqual(6);
  });

  it('its light reaches at most ¾ of its radius', () => {
    for (const r of [2, 5, 6.5, 10]) {
      expect(sunGlow(r)).toBeLessThanOrEqual(0.75 * r);
      expect(moonHalo(r)).toBeLessThanOrEqual(0.75 * r);
    }
  });
});

describe('the drawing (art/skyIcon)', () => {
  const circles = (nodes: readonly SkyNode[]): { r: number; fill: string }[] =>
    nodes.flatMap((n) => (n.t === 'g' ? circles(n.kids) : n.t === 'circle' ? [{ r: n.r, fill: n.fill }] : []));
  it('the sun behind a cloud 1.7 times the disc, its rays gone', () => {
    const p = KIND_PARAMS.partly;
    const sun = circles(skyNodes(p)).find((c) => c.fill === '#FDB813')!;
    const box = cloudBox(p)!;
    // On an arc the disc's radius is 9: the cloud's width over the disc's width.
    expect((box.x1 - box.x0) / 18).toBeGreaterThanOrEqual(1.6);
    expect((box.x1 - box.x0) / 18).toBeLessThanOrEqual(1.8);
    expect(sun.r).toBeCloseTo(7.5, 1);
    expect(nodesSvg(skyNodes(p))).not.toContain('stroke-linecap');
  });

  it('every kind draws, day and night, on dark and light cards, and in one colour', () => {
    for (const kind of WEATHER_KINDS)
      for (const night of [false, true])
        for (const surface of ['dark', 'light'] as const) {
          const svg = skyIconSvg(skyParams(kind), { night, surface }, 24);
          expect(svg.startsWith('<svg')).toBe(true);
          expect(svg).not.toContain('NaN');
          expect(markGlyph(kind, '#000000', 'm', night).body).not.toContain('NaN');
        }
    // At night the moon, never the sun's gold.
    expect(skyIconSvg(skyParams('partly'), { night: true }, 24)).not.toContain('#FDB813');
    // The light card gives the white cloud a grey edge; the dark card a soft shadow.
    expect(skyIconSvg(skyParams('cloud'), { surface: 'light' }, 24)).toContain('#B5BECB');
    expect(skyIconSvg(skyParams('cloud'), { surface: 'dark' }, 24)).toContain('opacity="0.16"');
  });

  it('changes part by part: the rays go first, the drops come last; back the other way', () => {
    const a = KIND_PARAMS.sun;
    const b = KIND_PARAMS.rain;
    const early = mixSky(a, b, 0.3, true);
    expect(early.rays).toBeLessThan(0.6);
    expect(early.rain).toBe(0);
    const late = mixSky(a, b, 0.95, true);
    expect(late.rain).toBeGreaterThan(0.5);
    expect(mixSky(a, b, 1, true)).toEqual(b);
    expect(mixSky(a, b, 0, true)).toEqual(a);
    // Back to clear: the drops go first, the rays come back last.
    const back = mixSky(b, a, 0.3, false);
    expect(back.rain).toBeLessThan(0.6);
    expect(back.rays).toBe(0);
  });
});
