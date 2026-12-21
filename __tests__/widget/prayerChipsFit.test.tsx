/**
 * The prayer times in the chips of the prayer widgets fit their chips whole (21 Dec: «٧:٥٨ ص» in
 * Frankfurt overran its chip by 2 to 6 dp at every phone size). The times are measured by the bold
 * face's own glyphs (timeEms): Arabic-Indic digits differ in width, and «ص» alone is wide.
 */
import { DEFAULT_SETTINGS } from '../../src/domain/settings';
import { buildSnapshot, withWeather } from '../../src/domain/snapshot';
import { roundCoord } from '../../src/domain/weather';
import type { Lang, Settings } from '../../src/domain/types';
import { PrayerPanel, timeEms, textEms } from '../../src/widget/ShieldWidgets';
import { PrayerArc, PrayerLine, PrayerList, PrayerTimes, PrayerWide } from '../../src/widget/PrayerWidgets';
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { buildWidgetTree } = require('react-native-android-widget/lib/commonjs/api/build-widget-tree');

type Node = { type: string; props: Record<string, unknown>; children?: Node[] };
const flatten = (n: Node): Node[] => [n, ...(n.children ?? []).flatMap(flatten)];

const FRANKFURT = { latitude: 50.1109, longitude: 8.6821, label: 'فرانكفورت', placeId: 'frankfurt' };
const SIZES = [
  { w: 250, medium: 110, large: 180 },
  { w: 275, medium: 130, large: 250 },
  { w: 300, medium: 150, large: 300 },
  { w: 340, medium: 170, large: 330 },
  { w: 368, medium: 183, large: 300 },
  { w: 368, medium: 200, large: 420 },
  { w: 345, medium: 215, large: 440 },
];

describe('prayer times fit their chips', () => {
  it('measures a time by its glyphs, wider than the letter count where its digits are wide', () => {
    expect(timeEms('٧:٥٨ ص')).toBeGreaterThanOrEqual(3.53);
    expect(timeEms('١١:٥٢ ص')).toBeGreaterThanOrEqual(3.51);
    expect(timeEms('7:58 AM')).toBeGreaterThanOrEqual(3.87);
    expect(timeEms('٧:٥٨ ص')).toBeGreaterThan(textEms('٧:٥٨ ص', 0.5));
  });

  for (const lang of ['ar', 'en', 'de'] as Lang[])
    for (const font of [1, 1.3])
      it(`${lang}, widget text ${font}: in Riyadh and Frankfurt, at every size`, () => {
        let checked = 0;
        for (const location of [DEFAULT_SETTINGS.location, FRANKFURT])
          for (const z of SIZES) {
            const at = new Date(2026, 10, 28, 16, 17);
            const s: Settings = { ...DEFAULT_SETTINGS, onboarded: true, language: lang, widgetFont: font, location };
            const reading = { at: at.getTime() - 60_000, lat: roundCoord(location.latitude), lon: roundCoord(location.longitude), temp: -12, max: 2, min: -14, code: 2, day: true };
            const snap = withWeather(buildSnapshot(at, s, { buckets: {} }), reading, at.getTime());
            const L = Math.min(z.large, 300);
            const trees = [
              buildWidgetTree(<PrayerWide snapshot={snap} size={{ width: z.w, height: z.medium }} />),
              buildWidgetTree(<PrayerLine snapshot={snap} size={{ width: z.w, height: z.medium }} />),
              buildWidgetTree(<PrayerArc snapshot={snap} size={{ width: z.w, height: L }} />),
              buildWidgetTree(<PrayerList snapshot={snap} size={{ width: z.w, height: L }} />),
              buildWidgetTree(<PrayerTimes snapshot={snap} size={{ width: Math.floor(z.w / 2), height: L }} />),
            ] as Node[];
            for (const tree of trees)
              for (const row of flatten(tree)) {
                const kids = row.children ?? [];
                const width = row.props.width;
                // A row of chips side by side: equal shares of a known width, each with its name over its time.
                if (row.props.orientation !== 'HORIZONTAL' || typeof width !== 'number' || kids.length < 3 || !kids.every((k) => k.props.weight === 1)) continue;
                const gaps = kids.reduce((g, k) => g + (Number((k.props.margin as { left?: number })?.left ?? 0) + Number((k.props.margin as { right?: number })?.right ?? 0)), 0);
                const col = (width - gaps) / kids.length;
                for (const k of kids) {
                  const time = (k.children ?? []).find((t) => t.type === 'TextWidget' && /[0-9٠-٩]:[0-9٠-٩]/.test(String(t.props.text)));
                  if (!time) continue;
                  const t = String(time.props.text);
                  const need = Number(time.props.fontSize) * timeEms(t);
                  checked += 1;
                  expect([lang, font, location.label, z.w, t, need <= col - 2]).toEqual([lang, font, location.label, z.w, t, true]);
                }
              }
          }
        // Every size has its chips: the wide widget's and the arc's rows of five, in both places.
        expect(checked).toBeGreaterThanOrEqual(2 * SIZES.length * 2 * 5);
      });

  it('the shield widgets\' row of times too: whole in its column down to 250 dp, with sunrise as well', () => {
    for (const language of ['ar', 'en', 'fr'] as Lang[])
      for (const showSunrise of [false, true])
        for (const width of [250, 300, 340, 368]) {
          const base = buildSnapshot(new Date(2026, 10, 28, 16, 17), { ...DEFAULT_SETTINGS, onboarded: true, language, location: FRANKFURT }, { buckets: {} });
          const snap = { ...base, sunrise: { ...base.sunrise, showInWidget: showSunrise } };
          const col = (width - 32) / (showSunrise ? 6 : 5);
          const times = flatten(buildWidgetTree(<PrayerPanel snapshot={snap} width={width} />) as Node).filter((n) => /[0-9٠-٩]:[0-9٠-٩]/.test(String(n.props.text ?? '')));
          expect(times.length).toBe(showSunrise ? 6 : 5);
          for (const t of times) expect([language, showSunrise, width, t.props.text, Number(t.props.fontSize) * timeEms(String(t.props.text)) + 4 <= col]).toEqual([language, showSunrise, width, t.props.text, true]);
        }
  });
});
