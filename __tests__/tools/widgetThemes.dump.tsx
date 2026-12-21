/**
 * Dumps every widget in every look (Settings → الودجتات), the weather drawings over the sun and the
 * moon, and the widgets on a small and a large launcher with larger text, for
 * scripts/screens/widget-themes.py. Run through jest:
 *   WIDGET_DUMP=/tmp/wthemes.json npx jest __tests__/tools/widgetThemes.dump.tsx --testMatch '**\/*.dump.tsx'
 */
import { writeFileSync } from 'node:fs';
import { AZKAR } from '../../src/data/azkar';
import { DEFAULT_SETTINGS } from '../../src/domain/settings';
import { buildSnapshot, withWeather } from '../../src/domain/snapshot';
import { roundCoord } from '../../src/domain/weather';
import { WIDGET_STYLES, type Settings, type WidgetStyle } from '../../src/domain/types';
import { WX_KINDS } from '../../src/art/weatherOver';
import { PRAYER_WIDGET_NAMES } from '../../src/widget/PrayerWidgets';
import { WIDGET_NAMES } from '../../src/widget/ShieldWidgets';
import { renderWidgetFor } from '../../src/widget/widgetTaskHandler';
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { buildWidgetTree } = require('react-native-android-widget/lib/commonjs/api/build-widget-tree');

const NAMES = [WIDGET_NAMES.times, WIDGET_NAMES.shield, WIDGET_NAMES.board, WIDGET_NAMES.wird, PRAYER_WIDGET_NAMES.wide, PRAYER_WIDGET_NAMES.list, PRAYER_WIDGET_NAMES.arc, PRAYER_WIDGET_NAMES.times];
type Cell = { w: number; medium: number; large: number };
const PHONE: Cell = { w: 340, medium: 170, large: 330 };
function sizeOf(name: string, z: Cell) {
  if (name === WIDGET_NAMES.shield) return { width: Math.floor(z.w / 2), height: Math.floor(z.w / 2) };
  if (name === PRAYER_WIDGET_NAMES.times) return { width: Math.floor(z.w / 2), height: Math.min(z.large, 320) };
  if (name === WIDGET_NAMES.board) return { width: z.w, height: z.large };
  if (name === PRAYER_WIDGET_NAMES.list || name === PRAYER_WIDGET_NAMES.arc) return { width: z.w, height: Math.min(z.large, 300) };
  return { width: z.w, height: z.medium };
}

function snap(style: WidgetStyle, at: Date, extra: Partial<Settings> = {}) {
  const s: Settings = { ...DEFAULT_SETTINGS, onboarded: true, language: 'ar', widgetStyle: style, azkarAlertInWidget: true, ...extra };
  const reading = { at: at.getTime() - 60_000, lat: roundCoord(s.location.latitude), lon: roundCoord(s.location.longitude), temp: 24, max: 28, min: 15, code: 2, day: at.getHours() > 6 && at.getHours() < 17 };
  return withWeather(buildSnapshot(at, s, { buckets: { 'm:2026-11-28': AZKAR.map((z) => z.repeat) } }), reading, at.getTime());
}

