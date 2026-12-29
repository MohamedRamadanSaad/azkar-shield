/**
 * The widget picker's pictures (Mohamed, 21 Dec, board «azkartimesarc»: the list showed a round arc,
 * the widget added another): the nine widgets' layout trees at one fixed moment, the same trees the
 * phone draws, so the pictures are rendered from the widgets' own code. Shared by the dump that
 * renders the PNGs (widgetPreviews.dump.tsx, `npm run previews`) and the test that holds each PNG to
 * its tree (__tests__/config/widgetPreviews.test.ts).
 *
 * The moment: Monday 21 Dec 2026, 10:30 in Riyadh, partly cloudy, 22°, the morning azkar read; Arabic,
 * the dark widget theme, a phone-sized cell (340 dp wide, 4×2 of 170 dp, 4×4 of 330).
 */
import { createHash } from 'node:crypto';
import { AZKAR } from '../../src/data/azkar';
import { HADITHS } from '../../src/data/hadeethenc';
import { matnOf } from '../../src/domain/talib';
import { DEFAULT_SETTINGS } from '../../src/domain/settings';
import { buildSnapshot, withWeather } from '../../src/domain/snapshot';
import { roundCoord } from '../../src/domain/weather';
import { BoardWidget, ShieldWidget, TimesWidget, WirdWidget } from '../../src/widget/ShieldWidgets';
import { AlertsWidget } from '../../src/widget/AlertsWidget';
import { AllWidget } from '../../src/widget/AllWidget';
import { HadithWidget } from '../../src/widget/HadithWidget';
import { PrayerArc, PrayerLine, PrayerList, PrayerTimes, PrayerWide } from '../../src/widget/PrayerWidgets';
import { newPlan, todayOf } from '../../src/domain/wird';
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { buildWidgetTree } = require('react-native-android-widget/lib/commonjs/api/build-widget-tree');

export const PREVIEW_AT = new Date(2026, 11, 21, 10, 30);
export const PREVIEW_CELL = { w: 340, medium: 170, large: 330 } as const;
/** A hadith of the encyclopedia as «طالب العلم» gives it to the widgets. */
export const PREVIEW_HADITH = (() => {
  const h = HADITHS.find((x) => x.id === 5437) ?? HADITHS.find((x) => matnOf(x))!;
  return { state: 'today' as const, programme: 'main', id: h.id, lead: h.text.slice(0, h.text.indexOf('«')).trim(), matn: matnOf(h)!, source: `${h.attribution}${h.grade ? ` (${h.grade})` : ''}` };
})();

/** Each widget's name in app.json and its tree's key. */
export const PREVIEW_KEYS = { AzkarTimes: 'times', AzkarShield: 'shield', AzkarBoard: 'board', AzkarWird: 'wird', AzkarAll: 'all0', AzkarHadith: 'hadith', AzkarAlerts: 'alerts', PrayerWide: 'pwide', PrayerLine: 'pline', PrayerList: 'plist', PrayerArc: 'parc', PrayerTimes: 'ptimes' } as const;

/** The trees, keyed as scripts/screens/widget-previews.py reads them, and the countdown as the phone shows it then. */
export function previewTrees(): { trees: Record<(typeof PREVIEW_KEYS)[keyof typeof PREVIEW_KEYS], unknown>; count: string } {
  const at = PREVIEW_AT;
  const s = { ...DEFAULT_SETTINGS, onboarded: true, showWeather: true, language: 'ar' as const, widgetTheme: 'dark' as const };
  const reading = { at: at.getTime() - 60_000, lat: roundCoord(s.location.latitude), lon: roundCoord(s.location.longitude), temp: 22, max: 28, min: 15, code: 2, day: true };
  const snap = withWeather(buildSnapshot(at, s, { buckets: { 'm:2026-12-21': AZKAR.map((z) => z.repeat) } }), reading, at.getTime());
  const plan = newPlan({ startDate: '2026-12-20', startAyah: 0, mode: { kind: 'days', days: 30 }, now: 1 });
  const wired = { ...s, wird: { ...s.wird, plan: { ...plan, read: todayOf(plan, '2026-12-20').portion.to } } };
  const wirdSnap = buildSnapshot(at, wired, { buckets: {} });
  const { w, medium, large } = PREVIEW_CELL;
  const L = Math.min(large, 300);
  const trees = {
    shield: buildWidgetTree(<ShieldWidget snapshot={snap} size={{ width: Math.floor(w / 2), height: Math.floor(w / 2) }} />),
    times: buildWidgetTree(<TimesWidget snapshot={snap} size={{ width: w, height: medium }} />),
    board: buildWidgetTree(<BoardWidget snapshot={snap} size={{ width: w, height: large }} />),
    wird: buildWidgetTree(<WirdWidget snapshot={wirdSnap} size={{ width: w, height: medium }} />),
    all0: buildWidgetTree(<AllWidget snapshot={{ ...snap, wird: wirdSnap.wird }} size={{ width: w, height: medium }} />).children[0],
    hadith: buildWidgetTree(<HadithWidget snapshot={{ ...snap, hadith: PREVIEW_HADITH }} size={{ width: w, height: medium }} />).children[0],
    alerts: buildWidgetTree(<AlertsWidget snapshot={snap} size={{ width: w, height: medium }} />),
    pwide: buildWidgetTree(<PrayerWide snapshot={snap} size={{ width: w, height: medium }} />),
    pline: buildWidgetTree(<PrayerLine snapshot={snap} size={{ width: w, height: medium }} />),
    plist: buildWidgetTree(<PrayerList snapshot={snap} size={{ width: w, height: L }} />),
    parc: buildWidgetTree(<PrayerArc snapshot={snap} size={{ width: w, height: L }} />),
    ptimes: buildWidgetTree(<PrayerTimes snapshot={snap} size={{ width: Math.floor(w / 2), height: L }} />),
  };
  const left = Math.max(0, Math.round((snap.next.atMs - at.getTime()) / 1000));
  const p2 = (v: number) => String(Math.floor(v)).padStart(2, '0');
  const count = `${p2(left / 3600)}:${p2((left % 3600) / 60)}`.replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d]);
  return { trees, count };
}

/** A tree's fingerprint: any change to what the widget draws changes it. */
export const fingerprint = (tree: unknown) => createHash('sha256').update(JSON.stringify(tree)).digest('hex').slice(0, 16);
