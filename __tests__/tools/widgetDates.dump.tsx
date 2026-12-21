/**
 * Dumps every widget at its smallest size and at a phone's, with the long Hijri month (Jumada
 * al-Akhirah) and today's, in Arabic, English and German, at the default and the large widget text,
 * dark and light, for scripts/screens/widget-sheet.py (the dates in every widget, 21 Dec 07:31):
 *   WIDGET_DUMP=/tmp/wdates.json npx jest __tests__/tools/widgetDates.dump.tsx --testMatch '**\/*.dump.tsx'
 */
import { writeFileSync } from 'node:fs';
import { AZKAR } from '../../src/data/azkar';
import { DEFAULT_SETTINGS } from '../../src/domain/settings';
import { buildSnapshot, withWeather } from '../../src/domain/snapshot';
import { roundCoord } from '../../src/domain/weather';
import type { Lang, Settings, WidgetStyle } from '../../src/domain/types';
import { PRAYER_WIDGET_NAMES } from '../../src/widget/PrayerWidgets';
import { WIDGET_NAMES } from '../../src/widget/ShieldWidgets';
import { renderWidgetFor } from '../../src/widget/widgetTaskHandler';
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { buildWidgetTree } = require('react-native-android-widget/lib/commonjs/api/build-widget-tree');

const JUMADA = new Date(2026, 10, 25, 9, 10);
const RAJAB = new Date(2026, 11, 21, 7, 23);
function snap(at: Date, lang: Lang, style: WidgetStyle, extra: Partial<Settings> = {}) {
  const s: Settings = { ...DEFAULT_SETTINGS, onboarded: true, language: lang, widgetStyle: style, azkarAlertInWidget: true, ...extra };
  const reading = { at: at.getTime() - 60_000, lat: roundCoord(s.location.latitude), lon: roundCoord(s.location.longitude), temp: 18, max: 22, min: 11, code: 2, day: true };
  const key = `m:${at.getFullYear()}-${String(at.getMonth() + 1).padStart(2, '0')}-${String(at.getDate()).padStart(2, '0')}`;
  return withWeather(buildSnapshot(at, s, { buckets: { [key]: AZKAR.slice(0, 9).map((z) => z.repeat) } }), reading, at.getTime());
}
const COLS: { cap: string; s: () => ReturnType<typeof snap> }[] = [
  { cap: 'ar جمادى ×1', s: () => snap(JUMADA, 'ar', 'default') },
  { cap: 'ar جمادى ×1.3', s: () => snap(JUMADA, 'ar', 'default', { widgetFont: 1.3 }) },
  { cap: 'ar فاتح ×1', s: () => snap(JUMADA, 'ar', 'base', { widgetTheme: 'light' }) },
  { cap: 'ar رجب فاتح ×1.3', s: () => snap(RAJAB, 'ar', 'base', { widgetTheme: 'light', widgetFont: 1.3 }) },
  { cap: 'en Jumada ×1.3', s: () => snap(JUMADA, 'en', 'default', { widgetFont: 1.3 }) },
  { cap: 'de Dschumada ×1', s: () => snap(JUMADA, 'de', 'base', { widgetTheme: 'light' }) },
];
const SIZES: Record<string, { width: number; height: number }[]> = {
  [WIDGET_NAMES.times]: [{ width: 250, height: 110 }, { width: 250, height: 180 }, { width: 340, height: 170 }],
  [WIDGET_NAMES.shield]: [{ width: 110, height: 110 }, { width: 170, height: 170 }],
  [WIDGET_NAMES.board]: [{ width: 250, height: 180 }, { width: 340, height: 330 }],
  [WIDGET_NAMES.wird]: [{ width: 250, height: 110 }, { width: 340, height: 170 }],
  [PRAYER_WIDGET_NAMES.wide]: [{ width: 180, height: 110 }, { width: 250, height: 110 }, { width: 340, height: 170 }],
  [PRAYER_WIDGET_NAMES.list]: [{ width: 250, height: 110 }, { width: 250, height: 180 }, { width: 340, height: 300 }],
  [PRAYER_WIDGET_NAMES.arc]: [{ width: 250, height: 110 }, { width: 250, height: 180 }, { width: 320, height: 160 }, { width: 340, height: 300 }],
  [PRAYER_WIDGET_NAMES.times]: [{ width: 110, height: 110 }, { width: 110, height: 180 }, { width: 170, height: 300 }],
};
it('dumps the dates in every widget', () => {
  const rows = Object.entries(SIZES).flatMap(([name, sizes]) =>
    sizes.map((z) => ({
      label: `${name} ${z.width}×${z.height}`,
      widgets: COLS.map((c) => ({ cap: c.cap, w: z.width, h: z.height, tree: buildWidgetTree(renderWidgetFor(name, c.s(), z)) })),
    })),
  );
  writeFileSync(process.env.WIDGET_DUMP ?? '/tmp/widget-dates.json', JSON.stringify({ rows }));
});
