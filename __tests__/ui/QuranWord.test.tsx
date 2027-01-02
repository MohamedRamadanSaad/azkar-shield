/**
 * «رسم أصلي مطابق للمصحف» (Mohamed, 20 Dec): on Android every word of the page is drawn by the native
 * word view over its transparent Text. These tests stand in for Android with a plain View that records
 * the props, and check what the view is given: the word exactly as its Text holds it, no joiner (U+200D),
 * and the tajweed runs of the data unchanged (only shifted past the mark room), with their colours.
 * The drawing itself (whole-word shaping, colour by glyph) is proved by scripts/quran/native-proof.py.
 */
import { fireEvent, render, screen } from '@testing-library/react-native';
import { processColor, StyleSheet, View } from 'react-native';

import { tajweedColors } from '../../src/domain/tajweed';
import { ayahWordsOn, markRoom, MushafPage, numbersOn, plainRuns, tokensOf, wholeAyah, type AyahWord } from '../../src/ui/mushaf/MushafPage';
import { AyahNumberMark, nativeWordProps, NUMBER_CUT_EM, NUMBER_ROOM_EM, NUMBER_SCALE, QuranWords, QuranWordText, splitAyahNumber } from '../../src/ui/mushaf/QuranWord';
import { FONTS } from '../../src/ui/theme';

jest.mock('../../modules/quran-text', () => {
  const { View: V } = require('react-native');
  // A View that keeps the native props, so the tests can read them.
  return { QuranWordNative: (props: object) => <V testID="native-word" {...props} /> };
});

type Line = { k: string; p?: [number, string][]; d?: [number, string][]; j?: [number, number, number][][]; w?: number; t?: string; s?: number };
const sample = require('../../scripts/quran/sample.json') as { ayahs: { g: number; text: string }[]; pages: { page: number; lines: Line[] }[] };

const NBSP = '\u00A0';
const ZWJ = '\u200D';
const c = { page: '#fff', ink: '#000', hl: '#ff0', play: '#0f0', found: '#0ff', mark: '#f0f', frame: '#000', band: '#000', green: '#0a0', chip: '#eee', line: '#ccc', muted: '#888' };
const colors = tajweedColors(false);

interface NativeProps {
  text: string;
  runs: number[];
  runColors: number[];
  regularFrom: number;
  numberFrom: number;
  numberTo: number;
  numberColors?: number[];
  bold: boolean;
  fontSize: number;
  color: number;
}
const natives = () => screen.getAllByTestId('native-word', { includeHiddenElements: true }).map((n) => n.props as NativeProps);
const pairs = (runs: number[]) => runs.reduce<[number, number][]>((a, x, i) => (i % 2 ? (a[a.length - 1].push(x), a) : [...a, [x] as unknown as [number, number]]), []);

const pageEl = (p: (typeof sample.pages)[number], tajweed: readonly string[] | null, onAyah = jest.fn(), extra: object = {}) => (
  <MushafPage page={p.page} lines={p.lines as never} width={400} height={700} c={c as never} tints={{ tajweed }} onAyah={onAyah} ayahLabel={(g) => `a${g}`} look="plain" {...extra} />
);

