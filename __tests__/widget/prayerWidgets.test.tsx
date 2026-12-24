/**
 * The three «الصلاة القادمة» widgets (Mohamed, 20 Dec): the arc with the temperature in its middle
 * and «شروق»/«غروب» at the horizon's ends, the shield with the day's azkar, the prayers, the
 * countdown slot, the taps, and the place asked for when none was chosen.
 */
import { AZKAR } from '../../src/data/azkar';
import { DEFAULT_SETTINGS } from '../../src/domain/settings';
import { azkarDay, sessionRead } from '../../src/domain/azkarDay';
import { buildSnapshot, withWeather, type Snapshot } from '../../src/domain/snapshot';
import { roundCoord } from '../../src/domain/weather';
import { userAzkar } from '../../src/domain/azkarCounts';
import { parseDeepLink } from '../../src/ui/routes';
import { PRAYER_WIDGET_NAMES, PRAYER_WIDGET_REFRESH_MS, dayLineAt, PrayerArc, PrayerLine, PrayerList, PrayerTimes, PrayerWide, prayerRefreshAt } from '../../src/widget/PrayerWidgets';
import { renderWidgetFor } from '../../src/widget/widgetTaskHandler';
import { prayerArcSvg } from '../../src/widget/prayerArt';
import type { Settings } from '../../src/domain/types';
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { buildWidgetTree } = require('react-native-android-widget/lib/commonjs/api/build-widget-tree');

type Node = { type: string; props: Record<string, unknown>; children?: Node[] };
const flatten = (n: Node): Node[] => [n, ...(n.children ?? []).flatMap(flatten)];
const texts = (tree: Node) => flatten(tree).filter((n) => n.type === 'TextWidget').map((n) => n.props.text as string);
const uris = (tree: Node) => flatten(tree).map((n) => (n.props.clickActionData as { uri?: string } | undefined)?.uri).filter(Boolean);
const slots = (tree: Node) => flatten(tree).filter((n) => (n.props.clickActionData as { countdownTo?: number } | undefined)?.countdownTo !== undefined);

// Sunrise in the times on (Settings → الودجتات); off, the widgets show the five prayers (tested below).
const SET: Settings = { ...DEFAULT_SETTINGS, onboarded: true, showWeather: true, language: 'ar', sunrise: { ...DEFAULT_SETTINGS.sunrise, showInWidget: true } };
const FULL = AZKAR.map((z) => z.repeat);
const DAY = new Date(2026, 10, 28, 16, 17);
const NIGHT = new Date(2026, 10, 28, 22, 47);

function snap(at: Date, buckets: Record<string, number[]> = {}, settings: Settings = SET, weather = true) {
  const s = buildSnapshot(at, settings, { buckets: buckets as never });
  if (!weather) return s;
  const reading = { at: at.getTime() - 60_000, lat: roundCoord(settings.location.latitude), lon: roundCoord(settings.location.longitude), temp: 15, max: 20, min: 9, code: 0, day: true };
  return withWeather(s, reading, at.getTime());
}

const WIDGETS = [
  ['أ', PrayerWide, { width: 368, height: 183 }],
  ['خط اليوم', PrayerLine, { width: 368, height: 183 }],
  ['ب', PrayerList, { width: 368, height: 262 }],
  ['ج', PrayerArc, { width: 368, height: 262 }],
] as const;

describe('the day’s azkar for the prayer widgets', () => {
  it('reads a session done in full or by its starred («مستعجل؟») azkar, never by the opening line alone', () => {
    const azkar = userAzkar(SET);
    expect(sessionRead({ buckets: { 'm:2026-11-28': FULL } }, 'm:2026-11-28', azkar)).toBe(true);
    const starred = azkar.map((z) => (z.essential && z.kind !== 'opening' ? z.repeat : 0));
    expect(sessionRead({ buckets: { 'm:2026-11-28': starred } }, 'm:2026-11-28', azkar)).toBe(true);
    const opening = azkar.map((z) => (z.kind === 'opening' ? z.repeat : 0));
    expect(sessionRead({ buckets: { 'm:2026-11-28': opening } }, 'm:2026-11-28', azkar)).toBe(false);
  });

  it('before Maghrib with the morning read: the morning «قُرئت», the evening at its reminder, half the shield', () => {
    const d = azkarDay(new Date(2026, 10, 28, 14, 0), SET, { buckets: { 'm:2026-11-28': FULL } }, userAzkar(SET));
    expect(d.m.state).toBe('read');
    expect(d.e.state).toBe('later');
    expect(d.e.atMs).toBeGreaterThan(new Date(2026, 10, 28, 14, 0).getTime());
    expect(d.percent).toBe(50);
    expect(d.both).toBe(false);
  });

  it('at night with both read: the shield full, and the small widget shows the next morning', () => {
    const d = azkarDay(NIGHT, SET, { buckets: { 'm:2026-11-28': FULL, 'e:2026-11-28': FULL } }, userAzkar(SET));
    expect(d.both).toBe(true);
    expect(d.percent).toBe(100);
    expect(d.show.kind).toBe('m');
    expect(d.show.state).toBe('later');
  });
});

