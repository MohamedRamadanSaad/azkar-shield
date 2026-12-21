/**
 * Dumps the widgets with the weather behind them (Mohamed, 21 Dec, «إيحاء الطقس في الخلفية»), for
 * scripts/screens/widget-sheet.py:
 *   WIDGET_DUMP=/tmp/wmark.json WIDGET_MARK=board npx jest __tests__/tools/weatherMark.dump.tsx --testMatch '**\/*.dump.tsx'
 * WIDGET_MARK=board: each style (أ/ب/ج) on three widgets, dark and light; otherwise the check: every
 * widget at its smallest and a phone's size, ar/en/de, ×1 and ×1.3, dark and light, every weather.
 */
import { writeFileSync } from 'node:fs';
import { AZKAR } from '../../src/data/azkar';
import { DEFAULT_SETTINGS } from '../../src/domain/settings';
import { buildSnapshot, withWeather, type Snapshot } from '../../src/domain/snapshot';
import { roundCoord, type WeatherKind } from '../../src/domain/weather';
import type { Lang, Settings, WidgetStyle } from '../../src/domain/types';
import { MARK_STYLES, type MarkStyle } from '../../src/art/weatherMark';
import { PRAYER_WIDGET_NAMES } from '../../src/widget/PrayerWidgets';
import { WIDGET_NAMES } from '../../src/widget/ShieldWidgets';
import { renderWidgetFor } from '../../src/widget/widgetTaskHandler';
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { buildWidgetTree } = require('react-native-android-widget/lib/commonjs/api/build-widget-tree');

const AT = new Date(2026, 11, 21, 13, 40);
function snap(lang: Lang, style: WidgetStyle, kind: WeatherKind, extra: Partial<Settings> = {}): Snapshot {
  const s: Settings = { ...DEFAULT_SETTINGS, onboarded: true, language: lang, widgetStyle: style, azkarAlertInWidget: true, ...extra };
  const reading = { at: AT.getTime() - 60_000, lat: roundCoord(s.location.latitude), lon: roundCoord(s.location.longitude), temp: 18, max: 22, min: 11, code: 2, day: true };
  const key = `m:2026-12-21`;
  const sn = withWeather(buildSnapshot(AT, s, { buckets: { [key]: AZKAR.slice(0, 9).map((z) => z.repeat) } }), reading, AT.getTime());
  return { ...sn, wxMark: kind };
}
const tree = (name: string, s: Snapshot, z: { width: number; height: number }, style?: MarkStyle) => buildWidgetTree(renderWidgetFor(name, s, z, style));
const KINDS: WeatherKind[] = ['sun', 'moon', 'partly', 'cloud', 'fog', 'rain', 'snow', 'storm', 'dust'];

it('dumps the weather behind the widgets', () => {
  if (process.env.WIDGET_MARK === 'board') {
    const W = [
      { name: PRAYER_WIDGET_NAMES.wide, z: { width: 340, height: 170 }, kind: 'partly' as WeatherKind },
      { name: PRAYER_WIDGET_NAMES.times, z: { width: 170, height: 300 }, kind: 'rain' as WeatherKind },
      { name: WIDGET_NAMES.shield, z: { width: 170, height: 170 }, kind: 'moon' as WeatherKind },
    ];
    const looks: { cap: string; s: (k: WeatherKind) => Snapshot }[] = [
      { cap: 'داكن', s: (k) => snap('ar', 'default', k) },
      { cap: 'فاتح', s: (k) => snap('ar', 'base', k, { widgetTheme: 'light' }) },
    ];
    const rows = [...MARK_STYLES, 'none' as const].map((st) => ({
      label: st,
      widgets: looks.flatMap((l) => W.map((w) => ({ cap: l.cap, w: w.z.width, h: w.z.height, tree: tree(w.name, st === 'none' ? { ...l.s(w.kind), wxMark: undefined } : l.s(w.kind), w.z, st === 'none' ? undefined : st) }))),
    }));
    writeFileSync(process.env.WIDGET_DUMP ?? '/tmp/wmark.json', JSON.stringify({ rows }));
    return;
  }
  const SIZES: Record<string, { width: number; height: number }[]> = {
    [WIDGET_NAMES.times]: [{ width: 250, height: 110 }, { width: 340, height: 170 }],
    [WIDGET_NAMES.shield]: [{ width: 110, height: 110 }, { width: 170, height: 170 }],
    [WIDGET_NAMES.board]: [{ width: 250, height: 180 }, { width: 340, height: 330 }],
    [WIDGET_NAMES.wird]: [{ width: 250, height: 110 }, { width: 340, height: 170 }],
    [PRAYER_WIDGET_NAMES.wide]: [{ width: 180, height: 110 }, { width: 340, height: 170 }],
    [PRAYER_WIDGET_NAMES.list]: [{ width: 250, height: 110 }, { width: 340, height: 300 }],
    [PRAYER_WIDGET_NAMES.arc]: [{ width: 250, height: 110 }, { width: 340, height: 300 }],
    [PRAYER_WIDGET_NAMES.times]: [{ width: 110, height: 110 }, { width: 170, height: 300 }],
  };
  // Every column a look, a language and a text size; the weather kinds go round the columns so every one shows on every widget.
  const COLS: { cap: string; s: (k: WeatherKind) => Snapshot }[] = [
    { cap: 'ar ×1', s: (k) => snap('ar', 'default', k) },
    { cap: 'ar ×1.3', s: (k) => snap('ar', 'navy', k, { widgetFont: 1.3 }) },
    { cap: 'ar فاتح ×1', s: (k) => snap('ar', 'base', k, { widgetTheme: 'light' }) },
    { cap: 'ar فاتح ×1.3', s: (k) => snap('ar', 'base', k, { widgetTheme: 'light', widgetFont: 1.3 }) },
    { cap: 'ar داكن', s: (k) => snap('ar', 'base', k) },
    { cap: 'en ×1.3', s: (k) => snap('en', 'dawn', k, { widgetFont: 1.3 }) },
    { cap: 'en فاتح', s: (k) => snap('en', 'base', k, { widgetTheme: 'light' }) },
    { cap: 'de ×1', s: (k) => snap('de', 'emerald', k) },
    { cap: 'de فاتح ×1.3', s: (k) => snap('de', 'base', k, { widgetTheme: 'light', widgetFont: 1.3 }) },
  ];
  let r = 0;
  const rows = Object.entries(SIZES).flatMap(([name, sizes]) =>
    sizes.map((z) => {
      r += 1;
      return { label: `${name} ${z.width}×${z.height}`, widgets: COLS.map((c, i) => { const k = KINDS[(i + r) % KINDS.length]; return { cap: `${c.cap} ${k}`, w: z.width, h: z.height, tree: tree(name, c.s(k), z) }; }) };
    }),
  );
  writeFileSync(process.env.WIDGET_DUMP ?? '/tmp/wmark.json', JSON.stringify({ rows }));
});