it('dumps the widget looks', () => {
  const day = new Date(2026, 10, 28, 16, 17);
  const rows: { label: string; style: string; widgets: { name: string; w: number; h: number; tree: unknown }[] }[] = [];
  const add = (label: string, style: WidgetStyle, at: Date, extra: Partial<Settings> = {}, z: Cell = PHONE) => {
    const s = snap(style, at, extra);
    rows.push({ label, style, widgets: NAMES.map((name) => ({ name, ...((sz) => ({ w: sz.width, h: sz.height, tree: buildWidgetTree(renderWidgetFor(name, s, sz)) }))(sizeOf(name, z)) })) });
  };
  for (const style of WIDGET_STYLES.filter((x) => x !== 'auto')) add(style, style, day);
  add('base-light', 'base', day, { widgetTheme: 'light' });
  add('auto-dawn', 'auto', new Date(2026, 10, 28, 5, 30));
  add('auto-day', 'auto', new Date(2026, 10, 28, 11, 0));
  add('auto-night', 'auto', new Date(2026, 10, 28, 22, 47));
  add('opacity-60', 'sky', day, { widgetOpacity: 0.6 });
  add('small-font13', 'default', day, { widgetFont: 1.3 }, { w: 250, medium: 110, large: 180 });
  add('large-font13', 'default', day, { widgetFont: 1.3 }, { w: 345, medium: 215, large: 440 });
  add('off', 'sky', day, { widgetShow: { temp: false, seconds: false, azkar: false, date: false, next: true, mark: false } });
  // The weather over the sun (by day) and the moon (at night), close up on the widgets themselves:
  // the next-prayer widget and the dashboard, in their default looks (21 Dec 00:20).
  const KIND_OF = { clear: 'sun', cloud: 'partly', rain: 'rain', storm: 'storm', fog: 'fog', dust: 'dust', snow: 'snow' } as const;
  const at = (night: boolean, progress: number, kind: keyof typeof KIND_OF, extra: Partial<Settings> = {}) => {
    const s = snap('default', day, extra);
    return {
      ...s,
      weather: { ...s.weather!, kind: KIND_OF[kind] },
      sky: { ...s.sky, sun: night ? null : { progress }, moon: night ? { progress, fraction: 0.7, waxing: true } : null },
    } as typeof s;
  };
  const one = (name: string, s: ReturnType<typeof snap>, w: number, h: number) => ({ name, w, h, tree: buildWidgetTree(renderWidgetFor(name, s, { width: w, height: h })) });
  const wx = WX_KINDS.map((kind) => ({
    kind,
    widgets: [
      one(PRAYER_WIDGET_NAMES.wide, at(false, 0.35, kind), 340, 170),
      one(PRAYER_WIDGET_NAMES.wide, at(true, 0.6, kind), 340, 170),
      one(WIDGET_NAMES.times, at(false, 0.4, kind), 340, 170),
      one(WIDGET_NAMES.times, at(true, 0.6, kind), 340, 170),
    ],
  }));
  // The smallest sizes, the sun or the moon at several places on the arc, with the words' boxes
  // and the drawing's box outlined (scripts/screens/widget-weather-fit.py).
  const SMALL = [
    { name: PRAYER_WIDGET_NAMES.wide, w: 180, h: 110 },
    { name: WIDGET_NAMES.times, w: 250, h: 110 },
    { name: PRAYER_WIDGET_NAMES.arc, w: 250, h: 110 },
    { name: PRAYER_WIDGET_NAMES.list, w: 250, h: 110 },
    { name: PRAYER_WIDGET_NAMES.times, w: 180, h: 160 },
    { name: PRAYER_WIDGET_NAMES.wide, w: 320, h: 150 },
  ];
  const fit = (['rain', 'storm', 'snow', 'fog'] as const).flatMap((kind) =>
    [false, true].map((night) => ({
      label: `${kind} ${night ? 'night' : 'day'}`,
      widgets: [0.08, 0.25, 0.5, 0.75, 0.92].flatMap((p) => SMALL.map((z) => one(z.name, at(night, p, kind, { widgetFont: 1.3 }), z.w, z.h))),
    })),
  );
  // At a phone's real size: the four prayer widgets and the dashboard, the sun before noon, at noon
  // and after it, in rain and in cloud (scripts/screens/widget-weather-zoom.py).
  const zoom = [PRAYER_WIDGET_NAMES.wide, PRAYER_WIDGET_NAMES.list, PRAYER_WIDGET_NAMES.arc, PRAYER_WIDGET_NAMES.times, WIDGET_NAMES.times].flatMap((name) =>
    (['rain', 'cloud'] as const).map((kind) => ({
      label: `${name} ${kind}`,
      widgets: [0.25, 0.5, 0.75].map((p) => ((z) => one(name, at(false, p, kind), z.width, z.height))(sizeOf(name, PHONE))),
    })),
  );
  // The sun drawn whole at every place on its arc (21 Dec 07:23): the dashboard, the board and the
  // four prayer widgets at a phone's size and at their smallest, from sunrise to sunset and at night
  // (scripts/screens/widget-sun-check.py).
  const SUN_AT = [0, 0.05, 0.15, 0.5, 0.85, 0.95, 1];
  const sunSizes = (name: string) => [
    sizeOf(name, PHONE),
    ...SMALL.filter((z) => z.name === name && z.w < 300).map((z) => ({ width: z.w, height: z.h })),
    ...(name === WIDGET_NAMES.board ? [{ width: 250, height: 180 }] : []),
  ];
  const sun = [WIDGET_NAMES.times, WIDGET_NAMES.board, PRAYER_WIDGET_NAMES.wide, PRAYER_WIDGET_NAMES.list, PRAYER_WIDGET_NAMES.arc, PRAYER_WIDGET_NAMES.times].flatMap((name) =>
    sunSizes(name).map((z) => ({
      label: `${name} ${z.width}×${z.height}`,
      widgets: [...SUN_AT.map((p) => one(name, at(false, p, 'clear'), z.width, z.height)), one(name, at(true, 0.4, 'clear'), z.width, z.height)],
    })),
  );
  writeFileSync(process.env.WIDGET_DUMP ?? '/tmp/widget-themes.json', JSON.stringify({ rows, wx, fit, zoom, sun }));
});
