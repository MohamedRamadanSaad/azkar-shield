/**
 * «إيحاء الطقس في الخلفية» (Mohamed, 21 Dec): the weather now drawn faintly behind every widget's
 * content, switched on and off in Settings → الودجتات; never over a word, never at the cost of a
 * word's contrast.
 */
import { DEFAULT_SETTINGS, mergeSettings } from '../../src/domain/settings';
import { EMPTY_PROGRESS } from '../../src/domain/progress';
import { buildSnapshot, withWeather, type Snapshot } from '../../src/domain/snapshot';
import { roundCoord, type WeatherKind } from '../../src/domain/weather';
import { LOOK_COLOURS, type LookId } from '../../src/domain/widgetLook';
import type { Settings } from '../../src/domain/types';
import { MARK_STYLE, MARK_STYLES, markBoxes, markGlyph, markInk, weatherMarkSvg } from '../../src/art/weatherMark';
import { WIDGET_SETTINGS_TEXT } from '../../src/i18n/widgetSettings';
import { PRAYER_WIDGET_NAMES } from '../../src/widget/PrayerWidgets';
import { WIDGET_NAMES } from '../../src/widget/ShieldWidgets';
import { renderWidgetFor } from '../../src/widget/widgetTaskHandler';
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { buildWidgetTree } = require('react-native-android-widget/lib/commonjs/api/build-widget-tree');

type Node = { type: string; props: Record<string, unknown>; children?: Node[] };
const flatten = (n: Node): Node[] => [n, ...(n.children ?? []).flatMap(flatten)];

const DAY = new Date(2026, 11, 21, 13, 40);
const KINDS: WeatherKind[] = ['sun', 'moon', 'partly', 'cloud', 'fog', 'rain', 'snow', 'storm', 'dust'];
const ALL = [...Object.values(WIDGET_NAMES), ...Object.values(PRAYER_WIDGET_NAMES)];
function snap(settings: Partial<Settings> = {}, code = 61): Snapshot {
  const s: Settings = { ...DEFAULT_SETTINGS, onboarded: true, language: 'ar', ...settings };
  const reading = { at: DAY.getTime() - 60_000, lat: roundCoord(s.location.latitude), lon: roundCoord(s.location.longitude), temp: 15, max: 20, min: 9, code, day: true };
  return withWeather(buildSnapshot(DAY, s, EMPTY_PROGRESS), reading, DAY.getTime());
}

function lum(hex: string) {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}
const contrast = (a: string, b: string) => (Math.max(lum(a), lum(b)) + 0.05) / (Math.min(lum(a), lum(b)) + 0.05);
const hex = (c: number[]) => `#${c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`;
const mix = (a: string, b: string, t: number) => hex([1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t));

/** The cards of «الكل في واحد», or the widget itself. */
const cardsOf = (tree: Node): Node[] => (tree.props.clickAction === 'CARDS' ? tree.children! : [tree]);

