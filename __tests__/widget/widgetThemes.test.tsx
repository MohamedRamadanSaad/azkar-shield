/**
 * The widgets' looks and what they show (Mohamed, 20 Dec 23:14–23:24): «الافتراضي» (the dashboard
 * «الأساسي», the others «سماوي»), «الأساسي», «كحلي», «سماوي», «فجر», «زمردي», «تلقائي»; the background
 * opacity; the date, the next prayer's time and countdown, the seconds, the shield and the
 * temperature; and the weather drawn over the sun or the moon.
 */
import { DEFAULT_SETTINGS, mergeSettings } from '../../src/domain/settings';
import { EMPTY_PROGRESS } from '../../src/domain/progress';
import { buildSnapshot, withWeather, type Snapshot } from '../../src/domain/snapshot';
import { computeDayTimes } from '../../src/domain/prayerTimes';
import { roundCoord } from '../../src/domain/weather';
import { autoPhase, LOOK_COLOURS, widgetLook, type LookId } from '../../src/domain/widgetLook';
import type { Settings } from '../../src/domain/types';
import { weatherOver, wxOf } from '../../src/art/weatherOver';
import { prayerArcSvg } from '../../src/widget/prayerArt';
import { PRAYER_WIDGET_NAMES, PrayerArc, PrayerLine, PrayerList, PrayerTimes, PrayerWide } from '../../src/widget/PrayerWidgets';
import { bareTime, WIDGET_NAMES } from '../../src/widget/ShieldWidgets';
import { renderWidgetFor } from '../../src/widget/widgetTaskHandler';
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { buildWidgetTree } = require('react-native-android-widget/lib/commonjs/api/build-widget-tree');

type Node = { type: string; props: Record<string, unknown>; children?: Node[] };
const flatten = (n: Node): Node[] => [n, ...(n.children ?? []).flatMap(flatten)];
const texts = (tree: Node) => flatten(tree).filter((n) => n.type === 'TextWidget').map((n) => n.props.text as string);
const slots = (tree: Node) => flatten(tree).filter((n) => (n.props.clickActionData as { countdownTo?: number } | undefined)?.countdownTo !== undefined);

const SET: Settings = { ...DEFAULT_SETTINGS, onboarded: true, language: 'ar' };
const DAY = new Date(2026, 10, 28, 13, 0);
function snap(settings: Partial<Settings> = {}, at = DAY, code = 61): Snapshot {
  const s = { ...SET, ...settings };
  const reading = { at: at.getTime() - 60_000, lat: roundCoord(s.location.latitude), lon: roundCoord(s.location.longitude), temp: 15, max: 20, min: 9, code, day: true };
  return withWeather(buildSnapshot(at, s, EMPTY_PROGRESS), reading, at.getTime());
}
const ALL = [...Object.values(WIDGET_NAMES), ...Object.values(PRAYER_WIDGET_NAMES)];

function lum(hex: string) {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}
const contrast = (a: string, b: string) => (Math.max(lum(a), lum(b)) + 0.05) / (Math.min(lum(a), lum(b)) + 0.05);

/** The cards of «الكل في واحد», or the widget itself. */
const cardsOf = (tree: Node): Node[] => (tree.props.clickAction === 'CARDS' ? tree.children! : [tree]);

