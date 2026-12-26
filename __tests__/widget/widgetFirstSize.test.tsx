/**
 * The wide widgets at the size they land at, every column of the home screen (Mohamed, 25 Dec), from a
 * 320 dp phone to a tablet, and on a cell one row high: each one's content, measured as Android lays it
 * out (a LinearLayout's children one after the other, a line 1.64 em tall), stays inside its card, and
 * uses the height it is given.
 */
import { AZKAR } from '../../src/data/azkar';
import { DEFAULT_SETTINGS } from '../../src/domain/settings';
import { buildSnapshot, withWeather, type Snapshot } from '../../src/domain/snapshot';
import { roundCoord } from '../../src/domain/weather';
import { newPlan } from '../../src/domain/wird';
import type { Settings } from '../../src/domain/types';
import { PRAYER_WIDGET_NAMES } from '../../src/widget/PrayerWidgets';
import { boardGrid, boardScale, LINE_EM, WIDGET_NAMES } from '../../src/widget/ShieldWidgets';
import { renderWidgetFor } from '../../src/widget/widgetTaskHandler';
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { buildWidgetTree } = require('react-native-android-widget/lib/commonjs/api/build-widget-tree');

type Node = { type: string; props: Record<string, unknown>; children?: Node[] };
type Box = { top?: number; bottom?: number };
const flatten = (n: Node): Node[] => [n, ...(n.children ?? []).flatMap(flatten)];

/** The height a node asks for, as Android measures it (WRAP_CONTENT unless a number is given), its margins included. */
function tall(n: Node): number {
  const p = n.props;
  const m = (p.margin ?? {}) as Box;
  const out = (m.top ?? 0) + (m.bottom ?? 0);
  if (typeof p.height === 'number') return p.height + out;
  if (n.type === 'TextWidget') return ((p.fontSize as number) ?? 14) * LINE_EM + out;
  return inside(n) + out;
}
function inside(n: Node): number {
  const pad = (n.props.padding ?? {}) as Box;
  const kids = (n.children ?? []).map(tall);
  const h = n.props.orientation === 'VERTICAL' ? kids.reduce((a, b) => a + b, 0) : Math.max(0, ...kids);
  return h + (pad.top ?? 0) + (pad.bottom ?? 0);
}

// Width × the height of two rows × of three (scripts/screens, WIDGET_SET=first): One UI's cells and Pixel's.
const FIRST = [
  [253, 140, 218],
  [276, 178, 275],
  [277, 200, 308],
  [293, 150, 233],
  [316, 195, 300],
  [326, 205, 315],
  [345, 215, 331],
  [345, 260, 398],
  [349, 220, 337],
  [368, 250, 383],
  [396, 256, 392],
  [533, 230, 353],
  [733, 260, 398],
] as const;
const TWO = [WIDGET_NAMES.times, WIDGET_NAMES.wird, PRAYER_WIDGET_NAMES.wide, PRAYER_WIDGET_NAMES.line];
const THREE = [WIDGET_NAMES.board, PRAYER_WIDGET_NAMES.arc];

const NOW = new Date(2026, 10, 28, 13, 0);
function snap(extra: Partial<Settings> = {}): Snapshot {
  const plan = newPlan({ startDate: '2026-11-27', startAyah: 0, mode: { kind: 'days', days: 30 }, now: 1 });
  const s: Settings = { ...DEFAULT_SETTINGS, onboarded: true, language: 'ar', azkarAlertInWidget: true, wird: { ...DEFAULT_SETTINGS.wird, plan }, ...extra };
  const reading = { at: NOW.getTime() - 60_000, lat: roundCoord(s.location.latitude), lon: roundCoord(s.location.longitude), temp: 24, max: 28, min: 15, code: 2, day: true };
  return withWeather(buildSnapshot(NOW, s, { buckets: { 'm:2026-11-28': AZKAR.map(() => 0) } }), reading, NOW.getTime());
}
/** The widget's card; with the weather faintly behind it (widget/weatherMark) it is the layer over that picture. */
function tree(name: string, s: Snapshot, width: number, height: number): Node {
  const t = buildWidgetTree(renderWidgetFor(name, s, { width, height })) as Node;
  return t.type === 'FrameLayoutWidget' ? t.children!.find((c) => c.type === 'LinearLayoutWidget')! : t;
}

