/**
 * Dumps the widgets' native layout trees (what Android draws) at a few launcher
 * sizes, in every language and widget theme, and with long place names, for
 * render-widgets.py and the audit. Run through jest:
 *   (see scripts/screens/shoot.sh and audit.mjs for the command)
 */
import { writeFileSync } from 'node:fs';
import { AZKAR } from '../../src/data/azkar';
import { DEFAULT_SETTINGS } from '../../src/domain/settings';
import { buildSnapshot, withWeather } from '../../src/domain/snapshot';
import { roundCoord } from '../../src/domain/weather';
import type { Lang, WidgetTheme } from '../../src/domain/types';
import { BoardWidget, ShieldWidget, TimesWidget, WirdWidget } from '../../src/widget/ShieldWidgets';
import { AlertsWidget } from '../../src/widget/AlertsWidget';
import { AllWidget } from '../../src/widget/AllWidget';
import { HadithWidget } from '../../src/widget/HadithWidget';
import { HADITHS } from '../../src/data/hadeethenc';
import { matnOf } from '../../src/domain/talib';
import { PrayerArc, PrayerLine, PrayerList, PrayerTimes, PrayerWide } from '../../src/widget/PrayerWidgets';
import { applyRead, newPlan, todayOf } from '../../src/domain/wird';
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { buildWidgetTree } = require('react-native-android-widget/lib/commonjs/api/build-widget-tree');

// Medium (4x2) and large (4x4) cells differ by launcher and phone width.
type Cell = { name: string; w: number; medium: number; large: number; tall?: number };
const USUAL: Cell[] = [
  // 4 cells on a 5-column launcher, or a narrow phone (Mohamed's report, 17 Dec): the widget's own minimum is 250 dp.
  { name: 'narrow250', w: 250, medium: 110, large: 180 },
  { name: 'narrow275', w: 275, medium: 130, large: 250 },
  { name: 'small-phone', w: 300, medium: 150, large: 300 },
  { name: 'phone', w: 340, medium: 170, large: 330 },
  { name: 'large-phone', w: 368, medium: 183, large: 300 },
  { name: 'tall', w: 368, medium: 200, large: 420 },
  // A Galaxy S24 Ultra 4x2 (Mohamed's phone, 2 Dec): taller than the drawing used to fill.
  { name: 's24u', w: 345, medium: 215, large: 440 },
];
/**
 * The size each wide widget lands at, every column of the home screen (Mohamed, 25 Dec), from the
 * narrowest phone to a tablet, as `cell` dp: the grid's width is the screen's less 28 dp (Pixel; the
 * sizes in Android's widget guide) or 51 (One UI: a Galaxy S24 Ultra gives 345 × 215), and a widget
 * is 16 less than its cells. `tall` is what the three-row widgets land at, `large` the board
 * made a row taller.
 * Then the sizes a widget may end at: one row, and the largest a phone and a tablet have.
 */
const FIRST: Cell[] = [
  { name: 'w253-320oneui', w: 253, medium: 140, large: 300, tall: 218 },
  { name: 'w276-320pixel', w: 276, medium: 178, large: 372, tall: 275 },
  { name: 'w277-344fold', w: 277, medium: 200, large: 416, tall: 308 },
  { name: 'w293-360oneui', w: 293, medium: 150, large: 316, tall: 233 },
  { name: 'w316-360pixel', w: 316, medium: 195, large: 406, tall: 300 },
  { name: 'w326-393oneui', w: 326, medium: 205, large: 426, tall: 315 },
  { name: 'w349-393pixel', w: 349, medium: 220, large: 455, tall: 337 },
  { name: 'w345-412oneui6', w: 345, medium: 215, large: 446, tall: 331 },
  { name: 'w345-412oneui5', w: 345, medium: 260, large: 536, tall: 398 },
  { name: 'w368-412pixel', w: 368, medium: 250, large: 516, tall: 383 },
  { name: 'w396-440pixel', w: 396, medium: 256, large: 528, tall: 392 },
  { name: 'w533-600foldopen', w: 533, medium: 230, large: 476, tall: 353 },
  { name: 'w630-674foldopen', w: 630, medium: 240, large: 496, tall: 368 },
  { name: 'w733-800tablet', w: 733, medium: 260, large: 536, tall: 398 },
  { name: 'w1200-1280tabletwide', w: 1200, medium: 180, large: 400, tall: 280 },
];
const ENDS: Cell[] = [
  // One row, where a launcher works the height out from minHeight alone on tall cells.
  { name: 'w253-onerow', w: 253, medium: 110, large: 180, tall: 180 },
  { name: 'w293-onerow', w: 293, medium: 110, large: 180, tall: 180 },
  { name: 'w345-onerow', w: 345, medium: 122, large: 215, tall: 215 },
  { name: 'w396-onerow', w: 396, medium: 120, large: 256, tall: 256 },
  { name: 'w250-smallest', w: 250, medium: 110, large: 180, tall: 110 },
  // Only the two that may be this narrow.
  { name: 'w180-smallest', w: 180, medium: 110, large: 180, tall: 110 },
  { name: 'w345-threerows', w: 345, medium: 331, large: 446, tall: 446 },
  { name: 'w396-largest', w: 396, medium: 700, large: 700, tall: 700 },
  { name: 'w733-largest', w: 733, medium: 1000, large: 1000, tall: 1000 },
];
const SETS: Record<string, Cell[]> = { usual: USUAL, first: FIRST, ends: ENDS };
const SIZES: Cell[] = (process.env.WIDGET_SET || 'usual').split(' ').flatMap((n: string) => SETS[n]).filter((z: Cell) => !process.env.WIDGET_CELLS || new RegExp(process.env.WIDGET_CELLS).test(z.name));
const LANGS = (process.env.WIDGET_LANGS || 'ar en fr de pt').split(' ') as Lang[];
// «clear» is the dark one at the lowest opacity Settings gives.
const THEMES = (process.env.WIDGET_THEMES || 'dark light').split(' ') as (WidgetTheme | 'clear')[];
// Place variants: a listed district, an Arabic GPS name with nothing listed nearby, the longest listed city.
const PLACES = {
  '': DEFAULT_SETTINGS.location,
  gps: { latitude: 21.49, longitude: 39.25, label: 'حي الأمير عبدالمجيد بن عبدالعزيز' },
  long: { latitude: 50.1109, longitude: 8.6821, label: 'فرانكفورت', placeId: 'frankfurt' },
};