describe('the looks', () => {
  it('keep every text at 4.5:1 or more on the lighter end of their background, and on the pill', () => {
    for (const [id, c] of Object.entries(LOOK_COLOURS) as [LookId, (typeof LOOK_COLOURS)[LookId]][]) {
      for (const ink of [c.text, c.muted, c.accent]) expect([id, contrast(ink, c.b)]).toEqual([id, expect.any(Number)]);
      for (const ink of [c.text, c.muted, c.accent]) expect(contrast(ink, c.b)).toBeGreaterThanOrEqual(id === 'base-light' ? 4.5 : 4.5);
      expect(contrast(c.pillText, c.pill)).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('are «تلقائي» (the changing colour) for everyone, new or upgrading, until another is chosen (Mohamed, 23 Dec)', () => {
    expect(DEFAULT_SETTINGS.widgetStyle).toBe('auto');
    // «الافتراضي» of the builds before was this default, so it moves on to the new one.
    expect(mergeSettings({ widgetStyle: 'default' }).widgetStyle).toBe('auto');
    expect(mergeSettings({ settingsVersion: 6, widgetTheme: 'dark' }).widgetStyle).toBe('auto');
    expect(mergeSettings({ widgetStyle: 'emerald' }).widgetStyle).toBe('emerald');
    expect(mergeSettings({ widgetStyle: 'neon' }).widgetStyle).toBe('auto');
    expect(mergeSettings({ widgetOpacity: 0.1 }).widgetOpacity).toBe(0.4);
    expect(mergeSettings({ widgetOpacity: 'x' }).widgetOpacity).toBe(1);
    // The temperature follows the older switch for settings saved before this one existed.
    expect(mergeSettings({ showWeather: false }).widgetShow.temp).toBe(false);
    expect(mergeSettings({}).widgetShow).toEqual({ temp: true, seconds: true, azkar: true, date: true, next: true, mark: true });
  });

  it('«تلقائي», the default: every widget, the dashboard too, in the hour\'s colours', () => {
    const s = snap();
    for (const name of ALL) {
      const tree: Node = buildWidgetTree(renderWidgetFor(name, s, { width: 340, height: name === WIDGET_NAMES.shield ? 170 : 200 }));
      for (const card of cardsOf(tree)) expect(card.props.backgroundGradient).toMatchObject({ from: '#ff0f3d82', to: '#ff2563a0' });
    }
  });

  it('«الأساسي»: the dashboard in the dark or light card', () => {
    const light: Node = buildWidgetTree(renderWidgetFor(WIDGET_NAMES.times, snap({ widgetStyle: 'base', widgetTheme: 'light' }), { width: 340, height: 180 }));
    expect(light.props.backgroundColor).toBe('#f7faf8f2');
  });

  it('one look on all the widgets, at the chosen opacity; «كحلي» runs top to bottom', () => {
    for (const name of ALL) {
      const tree: Node = buildWidgetTree(renderWidgetFor(name, snap({ widgetStyle: 'navy', widgetOpacity: 0.5 }), { width: 340, height: 200 }));
      for (const card of cardsOf(tree)) expect(card.props.backgroundGradient).toMatchObject({ from: '#80142a5c', to: '#80173e7e', orientation: 'TOP_BOTTOM' });
    }
    const base: Node = buildWidgetTree(renderWidgetFor(PRAYER_WIDGET_NAMES.wide, snap({ widgetStyle: 'base' }), { width: 340, height: 170 }));
    expect(base.props.backgroundColor).toBe('#f0262a32');
  });

  it('«تلقائي»: dawn from Fajr until a little after sunrise and around Maghrib, sky by day, indigo at night', () => {
    const loc = DEFAULT_SETTINGS.location;
    const today = computeDayTimes(DAY, loc, DEFAULT_SETTINGS.offsets, DEFAULT_SETTINGS.method);
    const tomorrow = new Date(today.fajr.getTime() + 24 * 3600_000);
    const at = (d: Date, min: number) => autoPhase(new Date(d.getTime() + min * 60_000), today, tomorrow).id;
    expect(at(today.fajr, -5)).toBe('night');
    expect(at(today.fajr, 5)).toBe('dawn');
    expect(at(today.sunrise, 20)).toBe('dawn');
    expect(at(today.sunrise, 40)).toBe('sky');
    expect(at(today.maghrib, -20)).toBe('dawn');
    expect(at(today.isha, 5)).toBe('night');
    // The widget asks to be redrawn when the colour changes.
    const s = buildSnapshot(new Date(today.sunrise.getTime() + 20 * 60_000), { ...SET, widgetStyle: 'auto' }, EMPTY_PROGRESS);
    expect(s.look.id).toBe('dawn');
    expect(s.refreshAtMs).toBeLessThanOrEqual(today.sunrise.getTime() + 30 * 60_000);
    expect(widgetLook('auto', 'dark', 1, 'night').id).toBe('night');
  });
});

describe('what the widgets show', () => {
  const sizeOf = (W: unknown) => (W === PrayerTimes ? { width: 176, height: 300 } : { width: 368, height: 262 });
  const PRAYER = [PrayerWide, PrayerLine, PrayerList, PrayerArc, PrayerTimes] as const;

  it('the date on top, the next prayer with its time beside it, and the live countdown under it', () => {
    const s = snap();
    for (const W of PRAYER) {
      const tree: Node = buildWidgetTree(<W snapshot={s} size={sizeOf(W)} />);
      const t = texts(tree);
      expect(t.some((x) => x === s.dates.line || x === s.dates.short)).toBe(true);
      expect(t.some((x) => x === s.next.time || x === bareTime(s.next.time))).toBe(true);
      expect(t).not.toContain(s.next.countdown); // «بعد…» gave way to the countdown
      expect(slots(tree)).toHaveLength(1);
    }
  });

  it('leave out what is switched off, all at once', () => {
    const off = snap({ widgetShow: { temp: false, seconds: true, azkar: false, date: false, next: false, mark: false } });
    for (const W of PRAYER) {
      const tree: Node = buildWidgetTree(<W snapshot={off} size={sizeOf(W)} />);
      const t = texts(tree);
      expect(t).not.toContain(off.dates.line);
      expect(t).not.toContain(off.dates.short);
      expect(t).not.toContain('١٥°');
      expect(slots(tree)).toHaveLength(0);
      expect(flatten(tree).filter((n) => n.type === 'SvgWidget')).toHaveLength(1); // the arc alone, no shield
    }
  });

  it('without the seconds: the time left in hours and minutes, redrawn each minute', () => {
    const s = snap({ widgetShow: { temp: true, seconds: false, azkar: true, date: true, next: true, mark: true } });
    expect(s.refreshAtMs).toBeLessThanOrEqual(DAY.getTime() + 60_000);
    for (const W of PRAYER) {
      const tree: Node = buildWidgetTree(<W snapshot={s} size={sizeOf(W)} />);
      expect(slots(tree)).toHaveLength(0);
      expect(texts(tree)).toContain(s.next.left);
    }
    const times: Node = buildWidgetTree(renderWidgetFor(WIDGET_NAMES.times, s, { width: 340, height: 180 }));
    expect(texts(times)).toContain(s.next.left);
  });
});

describe('the weather over the sun and the moon (Mohamed, 20 Dec 23:19)', () => {
  it('maps the app’s weather to the seven drawings, clear when unknown', () => {
    // The app's own kinds (board «weathericons», 21 Dec): the arc and the small picture beside the place agree.
    expect([wxOf('sun'), wxOf('moon'), wxOf('partly'), wxOf('cloud'), wxOf('rain'), wxOf('storm'), wxOf('fog'), wxOf('dust'), wxOf('snow'), wxOf(undefined)]).toEqual(['clear', 'clear', 'partly', 'cloud', 'rain', 'storm', 'fog', 'dust', 'snow', 'clear']);
    expect([wxOf('sun', true), wxOf('mostly'), wxOf('mostly', true), wxOf('dark'), wxOf('showers'), wxOf('drizzle')]).toEqual(['dim', 'mostly', 'mostlyDim', 'dark', 'showers', 'drizzle']);
    expect(weatherOver('clear', 10, 10, 5)).toBe('');
    expect(weatherOver('rain', 10, 10, 5)).toContain('#8FD0FF'); // slanted drops
    expect(weatherOver('rain', 10, 10, 5, { box: { w: 99, h: 99 }, tone: 'muted' })).toContain('#7CC4FF');
    expect(weatherOver('storm', 10, 10, 5)).toContain('#FFD23F'); // the lightning
  });

  it('draws it in the widget’s arc', () => {
    const svg = prayerArcSvg({ sun: { progress: 0.5 } as never, moon: null }, 160, 77, undefined, 'snow');
    expect(svg).toContain('<!--wx full');
    expect(svg).toContain('#FFFFFF'); // the flakes
    const s = snap({}, DAY, 61); // rain
    const tree: Node = buildWidgetTree(<PrayerWide snapshot={s} size={{ width: 368, height: 183 }} />);
    expect(flatten(tree).some((n) => n.type === 'SvgWidget' && String(n.props.svgString ?? n.props.svg).includes('#8FD0FF'))).toBe(true);
  });
});
