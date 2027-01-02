/**
 * One page of the Madinah mushaf, line by line as the King Fahd Complex sets it,
 * in the Complex's Hafs font: each line is drawn with its kashida (letters
 * lengthened with tatweel, like the printed page; see scripts/quran/kashida.py)
 * so it fills the width with ordinary gaps between words. The font size fits
 * the page's widest line. Sura headers sit in a cartouche, and the first two
 * pages are centred. Tapping a word opens its ayah; the ayah the menu is
 * on, the ayah being recited and marked ayahs are tinted.
 *
 * Two looks: the green frame, or plain (no frame, the lines nearly as wide as the screen and a
 * beige cartouche). Only the drawing changes: tints, taps and sizes work the same in both.
 *
 * Shared by «القرآن الكريم» and «ورد الختمة» (through MushafView).
 */
import { memo, useCallback, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import type { MushafLine, TajweedRuns } from '../../services/quranText';
import { FONTS } from '../theme';
import type { MushafLook } from '../../domain/quranSettings';
import { MushafFrame, PlainSuraHeader, SuraHeader, type MushafColors, type SuraInfo } from './mushafArt';
import type { WordLook } from '../../domain/tasmee';
import { PAGE_STARTS } from '../../data/quranMeta';
import { SURAS } from '../../data/quranMeta';
import { fmt } from '../../i18n/format';
import { bigNumber, nativeWords, NUMBER_CUT_EM, NUMBER_ROOM_EM, QuranWordText, signEm, splitAyahNumber, type Runs } from './QuranWord';

export { splitAyahNumber };

/** «آياتها ٥٢» and «مكية» for a sura's header; none for an unknown number. */
/** The header's «آياتها» and place; a riwaya passes its own ayah counts (they differ from Hafs's). */
export function suraInfo(sura: number, ayas?: readonly number[]): SuraInfo | undefined {
  const m = SURAS[sura - 1];
  if (!m) return undefined;
  return { ayas: `آياتها ${fmt('ar').num(String(ayas?.[sura - 1] ?? m.ayas))}`, place: m.place === 'makki' ? 'مكية' : 'مدنية' };
}


/**
 * Room for marks that overhang their word. Android clips a Text's glyphs to its box, and in the
 * Hafs font the pause marks (ۚ ۖ ۗ), the madd and other high marks often reach past the word's own
 * width (scripts/quran/overhang.py: 20,892 of 77,432 words, 99% by at most 0.11 em). So every word
 * carries a no-break space (0.22 em in this font) at each end inside its Text, and a negative
 * margin of the same width, so the marks draw inside the box while the line keeps its spacing.
 * The sajda overline (U+06E4, 26 words) reaches up to 0.73 em: those words carry four.
 */
export const MARK_ROOM_EM = 0.22;
const SAJDA_LINE = '\u06E4';
export const markRoom = (word: string) => (word.includes(SAJDA_LINE) ? 4 : 1);

/**
 * The line pitch: 15 lines a page, each at least 1.5 font sizes apart (it was 1.7). The words
 * themselves keep the font's full height (1.76 em: ascent 1.17, descent 0.59) centred on their
 * line, so a closer pitch never cuts the marks: in the Hafs font half the lines reach 1.05 em
 * above the baseline and 0.45 below (1.5 together), so neighbouring lines meet only where a tall
 * mark stands under a deep tail, as in print. The tint is the line's own height (a band of the
 * pitch), drawn by the word's box; the glyphs overflow it.
 * Mohamed, 3 Dec: a page whose lines are short in this font (like page 79) took a big size and
 * scrolled; now it fits the screen at nearly that size, and scrolls only on very short screens.
 */
export const MIN_PITCH = 1.5;

/** Width in em of a full line when the page's lines are unknown (90th percentile of the mushaf). */
export const REFERENCE_EM = 18.3;
/** The frame band, rule and inner padding, on each side. */
export const FRAME_INSET_X = 7 + 1.5 + 9;
export const FRAME_INSET_Y = 7 + 1.5 + 6;
/** The plain page's side and top margins (no frame). */
export const PLAIN_INSET_X = 4;
export const PLAIN_INSET_Y = 4;
/** The insets of a look: from the page's edge to its lines. */
export const insetsOf = (look: MushafLook) => (look === 'plain' ? { x: PLAIN_INSET_X, y: PLAIN_INSET_Y } : { x: FRAME_INSET_X, y: FRAME_INSET_Y });

export interface Tints {
  readonly selected?: number | null;
  readonly playing?: number | null;
  readonly marks?: ReadonlySet<number>;
  /** Ayahs picked for a recitation (first to last), while picking them on the page. */
  readonly range?: readonly [number, number] | null;
  /** The ayah the mushaf was opened at from «اختيار آية محددة». */
  readonly found?: number | null;
  /** «التسميع»: how each word shows, word by word, while the reader recites from memory. */
  readonly words?: WordMarks | null;
  /** «التجويد الملوّن» (تجريبي, Hafs only): the colour of each rule, when the layer is on. */
  readonly tajweed?: readonly string[] | null;
}

/**
 * «التسميع» on the page (design أ): the words keep their place and shape; a word is lit, marked or
 * hidden behind a veil the shape of its line. Marks are a calm slate blue, never red on the Quran's
 * words, and nothing is written inside the lines: an addition is a thin mark between two words.
 */
export interface WordMarks {
  readonly look: (g: number, w: number) => WordLook;
  readonly addedBefore: (g: number, w: number) => boolean;
  /** The number of words of an ayah (the Complex's), to place the words of an ayah that began on the page before. */
  readonly wordsOf: (g: number) => number;
  /** A tap on a marked word opens its note. */
  readonly onWord: (g: number, w: number) => void;
  readonly colors: { readonly veil: string; readonly current: string; readonly read: string; readonly mark: string; readonly markBg: string };
}

const HAS_LETTER = /[\u0621-\u064A\u0671-\u06D3]/;

/** How many ayahs end on a text line (each end sign U+06DD carries its number). */
export const numbersOn = (l: MushafLine) => (l.k === 'txt' ? l.p.reduce((n, [, t]) => n + (t.split('\u06DD').length - 1), 0) : 0);

/**
 * Each token's word in its ayah (0-based), or null for a token that is no word (a lone mark). An
 * ayah that began on the page before is counted back from its end; one that also goes on to the
 * next page (longer than a page) is left unmarked.
 */
export function wordIndexes(tokenLines: readonly (readonly Token[])[], wordsOf: (g: number) => number, firstStarts: boolean): (number | null)[][] {
  const count = new Map<number, number>();
  const ends = new Set<number>();
  let first: number | null = null;
  for (const line of tokenLines)
    for (const t of line) {
      if (first === null) first = t.g;
      if (HAS_LETTER.test(t.text)) count.set(t.g, (count.get(t.g) ?? 0) + 1);
      if (t.text.includes('\u06DD')) ends.add(t.g);
    }
  const offset = new Map<number, number | null>();
  for (const [g, n] of count) offset.set(g, g !== first || firstStarts ? 0 : ends.has(g) ? Math.max(0, wordsOf(g) - n) : null);
  const seen = new Map<number, number>();
  return tokenLines.map((line) =>
    line.map((t) => {
      if (!HAS_LETTER.test(t.text)) return null;
      const k = seen.get(t.g) ?? 0;
      seen.set(t.g, k + 1);
      const o = offset.get(t.g);
      return o === null || o === undefined ? null : o + k;
    }),
  );
}

interface Token {
  readonly g: number;
  readonly text: string;
  /** «التجويد الملوّن»: the runs to colour, over this word's text. */
  readonly runs?: readonly (readonly [number, number, number])[];
}

/** The words of a text line, each with its ayah (a word never spans two ayahs). */
/** The runs of a piece that fall in [from, to), shifted to start there. */
const runsIn = (runs: TajweedRuns[number] | undefined, from: number, to: number, shift = 0) =>
  (runs ?? []).filter(([s, e]) => e > from && s < to).map(([s, e, r]) => [Math.max(s, from) - from + shift, Math.min(e, to) - from + shift, r] as const);

export function tokensOf(pieces: readonly (readonly [number, string])[], tajweed?: TajweedRuns): Token[] {
  const out: Token[] = [];
  pieces.forEach(([g, text], k) => {
    let at = 0;
    for (const w of text.split(' ')) {
      const from = at;
      at += w.length + 1;
      if (!w) continue;
      const runs = tajweed ? runsIn(tajweed[k], from, from + w.length) : undefined;
      // An ayah number after a plain space stays with its word (al-Susi, al-Mulk 9: the Complex's
      // file has a space there where every other ayah has a no-break space; the text is kept as is).
      const prev = out[out.length - 1];
      if (w.startsWith('\u06DD') && prev && prev.g === g) {
        const joined = runs?.length ? [...(prev.runs ?? []), ...runs.map(([s, e, r]) => [s + prev.text.length + 1, e + prev.text.length + 1, r] as const)] : prev.runs;
        out[out.length - 1] = { g, text: `${prev.text}\u00A0${w}`, ...(joined?.length ? { runs: joined } : {}) };
      } else out.push({ g, text: w, ...(runs?.length ? { runs } : {}) });
    }
  });
  return out;
}

/** A place the page keeps in view: an ayah being heard, or a word being recited. */
export interface Follow {
  readonly g: number;
  readonly w?: number;
}

/** The lines (from 0) a place stands on: a word's one line, an ayah's first and last. Null when it is not on the page. */
export function linesOf(lines: readonly MushafLine[], at: Follow): readonly [number, number] | null {
  let first = -1;
  let last = -1;
  let k = 0;
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i];
    if (l.k !== 'txt') continue;
    for (const t of tokensOf(l.p)) {
      if (t.g !== at.g) continue;
      if (at.w !== undefined && (!HAS_LETTER.test(t.text) || k++ !== at.w)) continue;
      if (first < 0) first = i;
      last = i;
    }
  }
  return first < 0 ? null : [first, last];
}

