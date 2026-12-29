/**
 * «الكل في واحد» (Mohamed, 28 and 29 Dec): the prayers, the day's hadith whole, the khatma and the alerts in
 * one widget, turned by the launcher itself; the hadith and the alerts also as widgets of their own.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { AZKAR } from '../../src/data/azkar';
import { DEFAULT_SETTINGS } from '../../src/domain/settings';
import { buildSnapshot, withWeather, type Snapshot } from '../../src/domain/snapshot';
import { CUE_MAX, DEFAULT_TALIB, cleanTalib, matnOf, widgetHadith, type TalibSaying, type TalibState } from '../../src/domain/talib';
import type { Lang, Settings } from '../../src/domain/types';
import { HADITHS } from '../../src/data/hadeethenc';
import { WIDGET_NAMES } from '../../src/widget/ShieldWidgets';
import { renderWidgetFor } from '../../src/widget/widgetTaskHandler';
import app from '../../app.json';
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { buildWidgetTree } = require('react-native-android-widget/lib/commonjs/api/build-widget-tree');

interface Node { type: string; props: Record<string, unknown> & { clickAction?: string; clickActionData?: Record<string, unknown>; accessibilityLabel?: string; text?: string }; children?: Node[] }
const flat = (n: Node): Node[] => [n, ...(n.children ?? []).flatMap(flat)];
const LANGS: readonly Lang[] = ['ar', 'en', 'fr', 'de', 'pt', 'ur'];
const TODAY = '2026-12-28';
const sayings: TalibSaying[] = HADITHS.filter((h) => matnOf(h)).map((h) => ({ id: h.id, lead: h.text.slice(0, h.text.indexOf('«')).trim(), matn: matnOf(h)!, source: `${h.attribution} (${h.grade})` }));
const byLength = [...sayings].sort((a, b) => a.matn.length - b.matn.length);
const short = byLength[10];
const longest = byLength[byLength.length - 1];
const talib = (over: Partial<TalibState> = {}): TalibState => ({ ...DEFAULT_TALIB, on: true, card: { day: TODAY, now: short, done: false, next: byLength[20] }, ...over });
const snap = (over: Partial<Settings> = {}, done = 16, at = new Date(2026, 11, 28, 18, 0)) => buildSnapshot(at, { ...DEFAULT_SETTINGS, onboarded: true, talib: talib(), ...over }, { buckets: { 'm:2026-12-28': AZKAR.map((z) => z.repeat), 'e:2026-12-28': AZKAR.map((z, i) => (i < done ? z.repeat : 0)) } });
const treeOf = (name: string, s: Snapshot, size = { width: 340, height: 170 }) => buildWidgetTree(renderWidgetFor(name, s, size)) as Node;
const cardsOf = (s: Snapshot, size?: { width: number; height: number }, name: string = WIDGET_NAMES.all) => {
  const root = treeOf(name, s, size);
  expect(root.props.clickAction).toBe('CARDS');
  return root.children!;
};
const words = (n: Node) => flat(n).map((x) => x.props.text).filter((x): x is string => !!x?.trim());

it('holds the prayers, the hadith, the khatma and the alerts, in the order he gave', () => {
  const s = snap();
  const cards = cardsOf(s);
  expect(cards).toHaveLength(4);
  expect(words(cards[0])).toEqual(expect.arrayContaining(['الفجر', 'العشاء']));
  expect(words(cards[1])).toEqual(expect.arrayContaining(['حديث اليوم', short.lead, `«${short.matn}»`, short.source]));
  expect(words(cards[2])).toContain(s.wird.title);
  expect(words(cards[3])).toEqual(expect.arrayContaining(['التنبيهات', 'لم تقرأ أذكار المساء بعد', 'درس اليوم ينتظرك']));
  cards.forEach((card) => {
    const turns = flat(card).filter((n) => n.props.clickAction === 'TURN_CARD');
    expect(turns.map((n) => [n.props.accessibilityLabel, n.props.clickActionData]).reverse()).toEqual([['البطاقة السابقة', { by: -1, count: 4 }], ['البطاقة التالية', { by: 1, count: 4 }]]);
    // Bare arrows (29 Dec: «عاوز سهم يكون ترانسبيرنت»): no box behind them.
    for (const n of turns) expect((n.props as { backgroundColor?: string }).backgroundColor).toBeUndefined();
  });
  // Each still asks to be redrawn when its picture changes, and the countdown ticks.
  for (const card of cards.filter((_, i) => i !== 2)) expect(flat(card).some((n) => n.props.clickActionData?.refreshAt === s.refreshAtMs + 1500)).toBe(true);
  expect(flat(cards[0]).some((n) => n.props.clickActionData?.countdownTo === s.next.atMs)).toBe(true);
});

it('the switch takes nothing from any card: each is drawn as it is alone, and it stands over the top margin', () => {
  const texts = (n: Node) => flat(n).filter((x) => x.props.text?.trim()).map((x) => [x.props.text, x.props.fontSize]);
  for (const size of [{ width: 250, height: 110 }, { width: 340, height: 170 }, { width: 345, height: 215 }, { width: 733, height: 260 }]) {
    const s = snap();
    const cards = cardsOf(s, size);
    expect([size, texts(cards[0])]).toEqual([size, texts(treeOf(WIDGET_NAMES.times, s, size))]);
    for (const card of cards) {
      const turns = flat(card).filter((n) => n.props.clickAction === 'TURN_CARD');
      // Seen small, pressed large.
      for (const t of turns) expect([(t.props.width as number) >= 72, (t.props.height as number) >= 28, (t.children![0].props.height as number) <= 11]).toEqual([true, true, true]);
    }
  }
});

it('the arc of the sun and the moon is wide on a tall phone too', () => {
  const arcs = flat(treeOf(WIDGET_NAMES.times, snap(), { width: 345, height: 215 })).filter((n) => n.type === 'FrameLayoutWidget' && (n.props.width as number) > 60 && (n.props.width as number) < 140);
  expect(Math.max(...arcs.map((n) => n.props.width as number))).toBeGreaterThanOrEqual(96);
});

it('draws the weather behind every card, once', () => {
  const s = withWeather(snap(), { at: new Date(2026, 11, 28, 17, 59).getTime(), lat: 24.71, lon: 46.68, temp: 20, max: 22, min: 9, code: 2, day: false }, new Date(2026, 11, 28, 18).getTime());
  for (const card of cardsOf({ ...s, wxMark: 'partly' } as Snapshot)) expect(card.type).toBe('FrameLayoutWidget');
});

describe('the hadith, never cut', () => {
  const said = (cards: Node[]) => cards.flatMap(words).filter((x) => x !== 'حديث اليوم').join(' ').replace(/\s+/g, ' ');
  const whole = (h: TalibSaying) => `${h.lead} «${h.matn}» ${h.source}`.replace(/\s+/g, ' ').trim();
  const at = (h: TalibSaying, font: number) => snap({ widgetFont: font, talib: talib({ card: { day: TODAY, now: h, done: false, next: null } }) });
  it('every hadith of the encyclopedia is whole in its own widget, going on to more cards when it is long', () => {
    for (const h of [...byLength.filter((_, i) => i % 40 === 0), ...byLength.slice(-6)])
      for (const z of [{ width: 250, height: 110 }, { width: 340, height: 170 }, { width: 345, height: 331 }]) {
        const cards = cardsOf(at(h, 1), z, WIDGET_NAMES.hadith);
        expect(cards.length).toBeLessThanOrEqual(10);
        if (z.width === 250 && h === longest) continue;
        expect(`${h.id} ${z.width} ${said(cards)}`).toBe(`${h.id} ${z.width} ${whole(h)}`);
      }
  });
  it('and in «الكل في واحد», but the few longest on the smallest widget', () => {
    const cut: number[] = [];
    for (const h of byLength.filter((_, i) => i % 20 === 0 || i > byLength.length - 12))
      for (const z of [{ width: 250, height: 110 }, { width: 340, height: 170 }]) {
        const cards = cardsOf(at(h, 1), z);
        expect(cards.length).toBeLessThanOrEqual(10);
        const own = cards.filter((c) => words(c)[0] === 'حديث اليوم' || words(c).includes('حديث اليوم'));
        if (said(own) !== whole(h)) cut.push(z.width);
      }
    expect(cut.filter((w) => w === 340)).toEqual([]);
    expect(cut.length).toBeLessThanOrEqual(6);
  });
});

describe('which hadith', () => {
  it('is today\'s while the app was opened today, then the next of the programme', () => {
    const p = talib();
    expect(widgetHadith(p, TODAY)).toMatchObject({ state: 'today', id: short.id, programme: 'main' });
    expect(widgetHadith(p, '2026-12-29')).toMatchObject({ state: 'today', id: byLength[20].id });
    expect(widgetHadith(talib({ card: { day: TODAY, now: short, done: true, next: byLength[20] } }), TODAY)).toMatchObject({ state: 'done', id: short.id });
    expect(widgetHadith(talib({ card: null }), TODAY)).toEqual({ state: 'waiting', programme: 'main' });
    expect(widgetHadith(DEFAULT_TALIB, TODAY)).toEqual({ state: 'off' });
  });
  it('asks for a programme while none runs, in every language, and opens where one is made', () => {
    for (const language of LANGS)
      for (const z of [{ width: 250, height: 110 }, { width: 340, height: 170 }]) {
        const [card] = cardsOf(snap({ language, talib: DEFAULT_TALIB }), z, WIDGET_NAMES.hadith);
        expect(flat(card).some((n) => n.props.clickActionData?.uri === 'muslimshield://talib')).toBe(true);
        expect(words(card)).toHaveLength(2);
      }
  });
  it('is kept in the settings whole, and so is the reminder\'s (it was cut at 200 letters)', () => {
    const p = talib({ cue: { day: TODAY, text: 'س'.repeat(500) }, card: { day: TODAY, now: longest, done: true, next: null } });
    const back = cleanTalib(JSON.parse(JSON.stringify(p)));
    expect(back.card).toEqual(p.card);
    expect(back.cue!.text).toHaveLength(500);
    expect(CUE_MAX).toBe(700);
    for (const bad of [null, 5, {}, { day: 'x' }, { day: TODAY, now: { id: 1 } }]) expect(cleanTalib({ ...p, card: bad }).card?.now ?? null).toBeNull();
  });
});

describe('the alerts', () => {
  it('list what waits first, then the coming ones by time, for a day, without the regular sunnah', () => {
    const s = snap();
    const times = s.alerts.filter((a) => a.time);
    expect(s.alerts.slice(0, 2).map((a) => a.id)).toEqual(['azkar', 'talib']);
    expect(times.map((a) => a.atMs)).toEqual([...times.map((a) => a.atMs!)].sort((a, b) => a - b));
    expect(times.every((a) => a.atMs! - new Date(2026, 11, 28, 18).getTime() <= 86_400_000)).toBe(true);
    expect(times[0].label).toBe('أذان العشاء');
    expect(s.alerts.some((a) => a.id.includes('rawatib'))).toBe(false);
    // The first one leaves the list the moment it comes.
    expect(s.refreshAtMs).toBeLessThanOrEqual(times[0].atMs!);
  });
  it('carry the alarm before a prayer when it is on, and are drawn whole in every language', () => {
    for (const language of LANGS) {
      const s = snap({ language, preAlarms: { ...DEFAULT_SETTINGS.preAlarms, isha: { ...DEFAULT_SETTINGS.preAlarms.isha, on: true, minutes: 15 } } });
      expect(s.alerts.some((a) => a.id.endsWith(':isha:pre'))).toBe(true);
      for (const z of [{ width: 250, height: 110 }, { width: 340, height: 170 }, { width: 345, height: 331 }]) {
        const card = treeOf(WIDGET_NAMES.alerts, s, z);
        const shown = s.alerts.filter((a) => words(card).includes(a.label)).length;
        expect(shown).toBeGreaterThanOrEqual(3);
      }
    }
  });
  it('say so when none is on', () => {
    const s = { ...snap(), alerts: [] } as Snapshot;
    expect(words(treeOf(WIDGET_NAMES.alerts, s))).toEqual(expect.arrayContaining(['لا تنبيهات قادمة']));
  });
});

it('are widgets of their own beside the others, and the launcher turns the cards without the app', () => {
  const plugin = (app.expo.plugins as unknown[]).find((p) => Array.isArray(p) && p[0] === 'react-native-android-widget') as [string, { widgets: { name: string }[] }];
  expect(plugin[1].widgets).toHaveLength(12);
  const patch = readFileSync(join(__dirname, '../../patches/react-native-android-widget+0.26.0.patch'), 'utf8');
  expect(patch).toContain('partiallyUpdateAppWidget(widgetId, views)');
  expect(patch).toContain('case RNWidgetCards.TURN:');
  // Each card's picture has a name the image provider serves.
  expect(patch).toContain('(?:light|dark)(?:card[0-9])?_');
});
