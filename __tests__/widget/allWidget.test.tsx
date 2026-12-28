/** «الكل في واحد» (Mohamed, 28 Dec, ب): three cards in one widget, turned by the launcher itself. */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { AZKAR } from '../../src/data/azkar';
import { DEFAULT_SETTINGS } from '../../src/domain/settings';
import { buildSnapshot, withWeather, type Snapshot } from '../../src/domain/snapshot';
import type { Settings } from '../../src/domain/types';
import { allRoom, AllWidget } from '../../src/widget/AllWidget';
import { WIDGET_NAMES } from '../../src/widget/ShieldWidgets';
import { renderWidgetFor } from '../../src/widget/widgetTaskHandler';
import app from '../../app.json';
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { buildWidgetTree } = require('react-native-android-widget/lib/commonjs/api/build-widget-tree');

interface Node { type: string; props: Record<string, unknown> & { clickAction?: string; clickActionData?: Record<string, unknown>; accessibilityLabel?: string; text?: string }; children?: Node[] }
const flat = (n: Node): Node[] => [n, ...(n.children ?? []).flatMap(flat)];
const snap = (over: Partial<Settings> = {}, done = 16) => buildSnapshot(new Date(2026, 11, 28, 18, 0), { ...DEFAULT_SETTINGS, onboarded: true, ...over }, { buckets: { 'm:2026-12-28': AZKAR.map((z) => z.repeat), 'e:2026-12-28': AZKAR.map((z, i) => (i < done ? z.repeat : 0)) } });
const cardsOf = (s: Snapshot, size = { width: 340, height: 170 }) => {
  const root = buildWidgetTree(renderWidgetFor(WIDGET_NAMES.all, s, size)) as Node;
  expect(root.props.clickAction).toBe('CARDS');
  return root.children!;
};
const words = (n: Node) => flat(n).map((x) => x.props.text).filter(Boolean);

it('holds the times, the wird and the azkar, each whole with its arrows and dots', () => {
  const s = snap();
  const cards = cardsOf(s);
  expect(cards).toHaveLength(3);
  expect(words(cards[0])).toEqual(expect.arrayContaining(['الفجر', 'العشاء']));
  expect(words(cards[1])).toContain(s.wird.title);
  expect(words(cards[2])).toEqual(expect.arrayContaining(['أذكار اليوم', 'الصباح', 'قُرئت', 'المساء', s.count]));
  cards.forEach((card) => {
    const turns = flat(card).filter((n) => n.props.clickAction === 'TURN_CARD');
    expect(turns.map((n) => [n.props.accessibilityLabel, n.props.clickActionData])).toEqual([['البطاقة السابقة', { by: -1, count: 3 }], ['البطاقة التالية', { by: 1, count: 3 }]]);
  });
  // Each still asks to be redrawn when its picture changes, and the countdown ticks.
  for (const card of cards.filter((_, i) => i !== 1)) expect(flat(card).some((n) => n.props.clickActionData?.refreshAt === s.refreshAtMs + 1500)).toBe(true);
  expect(flat(cards[0]).some((n) => n.props.clickActionData?.countdownTo === s.next.atMs)).toBe(true);
});

it('opens each session from its own half', () => {
  const uris = flat(cardsOf(snap())[2]).map((n) => n.props.clickActionData?.uri).filter(Boolean);
  expect(uris).toEqual(expect.arrayContaining(['muslimshield://azkar/m', 'muslimshield://azkar/e']));
});

it('leaves the azkar card out when the azkar are off in the widgets', () => {
  const s = snap();
  const cards = cardsOf({ ...s, show: { ...s.show, azkar: false } });
  expect(cards).toHaveLength(2);
  expect(flat(cards[1]).find((n) => n.props.clickAction === 'TURN_CARD')!.props.clickActionData).toEqual({ by: -1, count: 2 });
});

it('draws the weather behind every card, once', () => {
  const s = withWeather(snap(), { at: new Date(2026, 11, 28, 17, 59).getTime(), lat: 24.71, lon: 46.68, temp: 20, max: 22, min: 9, code: 2, day: false }, new Date(2026, 11, 28, 18).getTime());
  for (const card of cardsOf({ ...s, wxMark: 'partly' } as Snapshot)) expect(card.type).toBe('FrameLayoutWidget');
});

it('gives the card the room beside the arrows, down to the smallest widget', () => {
  for (const width of [250, 293, 340, 396, 733]) {
    const { rail, inner } = allRoom({ width, height: 110 });
    expect(rail).toBeGreaterThanOrEqual(32);
    expect(inner.width).toBeGreaterThanOrEqual(180);
    expect(inner.width + rail).toBeLessThan(width);
  }
  expect(<AllWidget snapshot={snap()} />).toBeTruthy();
});

it('is a widget of its own beside the others, and the launcher turns its cards without the app', () => {
  const plugin = (app.expo.plugins as unknown[]).find((p) => Array.isArray(p) && p[0] === 'react-native-android-widget') as [string, { widgets: { name: string }[] }];
  expect(plugin[1].widgets).toHaveLength(10);
  const patch = readFileSync(join(__dirname, '../../patches/react-native-android-widget+0.26.0.patch'), 'utf8');
  expect(patch).toContain('partiallyUpdateAppWidget(widgetId, views)');
  expect(patch).toContain('case RNWidgetCards.TURN:');
  // Each card's picture has a name the image provider serves.
  expect(patch).toContain('(?:light|dark)(?:card[0-9])?_');
});