/** The height of a page's line, and where the first begins. */
export function linePlace(lines: readonly MushafLine[], page: number, height: number, look: MushafLook) {
  const { y } = insetsOf(look);
  return { top: y, pitch: (height - 2 * y) / (page <= 2 ? 15 : Math.max(15, lines.length)) };
}

export type MushafPageProps = Props;

/** A word of an ayah with its tajweed runs (over this text). */
export interface AyahWord {
  readonly text: string;
  readonly runs?: Runs;
}

const TATWEEL = '\u0640';
const HIZB_LEAD = /^\u06DE[\u00A0 ]/;

/**
 * A word's runs over the drawn text (lengthened with kashida) moved onto its plain text: the drawn text is
 * the plain one with tatweels added, so each letter keeps its run and only the added tatweels drop out. Null
 * when the two do not match that way.
 */
export function plainRuns(shown: string, plain: string, runs: Runs): Runs | null {
  const at: number[] = [];
  let j = 0;
  for (let i = 0; i < shown.length; i++) {
    at.push(j);
    if (j < plain.length && shown[i] === plain[j]) j++;
    else if (shown[i] !== TATWEEL) return null;
  }
  at.push(j);
  if (j !== plain.length) return null;
  return runs.map(([s, e, r]) => [at[s], at[e], r] as const).filter(([s, e]) => e > s);
}

