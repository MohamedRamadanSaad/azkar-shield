/**
 * Dumps the four prayer widgets at the cell sizes real launchers give them (Mohamed, 20 Dec 22:57:
 * «لو موبايل شاشته صغيرة؟»), on a small, a usual and a large phone, at the widget's text size 1 and
 * 1.4, for scripts/screens/prayer-fit.py. Run through jest:
 *   WIDGET_DUMP=/tmp/pfit/after.json npx jest __tests__/tools/prayerFit.dump.tsx --testMatch '**\/*.dump.tsx'
 */
import { writeFileSync } from 'node:fs';
import { AZKAR } from '../../src/data/azkar';
import { DEFAULT_SETTINGS } from '../../src/domain/settings';
import { buildSnapshot, withWeather } from '../../src/domain/snapshot';
import { roundCoord } from '../../src/domain/weather';
import type { Lang } from '../../src/domain/types';
import { PrayerArc, PrayerList, PrayerTimes, PrayerWide } from '../../src/widget/PrayerWidgets';
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { buildWidgetTree } = require('react-native-android-widget/lib/commonjs/api/build-widget-tree');

// Screen width in dp -> one cell's width and height on a 4-column launcher (a 5×n widget spans a 5-column one).
const PHONES = [
  { phone: 320, cellW: 74, cellH: 88 },
  { phone: 360, cellW: 84, cellH: 100 },
  { phone: 412, cellW: 97, cellH: 116 },
];
const GRID: Record<string, [string, number, number][]> = {
  ptimes: [['2×2', 2, 2], ['2×3', 2, 3], ['3×3', 3, 3]],
  pwide: [['3×2', 3, 2], ['4×2', 4, 2], ['4×3', 4, 3]],
  plist: [['4×2', 4, 2], ['4×3', 4, 3], ['5×3', 5, 3]],
  parc: [['4×2', 4, 2], ['4×3', 4, 3], ['5×3', 5, 3]],
};
// The smallest box each one may be resized to (app.json minWidth × minHeight).
const MIN: Record<string, { width: number; height: number }> = { ptimes: { width: 110, height: 110 }, pwide: { width: 180, height: 110 }, plist: { width: 250, height: 110 }, parc: { width: 250, height: 110 } };
const WIDGET = { ptimes: PrayerTimes, pwide: PrayerWide, plist: PrayerList, parc: PrayerArc } as const;

function sizeOf(p: (typeof PHONES)[number], cols: number, rows: number) {
  // A 5-column launcher's cells are narrower: five of them fill what four do.
  const cw = cols === 5 ? (p.cellW * 4) / 5 : p.cellW;
  return { width: Math.round(cols * cw - 8), height: Math.round(rows * p.cellH - 8) };
}

it('dumps the prayer widgets at launcher sizes', () => {
  const out = [];
  const full = AZKAR.map((z) => z.repeat);
  const langs = (process.env.WIDGET_LANGS || 'ar en').split(' ') as Lang[];
  for (const lang of langs)
    for (const font of lang === 'ar' ? [1, 1.4] : [1]) {
      const s = { ...DEFAULT_SETTINGS, onboarded: true, showWeather: true, language: lang, widgetFont: font };
      const when = new Date(2026, 10, 28, 16, 17);
      const reading = { at: when.getTime() - 60_000, lat: roundCoord(s.location.latitude), lon: roundCoord(s.location.longitude), temp: 24, max: 28, min: 15, code: 2, day: true };
      const snap = withWeather(buildSnapshot(when, s, { buckets: { 'm:2026-11-28': full } }), reading, when.getTime());
      for (const [key, size] of Object.entries(MIN)) {
        const W = WIDGET[key as keyof typeof WIDGET];
        out.push({ key, label: 'min', phone: 0, lang, font, w: size.width, h: size.height, tree: buildWidgetTree(<W snapshot={snap} size={size} />) });
      }
      for (const p of PHONES)
        for (const [key, cells] of Object.entries(GRID))
          for (const [label, cols, rows] of cells) {
            const size = sizeOf(p, cols, rows);
            const W = WIDGET[key as keyof typeof WIDGET];
            out.push({ key, label, phone: p.phone, lang, font, w: size.width, h: size.height, tree: buildWidgetTree(<W snapshot={snap} size={size} />) });
          }
    }
  writeFileSync(process.env.WIDGET_DUMP ?? '/tmp/prayer-fit.json', JSON.stringify(out));
});