describe('the native word view (Android)', () => {
  it('gets every word of every sample page with its original runs, no joiner, and the Text kept for taps', async () => {
    let words = 0;
    let coloured = 0;
    for (const p of sample.pages) {
      const r = await render(pageEl(p, colors));
      const props = natives();
      // The page's words in order: the basmala's words, then each text line's tokens.
      const expected: { text: string; room: number; runs?: readonly (readonly [number, number, number])[] }[] = [];
      for (const l of p.lines) {
        if (l.k === 'bsm') for (const w of l.t!.split(' ')) expected.push({ text: w, room: markRoom(w) });
        if (l.k === 'txt') for (const t of tokensOf((l.d ?? l.p)!, l.j)) expected.push({ text: t.text, room: markRoom(t.text), runs: t.runs });
      }
      expect(props.length).toBe(expected.length);
      props.forEach((n, i) => {
        const e = expected[i];
        // An ayah number takes one more no-break space after it (drawn larger: NUMBER_SCALE).
        const num = e.text.includes('\u06DD');
        expect(n.text).toBe(NBSP.repeat(e.room) + e.text + NBSP.repeat(e.room + (num ? 1 : 0)));
        if (num) {
          expect(n.text.slice(n.numberFrom).startsWith('\u06DD')).toBe(true);
          expect(n.numberTo).toBe(e.room + e.text.length + 1);
        } else expect([n.numberFrom, n.numberTo]).toEqual([-1, -1]);
        expect(n.text.includes(ZWJ)).toBe(false);
        // The data's runs, as they are: only moved past the leading no-break spaces.
        expect(pairs(n.runs)).toEqual((e.runs ?? []).map(([s, t]) => [s + e.room, t + e.room]));
        expect(n.runColors).toEqual((e.runs ?? []).map(([, , rule]) => processColor(colors[rule])));
        expect(n.color).toBe(processColor(c.ink));
        coloured += e.runs?.length ?? 0;
        words++;
      });
      // The Text under each word stays (taps, TalkBack), in transparent ink: the native view draws the word.
      const texts = screen.getAllByTestId(/^ayah-/);
      expect(texts.length).toBeGreaterThan(0);
      for (const t of texts) {
        expect(StyleSheet.flatten(t.props.style).color).toBe('transparent');
        // …and at no opacity: on the phone a transparent ink alone showed through as a blurred copy (20 Dec).
        expect(StyleSheet.flatten(t.props.style).opacity).toBe(0);
      }
      // Every native word sits in a View that lets touches through to the Text (an Expo view ignores pointerEvents).
      for (const n of screen.getAllByTestId('native-word', { includeHiddenElements: true })) expect(n.parent?.props.pointerEvents ?? n.parent?.parent?.props.pointerEvents).toBe('none');
      await r.unmount();
    }
    expect(words).toBeGreaterThan(1000);
    expect(coloured).toBeGreaterThan(500);
  });

  it('draws the words in plain ink with the layer off, and keeps a bold ayah number in the regular weight', async () => {
    const p = sample.pages.find((x) => x.page === 3)!;
    await render(pageEl(p, null, jest.fn(), { bold: true }));
    const props = natives();
    expect(props.every((n) => n.runs.length === 0 && n.bold)).toBe(true);
    const ends = props.filter((n) => n.text.includes('\u06DD'));
    expect(ends.length).toBeGreaterThan(3);
    for (const n of ends) expect(n.text.slice(n.regularFrom).startsWith(`${NBSP}\u06DD`)).toBe(true);
    expect(props.filter((n) => !n.text.includes('\u06DD')).every((n) => n.regularFrom === -1)).toBe(true);
  });

  it('passes a tap with the ayah words (plain text, original runs) while the colours are on, and the long press', async () => {
    const p = sample.pages.find((x) => x.page === 3)!;
    const onAyah = jest.fn();
    const onWordLong = jest.fn();
    const first = await render(pageEl(p, colors, onAyah, { onWordLong }));
    const g = p.lines.find((l) => l.k === 'txt')!.p![0][0];
    await fireEvent.press(screen.getAllByTestId(`ayah-${g}`)[0]);
    expect(onAyah).toHaveBeenCalledWith(g, expect.any(Array));
    const words = onAyah.mock.calls[0][1] as AyahWord[];
    expect(words.some((w) => w.runs?.length)).toBe(true);
    await fireEvent(screen.getAllByTestId(`ayah-${g}`)[0], "longPress");
    expect(onWordLong).toHaveBeenCalled();
    // Without the colours, the tap gives the ayah alone (the menu shows its plain text).
    onAyah.mockClear();
    await first.unmount();
    await render(pageEl(p, null, onAyah));
    await fireEvent.press(screen.getAllByTestId(`ayah-${g}`)[0]);
    expect(onAyah).toHaveBeenCalledWith(g);
  });

  it('draws a veiled word not at all, and the word being read in plain ink («التسميع»)', async () => {
    const p = sample.pages.find((x) => x.page === 3)!;
    const tok = tokensOf(p.lines.find((l) => l.k === 'txt')!.d!, p.lines.find((l) => l.k === 'txt')!.j)[0];
    const words = {
      look: (_g: number, w: number) => (w === 0 ? 'current' : w === 1 ? 'hidden' : 'plain'),
      addedBefore: () => false,
      wordsOf: () => 99,
      onWord: () => {},
      colors: { veil: '#999', current: '#fc0', read: '#000', mark: '#36c', markBg: '#def' },
    };
    await render(pageEl(p, colors, jest.fn(), { tints: { tajweed: colors, words } }));
    const first = natives()[0];
    expect(first.text).toContain(tok.text);
    expect(first.runs).toEqual([]);
    // The veiled word's box is drawn at no opacity, its native word with it.
    const opacityAbove = (el: { parent: unknown; props: { style?: unknown } } | null): number | undefined => {
      for (let n = el; n; n = n.parent as typeof el) {
        const o = StyleSheet.flatten(n.props.style as never)?.opacity;
        if (o !== undefined) return o;
      }
      return undefined;
    };
    expect(opacityAbove(screen.getAllByTestId('native-word', { includeHiddenElements: true })[1] as never)).toBe(0);
    expect(opacityAbove(screen.getAllByTestId('native-word', { includeHiddenElements: true })[2] as never)).toBeUndefined();
  });
});