/** Whether the words are the whole ayah: the same text as the ayah's (its number set apart, spaces aside). */
export function wholeAyah(words: readonly AyahWord[], text: string): boolean {
  const norm = (t: string) => t.trim().split(/[ \u00A0]+/).join(' ');
  const joined = norm(words.map((w) => w.text).join(' '));
  const at = joined.indexOf(' \u06DD');
  return (at < 0 ? joined : joined.slice(0, at)) === norm(text);
}

/** An ayah's words on a page, in plain text, with their runs; the hizb sign (۞) left out. */
export function ayahWordsOn(lines: readonly MushafLine[], g: number): AyahWord[] {
  const out: AyahWord[] = [];
  for (const l of lines) {
    if (l.k !== 'txt') continue;
    const plain = tokensOf(l.p);
    const shown = tokensOf(l.d ?? l.p, l.j);
    plain.forEach((p, i) => {
      if (p.g !== g || !HAS_LETTER.test(p.text)) return;
      const d = shown[i];
      const all = d && d.g === g && d.runs ? plainRuns(d.text, p.text, d.runs) : null;
      // The hizb sign joined to an ayah's first word («۞ سَيَقُولُ») is the page's, not the ayah's.
      const cut = HIZB_LEAD.exec(p.text)?.[0].length ?? 0;
      const runs = cut ? all?.map(([s, e, r]) => [s - cut, e - cut, r] as const).filter(([s]) => s >= 0) : all;
      const text = p.text.slice(cut);
      out.push(runs?.length ? { text, runs } : { text });
    });
  }
  return out;
}