describe.each(WIDGETS)('widget %s', (_n, Widget, size) => {
  // The two of board «prayerwide» (22 Dec) say no «شروق»/«غروب», no condition and no azkar line: larger letters, the shield alone.
  const plain = _n === 'أ' || _n === 'خط اليوم';
  it('by day: the next prayer, «شروق» and «غروب», the temperature in the arc, the shield and the azkar', () => {
    const tree = buildWidgetTree(<Widget snapshot={snap(DAY, { 'm:2026-11-28': FULL })} size={size} />);
    const t = texts(tree);
    expect(t).toContain('المغرب');
    expect(t).toContain('١٥°');
    for (const x of ['شروق', 'غروب', 'مشمس', 'المساء']) expect([x, t.includes(x)]).toEqual([x, !plain]);
    expect(flatten(tree).filter((n) => n.type === 'SvgWidget').length).toBeGreaterThanOrEqual(2); // the arc and the shield
    expect(slots(tree)).toHaveLength(1);
  });

  it('at night with both read: «قُرئت» on the shown sessions', () => {
    const tree = buildWidgetTree(<Widget snapshot={snap(NIGHT, { 'm:2026-11-28': FULL, 'e:2026-11-28': FULL })} size={size} />);
    const t = texts(tree);
    expect(t).toContain('الفجر');
    if (!plain) expect(t.filter((x) => x === 'قُرئت')).toHaveLength(2);
  });

  it('without the weather: no temperature in the arc, the rest as it was', () => {
    const t = texts(buildWidgetTree(<Widget snapshot={snap(DAY, {}, SET, false)} size={size} />));
    expect(t).not.toContain('١٥°');
    expect(t).toContain(plain ? 'المغرب' : 'شروق');
  });

  it('with no place chosen: «حدِّد موقعك» in place of the prayers', () => {
    const t = texts(buildWidgetTree(<Widget snapshot={snap(DAY, {}, { ...SET, onboarded: false })} size={size} />));
    expect(t).toContain('حدِّد موقعك');
    expect(t).not.toContain('العشاء');
  });

  it('opens the session’s azkar from the shield and the azkar lines, the app anywhere else', () => {
    const tree = buildWidgetTree(<Widget snapshot={snap(DAY, { 'm:2026-11-28': FULL })} size={size} />);
    expect(uris(tree)).toContain('muslimshield://azkar/e');
    expect(tree.props.clickAction).toBe('OPEN_APP');
  });

  it('stays inside its width on a narrow launcher and with large widget text', () => {
    for (const s of [{ width: 250, height: size.height === 183 ? 110 : 180 }, size]) {
      const tree = buildWidgetTree(<Widget snapshot={{ ...snap(DAY), font: 1.3 }} size={s} />);
      for (const n of flatten(tree)) if (typeof n.props.width === 'number') expect(n.props.width).toBeLessThanOrEqual(s.width);
    }
  });

  it('reads in English too', () => {
    const t = texts(buildWidgetTree(<Widget snapshot={snap(DAY, {}, { ...SET, language: 'en' })} size={size} />));
    if (!plain) for (const x of ['Sunrise', 'Sunset']) expect(t).toContain(x);
    expect(t).toContain('Maghrib');
  });
});

