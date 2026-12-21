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
import { PrayerArc, PrayerList, PrayerTimes, PrayerWide } from '../../src/widget/PrayerWidgets';
import { applyRead, newPlan, todayOf } from '../../src/domain/wird';
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { buildWidgetTree } = require('react-native-android-widget/lib/commonjs/api/build-widget-tree');

// Medium (4x2) and large (4x4) cells differ by launcher and phone width.
const SIZES = [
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
const LANGS = (process.env.WIDGET_LANGS || 'ar en fr de pt').split(' ') as Lang[];
const THEMES: WidgetTheme[] = ['dark', 'light'];
// Place variants: a listed district, an Arabic GPS name with nothing listed nearby, the longest listed city.
const PLACES = {
  '': DEFAULT_SETTINGS.location,
  gps: { latitude: 21.49, longitude: 39.25, label: 'حي الأمير عبدالمجيد بن عبدالعزيز' },
  long: { latitude: 50.1109, longitude: 8.6821, label: 'فرانكفورت', placeId: 'frankfurt' },
};

// Plus the soft red of pending azkar (morning at 13:00, evening at 20:00, with the "!"), and the widget's own text size at both ends.
const VARIANTS: Record<string, { location?: (typeof PLACES)[keyof typeof PLACES]; alert?: boolean; at?: Date; font?: number; urgent?: boolean; noWeather?: boolean; noPlace?: boolean; code?: number }> = {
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
  day13: { at: new Date(2026, 11, 21, 10, 30), font: 1.3 },
};

it('dumps widget trees', () => {
  const out = [];
  for (const lang of LANGS)
    for (const theme of THEMES)
      for (const [variant, v] of Object.entries(VARIANTS)) {
        const s = { ...DEFAULT_SETTINGS, onboarded: !v.noPlace, showWeather: !v.noWeather, language: lang, widgetTheme: theme, location: v.location ?? DEFAULT_SETTINGS.location, azkarAlertInWidget: !!v.alert, widgetFont: v.font ?? 1, ...(v.urgent ? { reminders: { ...DEFAULT_SETTINGS.reminders, e: { ...DEFAULT_SETTINGS.reminders.e, anchor: 'before' as const, minutes: 30 } } } : {}) };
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
        for (const z of SIZES)
          out.push({
            ...z,
            lang,
            theme,
            variant,
            shield: buildWidgetTree(<ShieldWidget snapshot={snap} size={{ width: Math.floor(z.w / 2), height: Math.floor(z.w / 2) }} />),
            times: buildWidgetTree(<TimesWidget snapshot={snap} size={{ width: z.w, height: z.medium }} />),
            board: buildWidgetTree(<BoardWidget snapshot={snap} size={{ width: z.w, height: z.large }} />),
            wird: buildWidgetTree(<WirdWidget snapshot={wirdSnap} size={{ width: z.w, height: z.medium }} />),
            wirdDone: buildWidgetTree(<WirdWidget snapshot={wirdDoneSnap} size={{ width: z.w, height: z.medium }} />),
            pwide: buildWidgetTree(<PrayerWide snapshot={snap} size={{ width: z.w, height: z.medium }} />),
            plist: buildWidgetTree(<PrayerList snapshot={snap} size={{ width: z.w, height: Math.min(z.large, 300) }} />),
            parc: buildWidgetTree(<PrayerArc snapshot={snap} size={{ width: z.w, height: Math.min(z.large, 300) }} />),
            ptimes: buildWidgetTree(<PrayerTimes snapshot={snap} size={{ width: Math.floor(z.w / 2), height: Math.min(z.large, 300) }} />),
          });
      }
  writeFileSync(process.env.WIDGET_DUMP ?? '/tmp/widget-trees.json', JSON.stringify(out));
});