describe('the ayah menu words', () => {
  it('are the whole ayah in plain text, with every coloured letter keeping its rule, on every sample page', () => {
    const textOf = new Map(sample.ayahs.map((a) => [a.g, a.text]));
    let checked = 0;
    for (const p of sample.pages) {
      const gs = new Set(p.lines.flatMap((l) => (l.k === 'txt' ? l.p!.map(([g]) => g) : [])));
      for (const g of gs) {
        const words = ayahWordsOn(p.lines as never, g);
        const text = textOf.get(g);
        if (text === undefined) continue;
        expect(wholeAyah(words, text)).toBe(true);
        checked++;
      }
      // Letter by letter: the drawn word's coloured letters are the plain word's (only added tatweels drop).
      for (const l of p.lines) {
        if (l.k !== 'txt' || !l.j) continue;
        const shown = tokensOf(l.d ?? l.p!, l.j);
        tokensOf(l.p!).forEach((plain, i) => {
          const d = shown[i];
          if (!d.runs) return;
          const runs = plainRuns(d.text, plain.text, d.runs)!;
          expect(runs).not.toBeNull();
          const strip = (s: string) => s.replace(/\u0640/g, '');
          expect(runs.map(([s, e, r]) => [strip(plain.text.slice(s, e)), r])).toEqual(d.runs.map(([s, e, r]) => [strip(d.text.slice(s, e)), r]).filter(([t]) => t));
        });
      }
    }
    expect(checked).toBeGreaterThan(100);
  });

  it('are refused when the page holds only part of the ayah', () => {
    expect(wholeAyah([{ text: 'بِسۡمِ' }], 'بِسۡمِ ٱللَّهِ')).toBe(false);
    expect(wholeAyah([{ text: 'بِسۡمِ' }, { text: `ٱللَّهِ${NBSP}\u06DD١` }], 'بِسۡمِ ٱللَّهِ')).toBe(true);
  });

  it('go to the native view word by word, with their runs and no joiner', async () => {
    const words = [
      { text: 'إِلَّآ', runs: [[2, 5, 1]] as const },
      { text: 'ٱللَّهُ', runs: [[0, 1, 0]] as const },
    ];
    await render(<QuranWords testID="row" words={words} colors={colors} fontFamily="KFGQPCHafs" fontSize={21} ink="#111111" textStyle={{}} />);
    const props = natives();
    expect(props.map((n) => n.text)).toEqual([`${NBSP}إِلَّآ${NBSP}`, `${NBSP}ٱللَّهُ${NBSP}`]);
    expect(props.map((n) => pairs(n.runs))).toEqual([[[3, 6]], [[1, 2]]]);
    expect(screen.getByTestId('row').props.accessibilityLabel).toBe('إِلَّآ ٱللَّهُ');
  });
});