// Plus the soft red of pending azkar (morning at 13:00, evening at 20:00, with the "!"), and the widget's own text size at both ends.
const VARIANTS: Record<string, { location?: (typeof PLACES)[keyof typeof PLACES]; alert?: boolean; at?: Date; font?: number; urgent?: boolean; noWeather?: boolean; noPlace?: boolean; code?: number; six?: boolean }> = {
  '': {},
  gps: { location: PLACES.gps },
  long: { location: PLACES.long },
  missedm: { alert: true, at: new Date(2026, 10, 28, 13, 0) },
  missede: { alert: true, at: new Date(2026, 10, 28, 20, 0) },
  font14: { alert: true, at: new Date(2026, 10, 28, 13, 0), font: 1.4 },
  font08: { font: 0.8 },
  // The evening azkar time running out (before Maghrib, «before» reminder): the shield, Maghrib and the countdown flash.
  urgent: { alert: true, at: new Date(2026, 10, 28, 16, 50), urgent: true },
  // The temperature switched off in Settings (every other variant shows it; the long place with a wide "-12°").
  noweather: { noWeather: true },
  // The prayer widgets (20 Dec): before Maghrib with the morning read, at night with both read, and no place chosen yet.
  pwday: { at: new Date(2026, 10, 28, 16, 17) },
  pwnight: { at: new Date(2026, 10, 28, 22, 47) },
  noplace: { noPlace: true },
  // The moon as it is (board «azkartimesarc», 21 Dec): a clear night with the waxing gibbous moon, a
  // partly cloudy morning, each at the default and the large widget text.
  moon: { at: new Date(2026, 11, 21, 20, 5), code: 0 },
  moon13: { at: new Date(2026, 11, 21, 20, 5), code: 0, font: 1.3 },
  // Sunrise among the prayers (off by default): six columns, at the large widget text.
  six13: { at: new Date(2026, 10, 28, 16, 17), six: true, font: 1.3 },
  day13: { at: new Date(2026, 11, 21, 10, 30), font: 1.3 },
};

// A hadith of the usual length and a long one (some 250 letters), as «طالب العلم» gives them.
const HADITH = [90, 330].map((n) => {
  const h = HADITHS.filter((x) => (matnOf(x)?.length ?? 0) >= n).sort((a, b) => matnOf(a)!.length - matnOf(b)!.length)[0];
  return { state: 'today' as const, programme: 'main', id: h.id, lead: h.text.slice(0, h.text.indexOf('«')).trim(), matn: matnOf(h)!, source: `${h.attribution} (${h.grade})` };
});

const WANTED = process.env.WIDGET_VARIANTS?.split(' ');