describe('the weather behind the widgets', () => {
  it('is on by default, kept when switched off, and on for settings saved before it', () => {
    expect(DEFAULT_SETTINGS.widgetShow.mark).toBe(true);
    expect(mergeSettings({ widgetShow: { ...DEFAULT_SETTINGS.widgetShow, mark: false } }).widgetShow.mark).toBe(false);
    expect(mergeSettings({ widgetShow: { temp: true, seconds: true, azkar: true, date: true, next: true } as never }).widgetShow.mark).toBe(true);
  });

  it('follows the weather now, with or without the temperature, and goes with the switch', () => {
    expect(snap().wxMark).toBe('rain');
    expect(snap({}, 0).wxMark).toBe('sun');
    // The temperature off: the picture stays (the reading is still taken), the degrees go.
    const noTemp = snap({ widgetShow: { ...DEFAULT_SETTINGS.widgetShow, temp: false } });
    expect(noTemp.weatherSpot).toBeDefined();
    expect(noTemp.weather).toBeUndefined();
    expect(noTemp.wxMark).toBe('rain');
    // The switch off: no picture; the temperature as before.
    const off = snap({ widgetShow: { ...DEFAULT_SETTINGS.widgetShow, mark: false } });
    expect(off.wxMark).toBeUndefined();
    expect(off.weather?.deg).toBeDefined();
    // Both off, or the weather off in the place settings: no reading at all.
    expect(buildSnapshot(DAY, { ...DEFAULT_SETTINGS, widgetShow: { ...DEFAULT_SETTINGS.widgetShow, temp: false, mark: false } }, EMPTY_PROGRESS).weatherSpot).toBeUndefined();
    expect(snap({ showWeather: false }).wxMark).toBeUndefined();
    // No reading: nothing drawn.
    expect(withWeather(buildSnapshot(DAY, DEFAULT_SETTINGS, EMPTY_PROGRESS), null, DAY.getTime()).wxMark).toBeUndefined();
  });

  it('is drawn under the content of every widget, the size of the widget, clipped to its corners', () => {
    for (const name of ALL)
      for (const size of [{ width: 110, height: 110 }, { width: 340, height: 300 }]) {
        const bares = cardsOf(buildWidgetTree(renderWidgetFor(name, { ...snap(), wxMark: undefined }, size)));
        cardsOf(buildWidgetTree(renderWidgetFor(name, snap(), size))).forEach((tree, n) => {
        expect(tree.type).toBe('FrameLayoutWidget');
        const [mark, content] = tree.children!;
        // Under: the first child of the frame, the content drawn over it.
        expect(mark.type).toBe('SvgWidget');
        expect(mark.props.width).toBe(size.width);
        expect(mark.props.height).toBe(size.height);
        const svg = mark.props.svgString as string;
        expect(svg).toMatch(/<clipPath id="wm\w+"><rect width="\d+" height="\d+" rx="2[46]"/);
        expect(svg).toContain(`<!--mark rain ${MARK_STYLE}`);
        // The background is on the frame, not on the content (else it would hide the picture).
        expect(tree.props.backgroundColor ?? tree.props.backgroundGradient).toBeDefined();
        expect(content.props.backgroundColor ?? content.props.backgroundGradient).toBeUndefined();
        // A tap does what it did; the words are all still there.
        const bare = bares[n];
        expect(tree.props.clickAction).toBe(bare.props.clickAction);
        expect(content.props.clickAction).toBe(bare.props.clickAction);
        const words = (n: Node) => flatten(n).filter((x) => x.type === 'TextWidget').map((x) => x.props.text);
        expect(words(tree)).toEqual(words(bare));
        });
      }
  });

  it('is not drawn when switched off', () => {
    for (const name of ALL) {
      const tree: Node = buildWidgetTree(renderWidgetFor(name, snap({ widgetShow: { ...DEFAULT_SETTINGS.widgetShow, mark: false } }), { width: 340, height: 300 }));
      expect(flatten(tree).some((n) => n.type === 'SvgWidget' && String(n.props.svgString).includes('<!--mark'))).toBe(false);
    }
  });

  it('draws each of the nine kinds', () => {
    for (const k of KINDS) {
      const g = markGlyph(k, '#000000', 'x');
      expect(g.body.length).toBeGreaterThan(20);
      expect(weatherMarkSvg(k, 340, 170, 24, true, markInk(false, '#FFFFFF'))).toContain(`<!--mark ${k} `);
    }
  });

  it('sits in the bottom corner where reading ends, partly off the card', () => {
    const [ar] = markBoxes('corner', 340, 170, true);
    const [en] = markBoxes('corner', 340, 170, false);
    expect(ar.x).toBeLessThan(0);
    expect(en.x + en.s).toBeGreaterThan(340);
    expect(ar.y + ar.s).toBeGreaterThan(170);
    expect(ar.s).toBeLessThanOrEqual(170);
  });

  it('never lowers a word’s contrast under 4.5:1, and on the dark and coloured looks only raises it', () => {
    const looks = Object.keys(LOOK_COLOURS) as LookId[];
    for (const style of MARK_STYLES)
      for (const id of looks) {
        const L = LOOK_COLOURS[id];
        const light = id === 'base-light';
        const ink = markInk(light, L.text, style);
        for (const bg of [L.a, L.b]) {
          const under = mix(bg, ink.ink, ink.alpha);
          for (const word of [L.text, L.muted, L.accent]) {
            const before = contrast(word, bg);
            const after = contrast(word, under);
            if (!light) expect(after).toBeGreaterThanOrEqual(before - 0.01);
            else expect(after).toBeGreaterThanOrEqual(Math.min(4.5, before));
          }
        }
      }
  });

  it('has its switch in every language', () => {
    expect(WIDGET_SETTINGS_TEXT.ar.mark).toBe('رسم الطقس في الخلفية');
    for (const lang of ['en', 'fr', 'de', 'pt', 'ur'] as const) expect(WIDGET_SETTINGS_TEXT[lang].mark.length).toBeGreaterThan(5);
  });
});
