/**
 * The percentage inside every shield (Mohamed, 21 Dec 07:31: «واي درع فيه النسبة المئوية»): in every
 * widget, at every size, in every language and at both widget text sizes, each shield drawn carries
 * its percentage, at 9 dp or more.
 */
import { DEFAULT_SETTINGS } from '../../src/domain/settings';
import { EMPTY_PROGRESS } from '../../src/domain/progress';
import { buildSnapshot, withWeather } from '../../src/domain/snapshot';
import { roundCoord } from '../../src/domain/weather';
import type { Lang, Settings } from '../../src/domain/types';
import { shieldSvg } from '../../src/art/shield';
import { PRAYER_WIDGET_NAMES } from '../../src/widget/PrayerWidgets';
import { WIDGET_NAMES } from '../../src/widget/ShieldWidgets';
import { renderWidgetFor } from '../../src/widget/widgetTaskHandler';
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { buildWidgetTree } = require('react-native-android-widget/lib/commonjs/api/build-widget-tree');

type Node = { type: string; props: Record<string, unknown>; children?: Node[] };
const flatten = (n: Node): Node[] => [n, ...(n.children ?? []).flatMap(flatten)];
const NAMES = [...Object.values(WIDGET_NAMES), ...(Object.values(PRAYER_WIDGET_NAMES) as string[])];
const MIN: Record<string, { width: number; height: number }> = {
  AzkarTimes: { width: 250, height: 110 },
  AzkarShield: { width: 110, height: 110 },
  AzkarBoard: { width: 250, height: 180 },
  AzkarWird: { width: 250, height: 110 },
  AzkarAll: { width: 250, height: 110 },
  AzkarHadith: { width: 250, height: 110 },
  AzkarAlerts: { width: 250, height: 110 },
  PrayerWide: { width: 180, height: 110 },
  PrayerLine: { width: 180, height: 110 },
  PrayerList: { width: 250, height: 110 },
  PrayerArc: { width: 250, height: 110 },
  PrayerTimes: { width: 110, height: 110 },
};
const SIZES = [{ width: 110, height: 110 }, { width: 180, height: 110 }, { width: 250, height: 110 }, { width: 250, height: 180 }, { width: 340, height: 170 }, { width: 340, height: 330 }];
const DAYS = [new Date(2026, 10, 25, 9, 0), new Date(2026, 11, 21, 7, 23)];

/** Each shield's percentage and its size on screen (dp). */
function shields(tree: Node) {
  return flatten(tree)
    .filter((n) => n.type === 'SvgWidget')
    .map((n) => String(n.props.svgString ?? n.props.svg ?? ''))
    .filter((svg) => svg.includes('<clipPath id="sc">'))
    .map((svg) => {
      const width = Number(/<svg[^>]* width="([\d.]+)"/.exec(svg)![1]);
      const t = /<text[^>]*font-size="([\d.]+)"[^>]*fill="#FFFFFF">([^<]*)<\/text>/.exec(svg);
      return { text: t?.[2] ?? '', dp: t ? (Number(t[1]) * width) / 120 : 0 };
    });
}

describe('the percentage inside every shield', () => {
  for (const lang of ['ar', 'en', 'de'] as Lang[])
    it(`${lang}: every shield in every widget and size shows its percentage at 9 dp or more`, () => {
      const bad: string[] = [];
      let seen = 0;
      for (const day of DAYS)
        for (const font of [1, 1.3]) {
          const st = { ...DEFAULT_SETTINGS, onboarded: true, language: lang, widgetFont: font } as Settings;
          const s = withWeather(buildSnapshot(day, st, EMPTY_PROGRESS), { at: day.getTime() - 60_000, lat: roundCoord(st.location.latitude), lon: roundCoord(st.location.longitude), temp: 9, max: 18, min: 5, code: 2, day: true }, day.getTime());
          for (const name of NAMES)
            for (const z of [MIN[name], ...SIZES.filter((x) => x.width >= MIN[name].width && x.height >= MIN[name].height)])
              for (const sh of shields(buildWidgetTree(renderWidgetFor(name, s, z)))) {
                seen += 1;
                if (!/[%٪]/.test(sh.text)) bad.push(`${name} ${z.width}×${z.height} ×${font}: no percentage`);
                else if (sh.dp < 9) bad.push(`${name} ${z.width}×${z.height} ×${font}: «${sh.text}» at ${sh.dp.toFixed(1)} dp`);
              }
        }
      expect(bad).toEqual([]);
      expect(seen).toBeGreaterThan(50);
    });

  it('grows the figure inside a small shield, never past 40 of its 120 units', () => {
    const size = (svg: string) => Number(/font-size="([\d.]+)"/.exec(svg)![1]);
    expect(size(shieldSvg(50, 120))).toBe(32);
    expect(size(shieldSvg(50, 27))).toBe(40);
    expect((size(shieldSvg(50, 27)) * 27) / 120).toBeGreaterThanOrEqual(9);
    expect(shieldSvg(50, 60, 'dark', '')).not.toContain('<text');
  });
});