interface Props {
  readonly page: number;
  readonly lines: readonly MushafLine[];
  readonly width: number;
  readonly height: number;
  readonly c: MushafColors;
  readonly tints: Tints;
  /**
   * A tap on a word of an ayah. While the tajweed colours are on, also given the ayah's words on this page
   * in their plain text (no kashida), each with its runs, for the ayah menu.
   */
  readonly onAyah: (g: number, words?: readonly AyahWord[]) => void;
  readonly ayahLabel: (g: number) => string;
  readonly look?: MushafLook;
  /** Heavier words (synthetic bold: same advance widths, so the lines still fit). */
  readonly bold?: boolean;
  /** Another riwaya: its own font (the Complex's, unchanged) and its sura ayah counts. */
  readonly font?: string;
  readonly suraAyas?: readonly number[];
  /**
   * «تجويد الكلمة» (design أ): a long press on a word while the colours are on opens its sheet. Given the
   * ayah's words on this page (each with its runs) and the one pressed.
   */
  readonly onWordLong?: (g: number, words: readonly { readonly text: string; readonly runs?: Token['runs'] }[], at: number) => void;
}

export const MushafPage = memo(function MushafPage({ page, lines, width, height, c, tints, onAyah, ayahLabel, look = 'green', bold = false, font, suraAyas, onWordLong }: Props) {
  const face = font ? { fontFamily: font } : null;
  const opening = page <= 2;
  const plain = look === 'plain';
  const inset = insetsOf(look);
  // Inside the green frame the lines keep 9 of the inset as padding (the band and rule are the rest).
  const padX = plain ? inset.x : FRAME_INSET_X - 7 - 1.5;
  const textWidth = width - 2 * inset.x;
  const rows = opening ? 15 : Math.max(15, lines.length);
  const lineH = (height - 2 * inset.y) / rows;
  // The page's widest drawn line sets the size, so every line fills the width with its own kashida. On
  // Android each ayah number on a line takes NUMBER_ROOM_EM more there (drawn larger by the native view:
  // QuranWord's NUMBER_SCALE), in the Complex's font; another riwaya's font, and the Text path (the web, the
  // tests), keep the numbers as they are.
  const bigNumbers = nativeWords && !font;
  const drawnEm = useCallback((l: MushafLine) => (l.k === 'txt' ? (l.dw ?? l.w) + (bigNumbers ? numbersOn(l) * NUMBER_ROOM_EM : 0) : 0), [bigNumbers]);
  const pageEm = useMemo(() => lines.reduce((m, l) => Math.max(m, drawnEm(l)), 0) || REFERENCE_EM, [lines, drawnEm]);
  const fs = Math.max(10, Math.min(textWidth / (pageEm * 1.02), lineH / MIN_PITCH));
  const words = tints.words ?? null;
  // The coloured layer stays with «التسميع»'s words (Mohamed, build 186: «لما اجي اسمع بتختفي علامات التجويد»):
  // followed, read and noted words keep their letters' colours; the notes stay a line under the word. The word
  // being read is drawn in plain ink on its amber while it is current (islamic-reviewer: the colours lost
  // contrast on the amber). A veiled word shows nothing.
  const colors = tints.tajweed ?? null;
  const withRuns = !!colors;
  const tokenLines = useMemo(() => lines.map((l) => (l.k === 'txt' ? tokensOf(l.d ?? l.p, withRuns ? l.j : undefined) : [])), [lines, withRuns]);
  const wordsOfFn = words?.wordsOf;
  // Whether the page's first ayah begins on it (its first line is a sura header, or the ayah before ends on the page before).
  // PAGE_STARTS holds each page's first ayah, so in the Hafs data this is always true and no page starts
  // mid-ayah (Quran review, 18 Dec). The count-back branch in wordIndexes is for data where one does.
  const firstStarts = useMemo(() => {
    const firstText = lines.find((l) => l.k === 'txt');
    const firstG = firstText && firstText.k === 'txt' ? (firstText.p[0]?.[0] ?? -1) : -1;
    return lines[0]?.k !== 'txt' || PAGE_STARTS[page - 1] === firstG;
  }, [lines, page]);
  const idx = useMemo(() => (wordsOfFn ? wordIndexes(tokenLines, wordsOfFn, firstStarts) : null), [tokenLines, wordsOfFn, firstStarts]);
  // «تجويد الكلمة»: each ayah's words on the page, in order, and where each token is among them.
  const longPress = colors && onWordLong && !words ? onWordLong : null;
  const ayahWords = useMemo(() => {
    if (!longPress) return null;
    const byG = new Map<number, Token[]>();
    const at: (number | null)[][] = tokenLines.map((line) =>
      line.map((t) => {
        if (!HAS_LETTER.test(t.text)) return null;
        const list = byG.get(t.g) ?? [];
        byG.set(t.g, list);
        list.push(t);
        return list.length - 1;
      }),
    );
    return { byG, at };
  }, [tokenLines, longPress]);

  const tint = (g: number) =>
    tints.playing === g
      ? c.play
      : tints.selected === g || (tints.range && g >= tints.range[0] && g <= tints.range[1])
        ? c.hl
        : tints.found === g
          ? c.found
          : tints.marks?.has(g)
          ? c.mark
          : undefined;

  const body = (
        <View style={[styles.body, opening && styles.opening, plain && styles.plainBody]}>
          {lines.map((l, i) => {
            if (l.k === 'sura')
              return (
                <View key={i} style={[styles.line, { height: lineH, paddingHorizontal: padX }]}>
                  {plain ? <PlainSuraHeader text={l.t} c={c} height={lineH} info={suraInfo(l.s, suraAyas)} font={font} /> : <SuraHeader text={l.t} c={c} height={lineH} info={suraInfo(l.s, suraAyas)} font={font} />}
                </View>
              );
            if (l.k === 'bsm')
              // Word by word, like the other lines (Mohamed, 17 Dec: «الرحيم» was missing at Al-Anfal).
              // As one Text the basmala could wrap when measured wider than the line (a font not ready yet,
              // the bold stroke), and the line's fixed height hid the wrapped word. A word can't wrap.
              return (
                <View key={i} testID="mushaf-basmala" style={[styles.line, styles.row, { height: lineH, paddingHorizontal: padX, justifyContent: 'center', gap: fs * 0.32 }]}>
                  {l.t.split(' ').map((w, j) => {
                    // The same room for overhanging marks as the ayah words (hamzat al-wasl, Warsh's saktah),
                    // and no numberOfLines: Android would put «…» on a word measured too narrow.
                    const room = markRoom(w);
                    return (
                      <View key={j} style={[styles.wordBox, { height: lineH, marginHorizontal: -room * MARK_ROOM_EM * fs }]}>
                        <QuranWordText
                          draw={{ word: w, lead: room, trail: room, bold, fontFamily: font ?? FONTS.mushaf, fontSize: fs, ink: c.ink }}
                          style={[styles.word, face, bold && styles.bold, { fontSize: fs, color: c.ink }]}
                        />
                      </View>
                    );
                  })}
                </View>
              );
            const tokens = tokenLines[i];
            const drawn = drawnEm(l);
            const lineFs = drawn * fs > textWidth * 0.98 ? (textWidth * 0.98) / drawn : fs;
            const centred = opening || l.w < pageEm * 0.5;
            return (
              <View
                key={i}
                style={[styles.line, styles.row, { height: lineH, paddingHorizontal: padX }, centred && { justifyContent: 'center', gap: fs * 0.32 }]}
              >
                {tokens.map((t, j) => {
                  const next = tokens[j + 1];
                  const room = markRoom(t.text);
                  // «التسميع»: the word's look; a lone mark goes with the word before it.
                  const wi = idx?.[i]?.[j] ?? null;
                  const prevWi = j > 0 ? (idx?.[i]?.[j - 1] ?? null) : null;
                  const look = words ? (wi !== null ? words.look(t.g, wi) : prevWi !== null && tokens[j - 1].g === t.g ? words.look(t.g, prevWi) : 'plain') : 'plain';
                  const nextWi = next ? (idx?.[i]?.[j + 1] ?? null) : null;
                  // The veil runs on across an ayah's end when the next word is hidden too (its tint stops at the
                  // word's own width, so a gap left bare would show as a slit in the veil).
                  // A lone mark after a word takes that word's look (as above).
                  const nextLook = words && next ? (nextWi !== null ? words.look(next.g, nextWi) : next.g === t.g ? look : 'plain') : 'plain';
                  const nextHidden = nextLook === 'hidden';
                  const hidden = look === 'hidden';
                  const marked = look === 'different' || look === 'notHeard' || look === 'pron';
                  const added = !!words && wi !== null && words.addedBefore(t.g, wi);
                  const tasmeeBg = words ? (hidden ? words.colors.veil : look === 'current' ? words.colors.current : look === 'notHeard' ? words.colors.markBg : undefined) : undefined;
                  const bg = tasmeeBg ?? (words ? undefined : tint(t.g));
                  const gapBg = words ? (hidden && nextHidden ? words.colors.veil : undefined) : next && next.g === t.g ? bg : undefined;
                  const onPress = words ? () => (wi !== null && (marked || added) ? words.onWord(t.g, wi) : undefined) : () => (colors ? onAyah(t.g, ayahWordsOn(lines, t.g)) : onAyah(t.g));
                  const wordAt = ayahWords?.at[i]?.[j] ?? null;
                  const onLongPress = longPress && ayahWords && wordAt !== null ? () => longPress(t.g, ayahWords.byG.get(t.g) ?? [], wordAt) : undefined;
                  // A noted word that carries its ayah's end sign (word + no-break space + ۝n): drawn in two pieces.
                  const signAt = (look === 'different' || look === 'pron') && words ? t.text.indexOf('\u00A0\u06DD') : -1;
                  const tail = signAt > 0 ? { word: t.text.slice(0, signAt), sign: t.text.slice(signAt) } : null;
                  // A larger ayah number's room is its sign and one more no-break space, of which the box gives
                  // NUMBER_CUT_EM back at its end (the left: the medallion stands at the room's right end).
                  const cut = bigNumbers && bigNumber(t.text, FONTS.mushaf) ? NUMBER_CUT_EM * lineFs : 0;
                  return [
                    // The box is the line's height; the word inside keeps the font's full height.
                    <View key={`w${j}`} style={[styles.wordBox, { height: lineH, marginHorizontal: -room * MARK_ROOM_EM * lineFs }, cut ? { marginEnd: -room * MARK_ROOM_EM * lineFs - cut } : null]}>
                      {/*
                        The tint covers the word's own width only, not the mark room the box reaches into its
                        neighbours with (Mohamed, 18 Dec: «الحروف ساعات بتبقى مختفية… داخلة في بعضها»). Painted on
                        the whole box, the veil or the amber of a word lay over the marks and letter ends of the word
                        drawn before it, the box after being on top. The gap between tinted words is the space's own.
                      */}
                      {bg ? <View pointerEvents="none" testID={words ? `tint-${t.g}-${wi ?? 'x'}` : undefined} style={[styles.tint, { backgroundColor: bg, left: room * MARK_ROOM_EM * lineFs, right: room * MARK_ROOM_EM * lineFs }]} /> : null}
                      {/*
                        A note on a word (Islamic review, 18 Dec: no dots or dashes on or around the Quran's words,
                        which read as letter dots and harakat): a different word, a solid line at the foot of the
                        line; a pronunciation note, a thinner, lighter solid line; a word not heard, a tint behind
                        it only (above). All slate blue.
                      */}
                      {(look === 'different' || look === 'pron') && words && !tail ? (
                        <View
                          pointerEvents="none"
                          style={[
                            styles.underline,
                            look === 'pron' && styles.underlineLight,
                            { borderColor: words.colors.mark, left: room * MARK_ROOM_EM * lineFs, right: room * MARK_ROOM_EM * lineFs, bottom: lineH * 0.02 },
                          ]}
                        />
                      ) : null}
                      {/* Something added before the word: a small triangle at the foot of the gap, touching no letter (never an upright stroke, which reads as an alif). */}
                      {added && words ? <View pointerEvents="none" style={[styles.addedMark, { borderBottomColor: words.colors.mark, right: room * MARK_ROOM_EM * lineFs - 5, bottom: 0 }]} /> : null}
                      {tail && words ? (
                        // The last word of an ayah with a note: the line goes under the word only, not
                        // under the end-of-ayah sign joined to it (18 Dec). Same text, in two pieces.
                        <View style={[styles.splitWord, { height: lineH }]}>
                          <View style={styles.splitPiece}>
                            <View
                              pointerEvents="none"
                              style={[styles.underline, look === 'pron' && styles.underlineLight, { borderColor: words.colors.mark, left: 0, right: room * MARK_ROOM_EM * lineFs, bottom: lineH * 0.02 }]}
                            />
                            <QuranWordText
                              testID={wi !== null && (marked || added) ? `tasmee-word-${t.g}-${wi}` : j === 0 || tokens[j - 1].g !== t.g ? `ayah-${t.g}` : undefined}
                              accessibilityLabel={j === 0 || tokens[j - 1].g !== t.g ? ayahLabel(t.g) : undefined}
                              onPress={onPress}
                              suppressHighlighting
                              draw={{ word: tail.word, lead: room, trail: 0, runs: colors && t.runs ? t.runs.filter(([s]) => s < tail.word.length) : null, colors, bold, fontFamily: font ?? FONTS.mushaf, fontSize: lineFs, ink: c.ink, number: c.number }}
                              style={[styles.word, styles.splitText, face, bold && styles.bold, { fontSize: lineFs, color: c.ink }]}
                            />
                          </View>
                          <View style={styles.splitPiece}>
                            <QuranWordText
                              onPress={onPress}
                              suppressHighlighting
                              numberOfLines={1}
                              boxStyle={bigNumbers ? { width: signEm(room) * lineFs } : undefined}
                              draw={{ word: tail.sign, lead: 0, trail: room, bold, fontFamily: font ?? FONTS.mushaf, fontSize: lineFs, ink: c.ink, number: c.number }}
                              style={[styles.word, styles.splitText, face, bold && styles.bold, { fontSize: lineFs, color: c.ink }]}
                            />
                          </View>
                        </View>
                      ) : (
                        <QuranWordText
                          testID={words && wi !== null && (marked || added) ? `tasmee-word-${t.g}-${wi}` : j === 0 || tokens[j - 1].g !== t.g ? `ayah-${t.g}` : undefined}
                          accessibilityLabel={j === 0 || tokens[j - 1].g !== t.g ? ayahLabel(t.g) : undefined}
                          accessibilityElementsHidden={hidden}
                          importantForAccessibility={hidden ? 'no-hide-descendants' : undefined}
                          onPress={onPress}
                          onLongPress={onLongPress}
                          suppressHighlighting
                          // A hidden word is drawn at no opacity rather than in a transparent colour: on the phone
                          // (Galaxy S24 Ultra, Android 17) the transparent colour did not always take, and the veiled
                          // words showed through (Mohamed's page 106, 18 Dec).
                          style={[styles.word, face, bold && styles.bold, { fontSize: lineFs, color: c.ink }, hidden && styles.hiddenWord]}
                          boxStyle={hidden ? styles.hiddenWord : undefined}
                          draw={{
                            word: t.text,
                            lead: room,
                            trail: room,
                            runs: colors && t.runs && !hidden && look !== 'current' ? t.runs : null,
                            colors,
                            bold,
                            fontFamily: font ?? FONTS.mushaf,
                            fontSize: lineFs,
                            ink: c.ink,
                            number: c.number,
                          }}
                        />
                      )}
                    </View>,
                    next && !centred ? <View key={`s${j}`} style={[styles.space, gapBg && { backgroundColor: gapBg }]} /> : null,
                  ];
                })}
              </View>
            );
          })}
        </View>
  );
  return (
    <View style={{ width, height }}>
      {plain ? (
        <View testID={`mushaf-page-${page}`} style={[styles.plainPage, { backgroundColor: c.page }]}>
          {body}
        </View>
      ) : (
        <MushafFrame page={page} c={c} testID={`mushaf-page-${page}`}>
          {body}
        </MushafFrame>
      )}
    </View>
  );
});