describe('«المواقيت والقوس» (2×3, Mohamed 18:54: option ب’s left column alone)', () => {
  const size = { width: 176, height: 262 };
  it('draws the arc with the temperature in its middle and «شروق»/«غروب», over the six times, the next one gold', () => {
    const tree = buildWidgetTree(<PrayerTimes snapshot={snap(DAY, { 'm:2026-11-28': FULL })} size={size} />);
    const t = texts(tree);
    // On this narrow arch the degrees stay large under the sun's path; the condition beside them
    // only where it fits without making them small (21 Dec), and the sky drawing shows it anyway.
    for (const x of ['شروق', 'غروب', '١٥°', 'الفجر', 'الشروق', 'الظهر', 'العصر', 'المغرب', 'العشاء']) expect(t).toContain(x);
    expect(texts(buildWidgetTree(<PrayerArc snapshot={snap(DAY)} size={{ width: 380, height: 340 }} />))).toContain('مشمس');
    // The next prayer sits on the look's pill: its row is the only one whose texts are in the pill's ink.
    const s = snap(DAY);
    const onPill = flatten(tree).filter((n) => n.type === 'TextWidget' && n.props.color === s.look.pillText);
    expect(onPill.map((n) => n.props.text)).toEqual(['٥:٠٤ م', 'المغرب']);
  });

  it('has the shield in its corner: half full with the morning read, opening the session’s azkar; the app elsewhere', () => {
    const tree = buildWidgetTree(<PrayerTimes snapshot={snap(DAY, { 'm:2026-11-28': FULL })} size={size} />);
    expect(flatten(tree).filter((n) => n.type === 'SvgWidget').length).toBeGreaterThanOrEqual(2); // the arc and the shield
    expect(uris(tree)).toContain('muslimshield://azkar/e');
    expect(tree.props.clickAction).toBe('OPEN_APP');
  });

  it('without the weather, with no place chosen, at night, and in English', () => {
    expect(texts(buildWidgetTree(<PrayerTimes snapshot={snap(DAY, {}, SET, false)} size={size} />))).not.toContain('١٥°');
    const none = texts(buildWidgetTree(<PrayerTimes snapshot={snap(DAY, {}, { ...SET, onboarded: false })} size={size} />));
    expect(none).toContain('حدِّد موقعك');
    expect(none).not.toContain('العشاء');
    expect(texts(buildWidgetTree(<PrayerTimes snapshot={snap(NIGHT)} size={size} />))).toContain('الفجر');
    const en = texts(buildWidgetTree(<PrayerTimes snapshot={snap(DAY, {}, { ...SET, language: 'en' })} size={size} />));
    expect(en).toContain('Sunrise');
    expect(en).toContain('Maghrib');
  });

  it('stays inside its width when narrow, wide and with large widget text', () => {
    for (const s of [{ width: 110, height: 180 }, size, { width: 176, height: 350 }, { width: 262, height: 262 }]) {
      const tree = buildWidgetTree(<PrayerTimes snapshot={{ ...snap(DAY), font: 1.4 }} size={s} />);
      for (const n of flatten(tree)) if (typeof n.props.width === 'number') expect(n.props.width).toBeLessThanOrEqual(s.width);
    }
  });
});

/**
 * Mohamed, 20 Dec 22:57 (three screenshots, the empty bands circled in red): «استغلال المساحات
 * وملاءمة حجم الخط الاثنين سيئين… لو موبايل شاشته صغيرة؟». Every part is sized from the box the
 * launcher gives, the lists and chips fill to the bottom, and the text stays readable on a small phone.
 */