describe('nativeWordProps', () => {
  it('passes the pair’s lines under letters past the leading spaces, with their colours and styles (20 Dec)', () => {
    const p = nativeWordProps({ word: 'مِن', lead: 1, trail: 1, runs: [[2, 3, 6]], colors: tajweedColors(false), bold: false, fontFamily: 'f', fontSize: 40, ink: '#000000', marks: [[2, 3, '#8E24AA', 0], [0, 2, '#8E24AA', 1]] });
    expect(p.marks).toEqual([3, 4, 1, 3]);
    expect(p.markStyles).toEqual([0, 1]);
    expect(p.markColors).toEqual([processColor('#8E24AA'), processColor('#8E24AA')]);
    expect(nativeWordProps({ word: 'مِن', lead: 1, trail: 1, bold: false, fontFamily: 'f', fontSize: 40, ink: '#000000' }).marks).toBeUndefined();
  });

  it('drops a run over a bold word’s ayah number (drawn in the regular weight, uncoloured as before)', () => {
    const w = `رَيۡبَۛ${NBSP}\u06DD٢`;
    const n = nativeWordProps({ word: w, lead: 1, trail: 1, runs: [[0, 2, 3], [7, 9, 4]], colors, bold: true, fontFamily: 'f', fontSize: 20, ink: '#000' });
    expect(n.text).toBe(`${NBSP}${w}${NBSP}`);
    expect(n.regularFrom).toBe(1 + w.indexOf(NBSP));
    expect(n.runs).toEqual([1, 3]);
    expect(n.runColors).toEqual([processColor(colors[3])]);
    expect(View).toBeTruthy();
    // Another riwaya's font ('f') keeps its number as it is: no extra room, nothing for NumberSpan.
    expect([n.numberFrom, n.numberTo]).toEqual([-1, -1]);
  });

  it('gives the ayah number one more no-break space and its span in the Complex’s font (Mohamed, 20 Dec: larger and bold)', () => {
    const w = `ٱلۡمُفۡلِحُونَ${NBSP}\u06DD٥`;
    const n = nativeWordProps({ word: w, lead: 1, trail: 1, bold: false, fontFamily: FONTS.mushaf, fontSize: 20, ink: '#000' });
    expect(n.text).toBe(`${NBSP}${w}${NBSP}${NBSP}`);
    expect(n.text.slice(n.numberFrom, n.numberTo)).toBe(`\u06DD٥${NBSP}`);
    // The room: 1.282 × the medallion's advance (1595) is that advance and one no-break space (450). Of the
    // space the line keeps only what the larger medallion's ink needs (1893.5 units, 24 clear on its left).
    expect(Math.abs(1595 * NUMBER_SCALE - (1595 + 450))).toBeLessThan(2);
    expect(NUMBER_CUT_EM * 2048).toBeCloseTo(127.5);
    expect(NUMBER_ROOM_EM).toBeCloseTo((450 - 127.5) / 2048);
    expect(1595 + 450 - NUMBER_CUT_EM * 2048 - (1514 - 37) * NUMBER_SCALE).toBeCloseTo(24, 0);
  });
});

describe('the larger ayah number on the page (Android)', () => {
  it('gives each number word’s box NUMBER_CUT_EM back at its end, and counts only the rest in the line', async () => {
    const p = sample.pages.find((x) => x.lines.some((l) => l.k === 'txt'))!;
    const r = await render(pageEl(p, null));
    const numbered = p.lines.filter((l) => l.k === 'txt').reduce((n, l) => n + tokensOf((l.d ?? l.p)!, l.j).filter((t) => t.text.includes('\u06DD')).length, 0);
    type Node = { props?: { style?: unknown }; children?: (Node | string)[] | null };
    const boxes: { marginEnd?: number; marginHorizontal?: number }[] = [];
    const walk = (n: Node | Node[] | string | null) => {
      if (!n || typeof n === 'string') return;
      if (Array.isArray(n)) return n.forEach(walk);
      const st = StyleSheet.flatten(n.props?.style as never) as { marginEnd?: number; marginHorizontal?: number } | undefined;
      if (st?.marginEnd !== undefined) boxes.push(st);
      (n.children ?? []).forEach(walk);
    };
    walk(r.toJSON() as never);
    expect(numbered).toBeGreaterThan(0);
    expect(boxes.length).toBe(numbered);
    // The end margin is the mark room's and the cut, at the line's size (cut > 0).
    for (const st of boxes) expect(st!.marginEnd!).toBeLessThan(st!.marginHorizontal!);
  });
});

describe('AyahNumberMark (the ayah sheet, the ayah menu, Talib)', () => {
  it('draws the number in the native view, sized to its room less the cut, on the line’s baseline', async () => {
    const { Text } = require('react-native');
    await render(
      <Text>
        قُلۡ
        <AyahNumberMark aya={188} size={23} color="#123456" />
      </Text>,
    );
    const n = natives()[0];
    expect(n.text).toBe(`\u06DD١٨٨${NBSP}`);
    expect([n.numberFrom, n.numberTo]).toEqual([0, n.text.length]);
    expect(n.fontSize).toBe(23);
    expect(n.bold).toBe(false);
    expect(n.color).toBe(processColor('#123456'));
    const box = StyleSheet.flatten(screen.getByTestId('native-word', { includeHiddenElements: true }).parent?.props.style) as { width: number; height: number; transform: { translateY: number }[] };
    expect(box.width).toBe(Math.ceil(23 * ((1595 + 450 - 127.5) / 2048)));
    expect(box.height).toBe(Math.ceil(23 * (3600 / 2048)));
    expect(box.transform[0].translateY).toBeCloseTo(23 * (1200 / 2048));
  });
});