it('dumps widget trees', () => {
  const out = [];
  for (const lang of LANGS)
    for (const theme of THEMES)
      for (const [variant, v] of Object.entries(VARIANTS).filter(([n]) => !WANTED || WANTED.includes(n || 'plain'))) {
        const s = { ...DEFAULT_SETTINGS, onboarded: !v.noPlace, showWeather: !v.noWeather, language: lang, widgetTheme: theme === 'light' ? ('light' as const) : ('dark' as const), ...(process.env.WIDGET_SET ? { widgetStyle: 'base' as const } : {}), ...(theme === 'clear' ? { widgetOpacity: 0 } : {}), location: v.location ?? DEFAULT_SETTINGS.location, azkarAlertInWidget: !!v.alert, widgetFont: v.font ?? 1, ...(v.six ? { sunrise: { ...DEFAULT_SETTINGS.sunrise, showInWidget: true } } : {}), ...(v.urgent ? { reminders: { ...DEFAULT_SETTINGS.reminders, e: { ...DEFAULT_SETTINGS.reminders.e, anchor: 'before' as const, minutes: 30 } } } : {}) };
        // 06:54: before sunrise, the morning session open, the longest next-prayer label in most languages.
        const when = v.at ?? new Date(2026, 10, 28, 4, 54);
        const reading = { at: when.getTime() - 60_000, lat: roundCoord(s.location.latitude), lon: roundCoord(s.location.longitude), temp: variant === 'long' ? -12 : 24, max: 28, min: 15, code: v.code ?? (variant === 'gps' ? 61 : 2), day: true };
        const full = AZKAR.map((z) => z.repeat);
        const buckets: Record<`${'m' | 'e'}:${string}`, number[]> = variant === 'pwday' ? { 'm:2026-11-28': full } : variant === 'pwnight' ? { 'm:2026-11-28': full, 'e:2026-11-28': full } : { 'e:2026-11-27': AZKAR.map((z, i) => (i < 20 ? z.repeat : 0)) };
        const snap = withWeather(buildSnapshot(when, s, { buckets }), reading, when.getTime());
        // The wird widget: today's portion (a long one, al-Baqara into Al Imran), and today read.
        const plan = newPlan({ startDate: '2026-11-27', startAyah: 0, mode: { kind: 'days', days: 30 }, now: 1 });
        const wired = { ...s, wird: { ...s.wird, plan: { ...plan, read: todayOf(plan, '2026-11-27').portion.to } } };
        const at = new Date(2026, 10, 28, 13, 0);
        const wirdSnap = buildSnapshot(at, wired, { buckets: {} });
        const readToday = applyRead(wired.wird, todayOf(wired.wird.plan, '2026-11-28').portion, '2026-11-28');
        const wirdDoneSnap = buildSnapshot(at, { ...wired, wird: readToday }, { buckets: {} });
        for (const z of SIZES) {
          const tall = z.tall ?? Math.min(z.large, 300);
          out.push({
            ...z,
            lang,
            theme,
            variant,
            ...(z.w < 250 ? {} : {
              shield: buildWidgetTree(<ShieldWidget snapshot={snap} size={{ width: Math.floor(z.w / 2), height: Math.floor(z.w / 2) }} />),
              times: buildWidgetTree(<TimesWidget snapshot={snap} size={{ width: z.w, height: z.medium }} />),
              board: buildWidgetTree(<BoardWidget snapshot={snap} size={{ width: z.w, height: z.large }} />),
              wird: buildWidgetTree(<WirdWidget snapshot={wirdSnap} size={{ width: z.w, height: z.medium }} />),
              wirdDone: buildWidgetTree(<WirdWidget snapshot={wirdDoneSnap} size={{ width: z.w, height: z.medium }} />),
            }),
            pwide: buildWidgetTree(<PrayerWide snapshot={snap} size={{ width: z.w, height: z.medium }} />),
            // «الكل في واحد»: its three cards, each as the launcher shows it.
            ...Object.fromEntries((buildWidgetTree(<AllWidget snapshot={{ ...snap, wird: wirdSnap.wird, hadith: HADITH[v.font === 1.4 ? 1 : 0] }} size={{ width: z.w, height: z.medium }} />).children as unknown[]).map((c, i) => [`all${i}`, c])),
            ...Object.fromEntries((buildWidgetTree(<HadithWidget snapshot={{ ...snap, hadith: HADITH[v.font === 1.4 ? 1 : 0] }} size={{ width: z.w, height: z.medium }} />).children as unknown[]).map((c, i) => [`hadith${i}`, c])),
            alerts: buildWidgetTree(<AlertsWidget snapshot={snap} size={{ width: z.w, height: z.medium }} />),
            pline: buildWidgetTree(<PrayerLine snapshot={snap} size={{ width: z.w, height: z.medium }} />),
            ...(z.w < 250 ? {} : {
              ...(z.tall && z.tall >= 180 ? { board3: buildWidgetTree(<BoardWidget snapshot={snap} size={{ width: z.w, height: tall }} />) } : {}),
              plist: buildWidgetTree(<PrayerList snapshot={snap} size={{ width: z.w, height: tall }} />),
              parc: buildWidgetTree(<PrayerArc snapshot={snap} size={{ width: z.w, height: tall }} />),
              ptimes: buildWidgetTree(<PrayerTimes snapshot={snap} size={{ width: Math.floor(z.w / 2), height: tall }} />),
            }),
          });
        }
      }
  writeFileSync(process.env.WIDGET_DUMP ?? '/tmp/widget-trees.json', JSON.stringify(out));
});