describe('the wide widgets at the full width of the screen', () => {
  it.each(['ar', 'en', 'fr', 'de', 'pt', 'ur'] as const)('keep all they draw inside the card, at the usual and the large text (%s)', (language) => {
    const over: string[] = [];
    for (const widgetFont of [1, 1.3]) {
      const s = snap({ language, widgetFont });
      for (const [w, two, three] of FIRST)
        for (const [names, h] of [[TWO, two], [THREE, three]] as const)
          for (const name of names) {
            const asks = inside(tree(name, s, w, h));
            if (asks > h + 1) over.push(`${name} ${w}×${h} at ${widgetFont}: ${Math.round(asks)}`);
          }
    }
    expect(over).toEqual([]);
  });

  it('keep it inside one row too, where the place and the temperature of the dashboard give way before the dates', () => {
    for (const [w, h] of [[250, 110], [253, 110], [293, 110], [345, 122], [396, 120]] as const) {
      for (const name of TWO) expect([name, w, inside(tree(name, snap(), w, h)) <= h + 1]).toEqual([name, w, true]);
      const said = flatten(tree(WIDGET_NAMES.times, snap(), w, h)).flatMap((n) => (n.type === 'TextWidget' ? [String(n.props.text)] : []));
      for (const x of ['١٨ جمادى الآخرة', 'السبت، ٢٨ نوفمبر', 'العشاء']) expect(said).toContain(x);
    }
  });

  it('the wird grows into a tall cell instead of standing small in the middle', () => {
    const portion = (w: number, h: number) => flatten(tree(WIDGET_NAMES.wird, snap(), w, h)).filter((n) => n.type === 'TextWidget' && /–/.test(String(n.props.text)))[0].props.fontSize as number;
    expect(portion(345, 215)).toBeGreaterThanOrEqual(portion(345, 150) + 3);
    for (const [w, two] of FIRST.filter(([x]) => x >= 316)) expect([w, inside(tree(WIDGET_NAMES.wird, snap(), w, two)) >= two * 0.75]).toEqual([w, true]);
  });

  it('the board keeps its medallions on every phone from 276 dp, never over the times, and grows on a tablet', () => {
    for (const [w, , three] of FIRST.filter(([x]) => x !== 253 && x !== 293)) expect([w, boardGrid({ width: w, height: three }, 1, 1, true, 27).cell >= 16]).toEqual([w, true]);
    expect(boardScale({ width: 345, height: 331 })).toBeCloseTo(345 / 368);
    expect(boardScale({ width: 733, height: 398 })).toBeGreaterThan(1.2);
  });

  it('the dates on «خط اليوم» are written at 11 dp or more on a phone from 345 dp', () => {
    for (const [w, two] of FIRST.filter(([x]) => x >= 345)) {
      const date = flatten(tree(PRAYER_WIDGET_NAMES.line, snap(), w, two)).find((n) => n.type === 'TextWidget' && String(n.props.text).includes('جمادى'))!;
      expect([w, (date.props.fontSize as number) >= 11]).toEqual([w, true]);
    }
  });

  it('each prayer on «خط اليوم» stands under its own dot: five columns of one width', () => {
    const t = tree(PRAYER_WIDGET_NAMES.line, snap(), 345, 215);
    const row = flatten(t).find((n) => n.props.orientation === 'HORIZONTAL' && (n.children ?? []).length === 5 && n.children!.every((c) => flatten(c).filter((x) => x.type === 'TextWidget').length === 2))!;
    const widths = row.children!.map((c) => c.props.width as number);
    for (const w of widths) expect(w).toBeCloseTo((row.props.width as number) / 5, 1);
  });

  it('says «حدِّد موقعك» whole on the small «المواقيت والقوس» too', () => {
    const t = tree(PRAYER_WIDGET_NAMES.times, snap({ onboarded: false }), 125, 110);
    const others = (t.children ?? []).filter((c) => !flatten(c).some((n) => n.props.text === 'حدِّد موقعك'));
    expect(inside({ ...t, children: others })).toBeLessThanOrEqual(110 - 25);
  });
});
