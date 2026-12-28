/**
 * Settings › «أدوات الشاشة الرئيسية» › «شفافية الخلفية» (Mohamed, 21 Dec 07:33: «sometimes the percent
 * rises and the transparency rises though it falls, and sometimes it doesn't respond»): the control
 * shows the transparency and steps it; every widget's background follows it, in the right direction.
 */
import { EMPTY_PROGRESS } from '../../src/domain/progress';
import { cleanWidgetOpacity, mergeSettings, stepWidgetTransparency, WIDGET_OPACITY, widgetTransparency } from '../../src/domain/settings';
import { buildSnapshot } from '../../src/domain/snapshot';
import { widgetLook } from '../../src/domain/widgetLook';
import { WIDGET_STYLES, type WidgetStyle } from '../../src/domain/types';
import { WIDGET_NAMES } from '../../src/widget/ShieldWidgets';
import { PRAYER_WIDGET_NAMES } from '../../src/widget/PrayerWidgets';
import { renderWidgetFor } from '../../src/widget/widgetTaskHandler';
import { ALL_SHOWN } from '../helpers';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const { buildWidgetTree } = require('react-native-android-widget/lib/commonjs/api/build-widget-tree');

/** The alpha (0–255) of the root card's background, as Android gets it (#AARRGGBB). */
function rootAlphas(name: string, opacity: number, style: WidgetStyle): number[] {
  const settings = { ...ALL_SHOWN, widgetStyle: style, widgetOpacity: opacity };
  const snap = buildSnapshot(new Date(2026, 11, 21, 9, 30), settings, EMPTY_PROGRESS);
  const tree = buildWidgetTree(renderWidgetFor(name, snap, { width: 360, height: 180 }));
  // «الكل في واحد» holds several cards, each with its own ground.
  const p = (tree.props.clickAction === 'CARDS' ? tree.children[0] : tree).props as { backgroundColor?: string; backgroundGradient?: { from: string; to: string } };
  const colours = p.backgroundGradient ? [p.backgroundGradient.from, p.backgroundGradient.to] : [p.backgroundColor as string];
  return colours.map((c) => parseInt(c.slice(1, 3), 16));
}

const STEPS = [1, 0.9, 0.8, 0.7, 0.6, 0.5, 0.4];

describe('widget background transparency', () => {
  it('shows the transparency: 0% solid up to 60%, one step at a time, both ways, never past the ends', () => {
    let o = 1;
    const seen: number[] = [widgetTransparency(o)];
    for (let i = 0; i < 9; i++) {
      o = stepWidgetTransparency(o, true);
      seen.push(widgetTransparency(o));
    }
    expect(seen).toEqual([0, 10, 20, 30, 40, 50, 60, 60, 60, 60]);
    expect(o).toBe(WIDGET_OPACITY.min);
    const back: number[] = [];
    for (let i = 0; i < 9; i++) {
      o = stepWidgetTransparency(o, false);
      back.push(widgetTransparency(o));
    }
    expect(back).toEqual([50, 40, 30, 20, 10, 0, 0, 0, 0]);
    expect(o).toBe(WIDGET_OPACITY.max);
    // Every stored step is an exact tenth (no 0.30000000000000004 that a «≤ min» check could miss).
    for (const s of STEPS) expect(stepWidgetTransparency(s, true) * 10).toBe(Math.round(stepWidgetTransparency(s, true) * 10));
  });

  it('keeps the value saved before (an opacity) as it was, clamped and on its steps', () => {
    expect(mergeSettings({ widgetOpacity: 0.7 }).widgetOpacity).toBe(0.7);
    expect(widgetTransparency(mergeSettings({ widgetOpacity: 0.7 }).widgetOpacity)).toBe(30);
    expect(mergeSettings({}).widgetOpacity).toBe(1);
    expect(cleanWidgetOpacity(0.123)).toBe(0.4);
    expect(cleanWidgetOpacity(0.86)).toBe(0.9);
    expect(cleanWidgetOpacity('x')).toBe(1);
  });

  it('makes every look clearer as the transparency rises, never the other way', () => {
    for (const style of WIDGET_STYLES) {
      for (const theme of ['dark', 'light'] as const) {
        const alphas = STEPS.map((o) => {
          const L = widgetLook(style, theme, o);
          return Number(/,\s*([\d.]+)\)$/.exec(L.from)![1]);
        });
        for (let i = 1; i < alphas.length; i++) expect(alphas[i]).toBeLessThan(alphas[i - 1]);
      }
    }
  });

  it('draws every widget with that background, in every look', () => {
    const names = [...Object.values(WIDGET_NAMES), ...Object.values(PRAYER_WIDGET_NAMES)];
    for (const name of names) {
      for (const style of WIDGET_STYLES) {
        const series = STEPS.map((o) => rootAlphas(name, o, style));
        for (let i = 1; i < series.length; i++) {
          series[i].forEach((a, k) => expect(a).toBeLessThan(series[i - 1][k]));
        }
      }
    }
  });
});
