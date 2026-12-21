/**
 * Dumps the prayer widgets after each adhan with the rawatib line (Mohamed, 21 Dec), for
 * scripts/screens/widget-sheet.py:
 *   WIDGET_DUMP=/tmp/wraw.json npx jest __tests__/tools/rawatib.dump.tsx --testMatch '**\/*.dump.tsx'
 */
import { writeFileSync } from 'node:fs';
import { DEFAULT_SETTINGS } from '../../src/domain/settings';
import { EMPTY_PROGRESS } from '../../src/domain/progress';
import { buildSnapshot, type Snapshot } from '../../src/domain/snapshot';
import type { Lang, Settings, WidgetStyle } from '../../src/domain/types';
import { PRAYER_WIDGET_NAMES } from '../../src/widget/PrayerWidgets';
import { WIDGET_NAMES } from '../../src/widget/ShieldWidgets';
import { renderWidgetFor } from '../../src/widget/widgetTaskHandler';
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { buildWidgetTree } = require('react-native-android-widget/lib/commonjs/api/build-widget-tree');

// Riyadh, Monday 21 Dec 2026 (Friday the 25th for Jumu'ah): after Fajr, Dhuhr, Maghrib and Isha.
const AT = { fajr: new Date(2026, 11, 21, 5, 20), dhuhr: new Date(2026, 11, 21, 12, 30), jumuah: new Date(2026, 11, 25, 12, 30), maghrib: new Date(2026, 11, 21, 17, 30), isha: new Date(2026, 11, 21, 19, 30) };
function snap(at: Date, lang: Lang, style: WidgetStyle, extra: Partial<Settings> = {}): Snapshot {
  return buildSnapshot(at, { ...DEFAULT_SETTINGS, onboarded: true, language: lang, widgetStyle: style, ...extra }, EMPTY_PROGRESS);
}
const COLS: { cap: string; s: () => Snapshot }[] = [
  { cap: 'ar ظهر ×1', s: () => snap(AT.dhuhr, 'ar', 'default') },
  { cap: 'ar ظهر ×1.3', s: () => snap(AT.dhuhr, 'ar', 'default', { widgetFont: 1.3 }) },
  { cap: 'ar جمعة فاتح', s: () => snap(AT.jumuah, 'ar', 'base', { widgetTheme: 'light' }) },
  { cap: 'ar فجر فاتح ×1.3', s: () => snap(AT.fajr, 'ar', 'base', { widgetTheme: 'light', widgetFont: 1.3 }) },
  { cap: 'ar مغرب داكن', s: () => snap(AT.maghrib, 'ar', 'base') },
  { cap: 'en Dhuhr ×1.3', s: () => snap(AT.dhuhr, 'en', 'navy', { widgetFont: 1.3 }) },
  { cap: 'fr Isha', s: () => snap(AT.isha, 'fr', 'dawn') },
  { cap: 'de Dhuhr fatih ×1.3', s: () => snap(AT.dhuhr, 'de', 'base', { widgetTheme: 'light', widgetFont: 1.3 }) },
  { cap: 'pt Maghrib', s: () => snap(AT.maghrib, 'pt', 'emerald') },
];
const SIZES: Record<string, { width: number; height: number }[]> = {
  [PRAYER_WIDGET_NAMES.wide]: [{ width: 180, height: 110 }, { width: 250, height: 110 }, { width: 340, height: 170 }],
  [PRAYER_WIDGET_NAMES.list]: [{ width: 250, height: 110 }, { width: 250, height: 180 }, { width: 340, height: 300 }],
  [PRAYER_WIDGET_NAMES.arc]: [{ width: 250, height: 110 }, { width: 250, height: 180 }, { width: 340, height: 300 }],
  [PRAYER_WIDGET_NAMES.times]: [{ width: 110, height: 180 }, { width: 170, height: 300 }],
  [WIDGET_NAMES.times]: [{ width: 250, height: 110 }, { width: 340, height: 170 }],
};
it('dumps the rawatib line', () => {
  const rows = Object.entries(SIZES).flatMap(([name, sizes]) =>
    sizes.map((z) => ({ label: `${name} ${z.width}×${z.height}`, widgets: COLS.map((c) => ({ cap: c.cap, w: z.width, h: z.height, tree: buildWidgetTree(renderWidgetFor(name, c.s(), z)) })) })),
  );
  writeFileSync(process.env.WIDGET_DUMP ?? '/tmp/wraw.json', JSON.stringify({ rows }));
});