describe('the ayah number in its own colours (Mohamed, 26 Dec)', () => {
  it('colours the sign alone: the medallion, its fill and the digits; no word changes, and none are given when none are chosen', async () => {
    const p = sample.pages[0];
    const number = { ring: '#0B7A5A', fill: '#9C2F2A3D', num: '#1A1A17' };
    await render(<MushafPage page={p.page} lines={p.lines as never} width={400} height={700} c={{ ...c, number } as never} tints={{ tajweed: null }} onAyah={jest.fn()} ayahLabel={(g) => `a${g}`} look="plain" />);
    const all = natives();
    const signs = all.filter((n) => n.numberFrom >= 0);
    expect(signs.length).toBeGreaterThan(0);
    for (const n of signs) expect(n.numberColors).toEqual([processColor('#0B7A5A'), processColor('#9C2F2A3D'), processColor('#1A1A17')]);
    for (const n of all) {
      expect(n.color).toBe(processColor(c.ink));
      if (n.numberFrom < 0) expect(n.numberColors).toBeUndefined();
    }
    expect(nativeWordProps({ word: `كَ${NBSP}\u06DD١`, lead: 0, trail: 0, bold: true, fontFamily: FONTS.mushaf, fontSize: 20, ink: '#000' })).not.toHaveProperty('numberColors');
  });
});

describe('numbersOn', () => {
  it('counts the ayah ends on a text line (each adds NUMBER_ROOM_EM to its width)', () => {
    expect(numbersOn({ k: 'txt', p: [[1, `ٱلرَّحِيمِ \u06DD١`], [2, `ٱلۡحَمۡدُ \u06DD٢ مَٰلِكِ`]], w: 10 })).toBe(2);
    expect(numbersOn({ k: 'txt', p: [[1, 'بِسۡمِ']], w: 3 })).toBe(0);
    expect(numbersOn({ k: 'bsm', t: 'x', w: 3 })).toBe(0);
  });
});

describe('tajweedColoursDrawn', () => {
  // Before Android 12 the native view cannot draw the colours: the layer, its switch and its list are hidden.
  const at = (os: string, version: number) => {
    let drawn: boolean | undefined;
    jest.isolateModules(() => {
      const { Platform } = require('react-native');
      const os0 = Platform.OS;
      const v0 = Platform.Version;
      Object.defineProperty(Platform, 'OS', { value: os, configurable: true });
      Object.defineProperty(Platform, 'Version', { value: version, configurable: true });
      drawn = require('../../src/ui/mushaf/QuranWord').tajweedColoursDrawn;
      Object.defineProperty(Platform, 'OS', { value: os0, configurable: true });
      Object.defineProperty(Platform, 'Version', { value: v0, configurable: true });
    });
    return drawn;
  };
  it('is false on Android 11 and true from Android 12 (the native view present)', () => {
    expect(at('android', 30)).toBe(false);
    expect(at('android', 31)).toBe(true);
    expect(at('android', 35)).toBe(true);
  });
});

it('the ayah number reaches the drawing whole, and never widens its word on a phone that parts its digits (a reader’s phone, 2 Jan 2027)', async () => {
  for (const [word, number] of [['يُؤۡمِنُونَ', '۝٤٧'], ['يُؤۡمِنُونَ', '٤٧']]) {
    const r = await render(<QuranWordText testID="w" draw={{ word: `${word}${NBSP}${number}`, lead: 1, trail: 1, bold: true, fontFamily: 'riwaya', fontSize: 20, ink: '#000' }} style={{}} />);
    expect(natives()[0]).toMatchObject({ text: `${NBSP}${word}${NBSP}${number}${NBSP}`, regularFrom: 1 + word.length });
    const text = screen.getByTestId('w', { includeHiddenElements: true });
    expect([text.props.children].flat(3).join('')).toBe(`${NBSP}${word}${NBSP}۝${NBSP}`);
    expect(text.props.accessibilityLabel).toBe(`${word}${NBSP}${number}`);
    expect(splitAyahNumber(`${word}${NBSP}${number}`)).toEqual([word, `${NBSP}${number}`]);
    await r.unmount();
  }
});