describe('fitting the box (small, usual and large phones)', () => {
  const fontsOf = (tree: Node) => flatten(tree).filter((n) => n.type === 'TextWidget').map((n) => (n.props.style as { fontSize?: number } | undefined)?.fontSize ?? (n.props.fontSize as number));
  const sizeOf = (tree: Node, text: string) => {
    const n = flatten(tree).find((x) => x.type === 'TextWidget' && x.props.text === text)!;
    return (n.props.style as { fontSize?: number } | undefined)?.fontSize ?? (n.props.fontSize as number);
  };
  // 2×2 and 2×3 on a 320 dp phone, 2×3 on a Galaxy S24 Ultra, 4×2 and 4×3 on 320 and 412 dp phones.
  const CASES = [
    [PrayerTimes, { width: 140, height: 168 }],
    [PrayerTimes, { width: 140, height: 256 }],
    [PrayerTimes, { width: 176, height: 370 }],
    [PrayerWide, { width: 288, height: 168 }],
    [PrayerWide, { width: 380, height: 224 }],
    [PrayerList, { width: 288, height: 168 }],
    [PrayerList, { width: 380, height: 340 }],
    [PrayerArc, { width: 288, height: 256 }],
    [PrayerArc, { width: 380, height: 340 }],
  ] as const;

  it.each(CASES)('%p at %p: inside its width, no text under 9, the prayers and the names readable', (Widget, size) => {
    for (const font of [1, 1.4]) {
      const tree = buildWidgetTree(<Widget snapshot={{ ...snap(DAY, { 'm:2026-11-28': FULL }), font }} size={size} />);
      for (const n of flatten(tree)) if (typeof n.props.width === 'number') expect(n.props.width).toBeLessThanOrEqual(size.width);
      expect(Math.min(...fontsOf(tree))).toBeGreaterThanOrEqual(9);
      expect(sizeOf(tree, 'العشاء')).toBeGreaterThanOrEqual(10);
      // «م» is left out where the time grows by a quarter without it (24 Dec).
      expect(Math.max(...flatten(tree).filter((n) => n.type === 'TextWidget' && /^٦:٣٤( م)?$/.test(String(n.props.text))).map((n) => n.props.fontSize as number))).toBeGreaterThanOrEqual(10);
      expect(slots(tree)).toHaveLength(1); // the live countdown under the next prayer (23:14: in «المواقيت والقوس» too)
    }
  });

  it('grows with the box: the prayers and the next prayer’s name larger on a large phone than on a small one', () => {
    const small = buildWidgetTree(<PrayerTimes snapshot={snap(DAY)} size={{ width: 140, height: 168 }} />);
    const large = buildWidgetTree(<PrayerTimes snapshot={snap(DAY)} size={{ width: 176, height: 370 }} />);
    expect(sizeOf(large, 'العشاء')).toBeGreaterThan(sizeOf(small, 'العشاء') + 4);
    const wide = (size: { width: number; height: number }) => sizeOf(buildWidgetTree(<PrayerWide snapshot={snap(DAY)} size={size} />), 'المغرب');
    expect(wide({ width: 380, height: 224 })).toBeGreaterThan(wide({ width: 250, height: 110 }));
  });

  it('lets the lists and chips fill to the bottom: rows share the height, no fixed row heights', () => {
    for (const Widget of [PrayerTimes, PrayerList]) {
      const tree = buildWidgetTree(<Widget snapshot={snap(DAY)} size={{ width: Widget === PrayerTimes ? 176 : 380, height: 370 }} />);
      const rows = flatten(tree).filter((n) => n.props.weight === 1 && (n.children ?? []).some((c) => c.type === 'TextWidget' && c.props.text === 'العشاء'));
      expect(rows).toHaveLength(1);
      expect(rows[0].props.height).toBeUndefined();
    }
    // ج on a tall widget: the six chips as a grid of two rows of three.
    const arc = buildWidgetTree(<PrayerArc snapshot={snap(DAY)} size={{ width: 380, height: 340 }} />);
    const chips = flatten(arc).filter((n) => n.props.weight === 1 && n.props.height === 'match_parent');
    expect(chips).toHaveLength(6);
  });

  it('still draws everything at the smallest size each may be resized to', () => {
    for (const [Widget, size] of [[PrayerTimes, { width: 110, height: 110 }], [PrayerWide, { width: 180, height: 110 }], [PrayerLine, { width: 180, height: 110 }], [PrayerList, { width: 250, height: 110 }], [PrayerArc, { width: 250, height: 110 }]] as const) {
      const tree = buildWidgetTree(<Widget snapshot={snap(DAY, { 'm:2026-11-28': FULL })} size={size} />);
      const t = texts(tree);
      // The dates in every widget (21 Dec 07:31): on «المواقيت والقوس» squeezed to 2×2 the arc (with the
      // temperature and «شروق»/«غروب») gives way to them; the times, the countdown and the shield stay.
      // «أ» and «خط اليوم» squeezed to 180 dp: the dome or the temperature may give way, the shield stays.
      const sky = Widget === PrayerTimes || Widget === PrayerWide || Widget === PrayerLine ? [] : ['١٥°'];
      for (const x of ['المغرب', 'العشاء', ...sky]) expect(t).toContain(x);
      // On a short arc the shield with its percentage stands in a corner: the end word under it gives way.
      // («القوس» this short is drawn as «أ», which has no words at the horizon.)
      if (Widget === PrayerList) expect(t.includes('شروق') || t.includes('غروب')).toBe(true);
      expect(t.join(' ')).toContain('١٨ جمادى الآخرة');
      expect(uris(tree)).toContain('muslimshield://azkar/e'); // the shield
      for (const n of flatten(tree)) if (typeof n.props.width === 'number') expect(n.props.width).toBeLessThanOrEqual(size.width);
    }
  });
});