const styles = StyleSheet.create({
  body: { flex: 1, paddingVertical: 6 },
  plainBody: { paddingVertical: PLAIN_INSET_Y },
  plainPage: { flex: 1 },
  opening: { justifyContent: 'center' },
  line: { alignItems: 'center', justifyContent: 'center' },
  // The mushaf runs right to left whatever the interface language.
  row: { flexDirection: 'row', direction: 'rtl', justifyContent: 'space-between' },
  bold: { fontWeight: '700' },
  word: { fontFamily: FONTS.mushaf, writingDirection: 'rtl', includeFontPadding: false, textAlignVertical: 'center' },
  // Words above the gaps (zIndex), so a tinted gap never covers a mark reaching into it; the word
  // overflows its box above and below (a closer pitch than the font's height).
  wordBox: { justifyContent: 'center', overflow: 'visible', zIndex: 1 },
  splitWord: { flexDirection: 'row', direction: 'rtl', alignItems: 'stretch' },
  splitPiece: { justifyContent: 'center' },
  splitText: { textAlign: 'center' },
  // Full line height, so a tinted ayah reads as one band with no light notches between its words.
  space: { flexGrow: 1, alignSelf: 'stretch', minWidth: 2 },
  tint: { position: 'absolute', top: 0, bottom: 0 },
  hiddenWord: { opacity: 0 },
  underline: { position: 'absolute', borderBottomWidth: 2 },
  underlineLight: { borderBottomWidth: 1.25, opacity: 0.6 },
  addedMark: { position: 'absolute', width: 0, height: 0, borderLeftWidth: 5, borderRightWidth: 5, borderBottomWidth: 6, borderLeftColor: 'transparent', borderRightColor: 'transparent' },
});