describe('«خط اليوم» (board «prayerwide», ب)', () => {
  const H = 3600000;
  const T = [5, 12, 15, 17, 19].map((h) => h * H);
  it('places now among the prayers: over each at its time, between two in proportion, before Fajr on the way from Isha', () => {
    T.forEach((t, i) => expect(dayLineAt(T, t)).toBeCloseTo(i + 0.5));
    expect(dayLineAt(T, 8.5 * H)).toBeCloseTo(1);
    expect(dayLineAt(T, 0)).toBeCloseTo(0.25); // half way from yesterday's Isha (19) to Fajr (5)
    expect(dayLineAt(T, 24 * H)).toBeCloseTo(4.75);
    expect(dayLineAt([], 0)).toBe(0);
  });

  const discX = (s: Snapshot, width = 340) => {
    const svg = flatten(buildWidgetTree(<PrayerLine snapshot={s} size={{ width, height: 170 }} />)).map((n) => String(n.props.svgString ?? n.props.svg ?? '')).find((x) => x.includes('<!--disc'))!;
    const [x, y, w, h] = /<!--reach ([\d.,-]+)-->/.exec(svg)![1].split(',').map(Number);
    const [, W, Hh] = /<!--bounds ([\d.]+) ([\d.]+)-->/.exec(svg)!.map(Number);
    expect(x >= 0 && y >= 0 && x + w <= W && y + h <= Hh).toBe(true); // whole
    return x + w / 2;
  };
  it('moves right to left in Arabic, left to right in English, always whole', () => {
    const times = [8, 11, 14, 16].map((h) => new Date(2026, 10, 28, h, 30));
    const ar = times.map((t) => discX(snap(t)));
    const en = times.map((t) => discX(snap(t, {}, { ...SET, language: 'en' })));
    expect([...ar].sort((a, b) => b - a)).toEqual(ar);
    expect([...en].sort((a, b) => a - b)).toEqual(en);
    ar.forEach((x, i) => expect(x + en[i]).toBeCloseTo(ar[0] + en[0], 0)); // mirrored
  });
});

describe('the prayer widgets’ plumbing', () => {
  it('are drawn by their names', () => {
    // Without the weather behind them (widget/weatherMark), each name is its widget as it is.
    const s = { ...snap(DAY), wxMark: undefined };
    expect(renderWidgetFor(PRAYER_WIDGET_NAMES.wide, s).type).toBe(PrayerWide);
    expect(renderWidgetFor(PRAYER_WIDGET_NAMES.list, s).type).toBe(PrayerList);
    expect(renderWidgetFor(PRAYER_WIDGET_NAMES.arc, s).type).toBe(PrayerArc);
    expect(renderWidgetFor(PRAYER_WIDGET_NAMES.times, s).type).toBe(PrayerTimes);
    expect(renderWidgetFor(PRAYER_WIDGET_NAMES.line, s).type).toBe(PrayerLine);
  });

  it('redraw at the next change, and at least every few minutes', () => {
    const s = snap(DAY);
    expect(prayerRefreshAt(s)).toBeLessThanOrEqual(s.builtAtMs! + PRAYER_WIDGET_REFRESH_MS + 1500);
  });

  it('open a session’s azkar by link', () => {
    expect(parseDeepLink('muslimshield://azkar/e')).toEqual({ wird: false, adhan: null, azkar: 'e' });
    expect(parseDeepLink('muslimshield://azkar/m')).toEqual({ wird: false, adhan: null, azkar: 'm' });
    expect(parseDeepLink('muslimshield://wird')).toEqual({ wird: true, adhan: null });
  });

  it('draw the horizon and the ground under the arc, the sun at its place', () => {
    const svg = prayerArcSvg({ sun: { progress: 0.86 } as never, moon: null }, 160, 77);
    expect(svg).toContain('<rect x="0" y="62"'); // the ground band from the horizon down
    expect(svg).toContain('stroke-dasharray'); // the whole arch, faint
  });
});
