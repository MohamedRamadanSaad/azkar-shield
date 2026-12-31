/**
 * One chapter of رياض الصالحين: its number and title, the verses that open it, then each
 * hadith in its own card (the words the site sets off in the accent colour, the narrator's
 * joining words lighter, «وفي رواية» kept with its hadith) followed by its «غريب الحديث» and
 * «هداية الحديث», as the book has them. Verses show in the Madinah mushaf's text and font.
 * The header holds the favourite star, the reader's note, the text size and listening to the
 * chapter. Opening a chapter makes it «أكمل من حيث توقفت».
 *
 * Arabic shows the Arabic pages. Other languages show the site's English pages, with the
 * Arabic of each hadith above its translation.
 */
import * as Clipboard from 'expo-clipboard';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Pressable, ScrollView, Share, StyleSheet, Text, TextInput, View, type ScrollViewInstance } from 'react-native';
import { RIYADH_TOC } from '../../data/riyadhToc';
import { riyadhTitle, riyadhUrdu } from '../../data/riyadhI18n';
import { hadithData } from '../hadithData';
import { riyadhPage } from '../../data/riyadhLoad';
import {
  bareTitle,
  blockText,
  pageHadiths,
  placeAt,
  plain,
  RIYADH_FONT_MAX,
  RIYADH_FONT_MIN,
  setNote,
  toggleIn,
  withoutNumber,
  type RiyadhBlock,
  type RiyadhSpan,
} from '../../domain/riyadh';
import { onRiyadhAudio, playRiyadhAudio, resumeRiyadhAudio, stopRiyadhAudio, type RiyadhAudioState } from '../../services/riyadhAudio';
import { useApp } from '../../state/AppState';
import { BottomSheet } from '../components/BottomSheet';
import { Chevron } from '../components/Chevron';
import { HisnBadge } from '../components/HisnBadge';
import { Icon, type IconName } from '../components/Icon';
import { deferral } from '../deferred';
import { FONTS, MIN_TOUCH, nastaliq, softCard, type Tokens } from '../theme';
import { useUi } from '../useUi';
import { RIYADH_STAR } from './RiyadhScreen';
import { listSep } from '../../i18n/format';

interface Props {
  page: number;
  /** A hadith (book number) to bring into view, from the search or the favourites. */
  hadith?: number;
  /** How far under that hadith's top (or the page's) to land: «أكمل من حيث توقفت». */
  y?: number;
  onOpen: (page: number) => void;
}

const INDEX = new Map(RIYADH_TOC.map((e, i) => [e.p, i]));

function Spans({ spans, c, testID, base, size, latin = false }: { spans: readonly RiyadhSpan[]; c: Tokens; testID: string; base: object; size: number; latin?: boolean }) {
  const verse = c.mode === 'dark' ? '#5EEAD4' : '#0F766E';
  return (
    <Text testID={testID} style={[base, { color: c.ink, fontSize: size, lineHeight: Math.round(size * 1.85) }]}>
      {spans.map((s, i) =>
        typeof s === 'string' ? (
          s
        ) : (
          <Text
            key={i}
            style={
              s[0] === 'n'
                ? { color: c.accent }
                : s[0] === 'm'
                  ? { color: verse, fontFamily: FONTS.mushaf }
                  : s[0] === 'v'
                    ? latin
                      ? { color: verse, fontStyle: 'italic' as const }
                      : { color: verse, fontFamily: FONTS.quran }
                    : s[0] === 'b'
                      ? { fontFamily: latin ? FONTS.semibold : FONTS.bold }
                      : s[0] === 'r'
                    ? { color: c.muted, fontSize: Math.round(size * 0.8) }
                    : { color: c.muted }
            }
          >
            {s[1]}
          </Text>
        ),
      )}
    </Text>
  );
}

/** Wraps each run of text items (not hadith cards) in one white card. */
function inCards(items: readonly ReactNode[], isCard: readonly boolean[], c: Tokens): ReactNode[] {
  const out: ReactNode[] = [];
  let run: ReactNode[] = [];
  const flush = (k: number) => {
    if (run.some((x) => x !== null)) out.push(<View key={`t${k}`} testID="riyadh-text-card" style={[softCard(c, 20), styles.textCard]}>{run}</View>);
    run = [];
  };
  items.forEach((el, k) => {
    if (isCard[k]) {
      flush(k);
      out.push(el);
    } else run.push(el);
  });
  flush(items.length);
  return out;
}

/** The cards on the first draw of a long chapter (the longest has 410 parts), and how many more come with each frame. */
export const FIRST_CARDS = 10;
const MORE_CARDS = 16;

/** How many of `count` to draw now: the first screens with the tap, the rest right after, some a frame. All at once when not `on`. */
export function useGrowing(count: number, of: number, on: boolean): number {
  const all = !on || !deferral.on;
  const [drawn, setDrawn] = useState({ of, n: FIRST_CARDS });
  const n = drawn.of === of ? drawn.n : FIRST_CARDS;
  const more = !all && n < count;
  useEffect(() => {
    if (!more) return undefined;
    const id = requestAnimationFrame(() => setDrawn({ of, n: n + MORE_CARDS }));
    return () => cancelAnimationFrame(id);
  }, [more, of, n]);
  return all ? count : n;
}

/** The scroll rests this long before the place is kept. */
export const PLACE_REST_MS = 900;

export function RiyadhChapterScreen({ page, hadith, y, onOpen }: Props) {
  const { settings, updateSettings } = useApp();
  const { t, f, tokens: c, rtl, lang } = useUi();
  const sep = listSep(lang);
  const r = settings.riyadh;
  const idx = INDEX.get(page) ?? 0;
  const entry = RIYADH_TOC[idx];
  const prev = idx > 0 ? RIYADH_TOC[idx - 1] : null;
  const next = idx < RIYADH_TOC.length - 1 ? RIYADH_TOC[idx + 1] : null;
  // Urdu reads the Arabic pages, with the Encyclopedia's Urdu under each hadith it has.
  const urdu = lang === 'ur';
  const arabicUi = lang === 'ar' || urdu;
  const titleOf = (e: (typeof RIYADH_TOC)[number]) => riyadhTitle(e, lang);
  const title = titleOf(entry);
  const ar = useMemo(() => riyadhPage(page, 'ar'), [page]);
  const shown = useMemo(() => (arabicUi ? ar : (riyadhPage(page, 'en') ?? ar)), [page, arabicUi, ar]);
  const arabicHadith = useMemo(() => new Map((ar ? pageHadiths(ar) : []).map(({ b, n }) => [n, b])), [ar]);
  // The book number of each hadith block shown, by the block itself.
  const numberOf = useMemo(() => new Map((shown ? pageHadiths(shown) : []).map(({ b, n }) => [b, n])), [shown]);
  const arNumberOf = useMemo(() => new Map((ar ? pageHadiths(ar) : []).map(({ b, n }) => [b, n])), [ar]);
  // «وفي رواية …» right after a hadith belongs to it: shown in its card, shared with it.
  const attach = (blocks: readonly RiyadhBlock[]) => {
    const m = new Map<RiyadhBlock, RiyadhBlock[]>();
    const taken = new Set<RiyadhBlock>();
    let last: RiyadhBlock | null = null;
    for (const b of blocks) {
      if (b[0] === 'q') last = b;
      else if (b[0] === 'p' && last && /^\s*(وفي رواي|وفي لفظ|In (?:another|a|one) (?:narration|version|wording))/i.test(blockText(b))) {
        m.set(last, [...(m.get(last) ?? []), b]);
        taken.add(b);
      } else last = null;
    }
    return { m, taken };
  };
  const arParts = useMemo(() => attach(ar?.b ?? []), [ar]);
  const arAttached = arParts.m;
  const shownParts = useMemo(() => (shown === ar ? arParts : attach(shown?.b ?? [])), [shown, ar, arParts]);
  // Hadiths the English pages lack: shown in Arabic, in their place, with a line saying so.
  const missing = useMemo(() => {
    if (arabicUi || !ar || shown === ar) return [];
    const have = new Set(numberOf.values());
    return pageHadiths(ar).filter((h) => !have.has(h.n));
  }, [arabicUi, ar, shown, numberOf]);
  const size = 18 + r.font * 2;
  const fav = r.favPages.includes(page);
  const [audio, setAudio] = useState<RiyadhAudioState>('idle');
  /** The button starts it, or goes on from where the phone's media controls paused it; otherwise it stops it. */
  const silent = audio === 'idle' || audio === 'error' || audio === 'paused';
  const [noteOpen, setNoteOpen] = useState(false);
  const [draft, setDraft] = useState('');
  const [copied, setCopied] = useState<number | null>(null);
  const scroll = useRef<ScrollViewInstance>(null);
  // Where each hadith's card begins: in the page, or in the group that holds it, whose own place is kept beside.
  const cardAt = useRef(new Map<number, { y: number; group?: number }>());
  const groupAt = useRef(new Map<number, number>());
  const topOf = (n: number): number | undefined => {
    const at = cardAt.current.get(n);
    if (!at) return undefined;
    if (at.group === undefined) return at.y;
    const g = groupAt.current.get(at.group);
    return g === undefined ? undefined : g + at.y;
  };
  /** The reader moved the page: nothing brings it back to the hadith it opened at. */
  const moved = useRef(false);
  const land = () => {
    if (moved.current || (hadith === undefined && y === undefined)) return;
    const top = hadith === undefined ? 0 : topOf(hadith);
    if (top !== undefined) scroll.current?.scrollTo({ y: Math.max(0, top + (y ?? -8)), animated: false });
  };
  const place = useRef<{ y: number; timer: ReturnType<typeof setTimeout> | null }>({ y: 0, timer: null });
  const keepPlace = () => {
    if (!place.current.timer) return;
    clearTimeout(place.current.timer);
    place.current.timer = null;
    const tops = new Map([...cardAt.current.keys()].map((n) => [n, topOf(n) ?? 0]));
    const at = placeAt(tops, place.current.y);
    updateSettings((s) => (s.riyadh.last === page && s.riyadh.at?.h === at.h && s.riyadh.at.y === at.y ? s : { ...s, riyadh: { ...s.riyadh, last: page, at } }));
  };
  const note = r.notes[String(page)] ?? '';

  useEffect(() => {
    if (r.last !== page || hadith !== undefined) updateSettings((s) => ({ ...s, riyadh: { ...s.riyadh, last: page, at: hadith === undefined ? null : { h: hadith, y: y ?? 0 } } }));
    return () => keepPlace();
  }, [page]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    onRiyadhAudio(setAudio);
    return () => {
      onRiyadhAudio(null);
      stopRiyadhAudio();
    };
  }, []);

  const setFont = (d: number) => updateSettings((s) => ({ ...s, riyadh: { ...s.riyadh, font: Math.max(RIYADH_FONT_MIN, Math.min(RIYADH_FONT_MAX, s.riyadh.font + d)) } }));
  const toggleHadith = (n: number) => updateSettings((s) => ({ ...s, riyadh: { ...s.riyadh, favHadiths: toggleIn(s.riyadh.favHadiths, n) } }));
  const marked = (n: number | undefined) => r.mark !== null && r.mark.p === page && r.mark.h === n;
  const toggleMark = (n: number) => updateSettings((s) => ({ ...s, riyadh: { ...s.riyadh, mark: s.riyadh.mark?.p === page && s.riyadh.mark.h === n ? null : { p: page, h: n } } }));
  // The hadith's words without the site's number (the badge's number goes in the reference),
  // any «وفي رواية» after it, its translation as the card shows it (31 Dec: only the Arabic was
  // copied), and where it is from.
  const words = (b: RiyadhBlock, extra: readonly RiyadhBlock[]) => [plain(withoutNumber(b.slice(1) as RiyadhSpan[])), ...extra.map((x) => blockText(x))].join('\n');
  const hadithMessage = (b: RiyadhBlock, extra: readonly RiyadhBlock[], n: number | undefined, translated?: string) =>
    [words(b, extra), translated].filter(Boolean).join('\n\n') +
    `\n\n${t.riyadh.shareRef(f.num(n ?? 0), bareTitle(entry.t))}`;
  const shareHadith = (...it: Parameters<typeof hadithMessage>) => Share.share({ message: hadithMessage(...it) }).catch(() => undefined);
  const copyHadith = (b: RiyadhBlock, extra: readonly RiyadhBlock[], n: number, translated?: string) => {
    Clipboard.setStringAsync(hadithMessage(b, extra, n, translated))
      .then(() => setCopied(n))
      .catch(() => undefined);
  };

  const action = (icon: IconName, label: string, onPress: () => void, testID: string, on = false, disabled = false) => (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: on, disabled }}
      disabled={disabled}
      onPress={onPress}
      style={[styles.small, { backgroundColor: c.bg, opacity: disabled ? 0.4 : 1 }]}
    >
      <Icon name={icon} size={18} color={!on ? c.muted : icon === 'bookmark' ? c.accent : RIYADH_STAR} fill={!on ? 'none' : icon === 'bookmark' ? c.accent : icon === 'star' ? RIYADH_STAR : 'none'} />
    </Pressable>
  );

  const hadithCard = (b: RiyadhBlock, key: number, extra: readonly RiyadhBlock[] = [], arabicOnly = false, group?: number) => {
    const num = arabicOnly ? arNumberOf.get(b) : numberOf.get(b);
    const arabic = num !== undefined ? arabicHadith.get(num) : undefined;
    const favH = num !== undefined && r.favHadiths.includes(num);
    const source = arabicUi || arabicOnly ? b : (arabic ?? b);
    const ur = urdu && num !== undefined ? hadithData(lang).tr?.hadiths[riyadhUrdu(num) ?? 0]?.text : undefined;
    const sourceExtra = arabicUi || arabicOnly ? extra : (arabic ? (arAttached.get(arabic) ?? []) : extra);
    const translated = ur ?? (source === b ? undefined : words(b, extra));
    return (
      <View
        key={key}
        testID={num !== undefined ? `riyadh-hadith-${num}` : undefined}
        onLayout={(e) => {
          if (num === undefined) return;
          cardAt.current.set(num, { y: e.nativeEvent.layout.y, group });
          if (num === hadith) land();
        }}
        style={[styles.card, { backgroundColor: c.card, borderColor: num === hadith && y === undefined ? c.accent : c.line }]}
      >
        <View style={styles.cardHead}>
          {num !== undefined ? (
            <View style={[styles.num, { backgroundColor: c.accentSoft }]}>
              <Text accessibilityLabel={t.riyadh.hadithNo(f.num(num))} style={[styles.numText, { color: c.ink }]}>
                {f.num(num)}
              </Text>
            </View>
          ) : null}
          <View style={styles.flex} />
          {num !== undefined ? action('star', favH ? t.riyadh.hadithFavRemove(f.num(num)) : t.riyadh.hadithFavAdd(f.num(num)), () => toggleHadith(num), `riyadh-hstar-${num}`, favH) : null}
          {num !== undefined ? action('bookmark', marked(num) ? t.riyadh.markRemove(f.num(num)) : t.riyadh.markAdd(f.num(num)), () => toggleMark(num), `riyadh-mark-${num}`, marked(num)) : null}
          {action('copy', copied === num ? t.riyadh.copied : t.riyadh.copy, () => copyHadith(source, sourceExtra, num ?? 0, translated), `riyadh-copy-${num ?? key}`)}
          {action('share', t.riyadh.share, () => shareHadith(source, sourceExtra, num, translated), `riyadh-share-${num ?? key}`)}
        </View>
        {marked(num) ? <Text testID={`riyadh-mark-here-${num}`} style={[styles.copied, { color: c.accent }]}>{t.riyadh.markHere}</Text> : null}
        {!arabicUi && !arabicOnly && arabic ? <Spans spans={withoutNumber(arabic.slice(1) as RiyadhSpan[])} c={c} testID={`riyadh-arabic-q-${num}`} base={styles.hadith} size={size} /> : null}
        {!arabicUi && !arabicOnly && arabic
          ? (arAttached.get(arabic) ?? []).map((x, j) => <Spans key={`a${j}`} spans={x.slice(1) as RiyadhSpan[]} c={c} testID={`riyadh-arabic-qx-${num}-${j}`} base={styles.hadith} size={size - 2} />)
          : null}
        <Spans
          spans={withoutNumber(b.slice(1) as RiyadhSpan[])}
          c={c}
          testID={arabicUi || arabicOnly ? `riyadh-arabic-qt-${num ?? key}` : `riyadh-qt-${num ?? key}`}
          base={arabicUi || arabicOnly ? styles.hadith : [styles.para, arabic ? styles.translated : null]}
          size={arabicUi || arabicOnly ? size : size - 3}
          latin={!arabicUi && !arabicOnly}
        />
        {extra.map((x, j) => (
          <Spans
            key={j}
            spans={x.slice(1) as RiyadhSpan[]}
            c={c}
            testID={arabicUi || arabicOnly ? `riyadh-arabic-qx-${num ?? key}-${j}` : `riyadh-qx-${num ?? key}-${j}`}
            base={arabicUi || arabicOnly ? styles.hadith : styles.para}
            size={arabicUi || arabicOnly ? size - 2 : size - 3}
            latin={!arabicUi && !arabicOnly}
          />
        ))}
        {ur ? <Text testID={`riyadh-qt-${num}`} style={[styles.para, styles.translated, { color: c.ink }, nastaliq(lang, size - 4)]}>{ur}</Text> : null}
        {(arabicOnly || (urdu && !ur)) && t.riyadh.noTranslation ? <Text style={[styles.noTr, { color: c.muted }]}>{t.riyadh.noTranslation}</Text> : null}
        {copied === num ? <Text style={[styles.copied, { color: c.accent }]}>{t.riyadh.copied}</Text> : null}
      </View>
    );
  };

  // Made once for what it shows, not at every letter of a note: React then leaves the cards already drawn as they are.
  const cards = useMemo(() => {
    const blocks = shown?.b ?? [];
    const placed = new Set<number>();
    const isArabicContent = shown === ar;
    return inCards(blocks.map((b, i) => {
    const kind = b[0];
    const spans = b.slice(1) as RiyadhSpan[];
    const tid = (k: string) => (isArabicContent ? `riyadh-arabic-${k}-${i}` : `riyadh-${k}-${i}`);
    if (kind === 't' || shownParts.taken.has(b)) return null;
    if (kind === 'q') {
      const n = numberOf.get(b) ?? 0;
      const before = missing.filter((h) => h.n < n && !placed.has(h.n));
      before.forEach((h) => placed.add(h.n));
      return (
        <View key={i} onLayout={(e) => {
            groupAt.current.set(i, e.nativeEvent.layout.y);
            if (hadith !== undefined && cardAt.current.get(hadith)?.group === i) land();
          }} style={styles.group}>
          {before.map((h) => hadithCard(h.b, -h.n, arAttached.get(h.b) ?? [], true, i))}
          {hadithCard(b, i, shownParts.m.get(b) ?? [], false, i)}
        </View>
      );
    }
    if (kind === 'k')
      return (
        <View key={i} style={[styles.bookBanner, { borderColor: c.accent }]}>
          <Text testID={tid('book')} style={[styles.bookText, { color: c.accent }]}>
            {plain(spans)}
          </Text>
        </View>
      );
    if (kind === 'h')
      return (
        <Text key={i} testID={tid('h')} style={[styles.heading, { color: c.ink }]}>
          {plain(spans)}
        </Text>
      );
    if (kind === 's')
      return (
        <View key={i} style={styles.sectionRow}>
          <View style={[styles.sectionDot, { backgroundColor: c.accent }]} />
          <Text testID={tid('s')} style={[styles.section, { color: c.accent }]}>
            {plain(spans)}
          </Text>
        </View>
      );
    return <Spans key={i} spans={spans} c={c} testID={tid('p')} base={isArabicContent ? styles.paraAr : styles.para} size={size - 2} latin={!isArabicContent} />;
  }).concat(...(() => {
    // Hadiths the text did not place come last, then the source line.
    const rest = missing.filter((h) => !placed.has(h.n)).map((h) => hadithCard(h.b, -h.n, arAttached.get(h.b) ?? [], true));
    return [...rest, <Text key="source" style={[styles.sourceLine, { color: c.muted }]}>{t.riyadh.source}</Text>];
  })()), blocks.map((b) => b[0] === 'q').concat(Array.from({ length: missing.filter((h) => !placed.has(h.n)).length }, () => true), [false]), c);
  }, [shown, ar, missing, shownParts, arAttached, numberOf, arNumberOf, arabicHadith, c, t, f, lang, size, copied, r.favHadiths, r.mark, hadith, entry]); // eslint-disable-line react-hooks/exhaustive-deps
  const limit = useGrowing(cards.length, page, hadith === undefined && y === undefined);

  return (
    <View style={styles.root}>
      <ScrollView
        ref={scroll}
        key={page}
        testID="riyadh-chapter"
        contentContainerStyle={styles.list}
        keyboardShouldPersistTaps="handled"
        onContentSizeChange={land}
        onScrollBeginDrag={() => {
          moved.current = true;
        }}
        scrollEventThrottle={100}
        onScroll={(e) => {
          place.current.y = e.nativeEvent.contentOffset.y;
          if (place.current.timer) clearTimeout(place.current.timer);
          place.current.timer = setTimeout(keepPlace, PLACE_REST_MS);
        }}
      >
        <View style={styles.head}>
          {entry.n !== undefined ? <HisnBadge label={f.num(entry.n)} size={48} fill={c.accent} stroke={c.accent} ink={c.onAccent} /> : null}
          <View style={styles.headText}>
            <Text testID={arabicUi && !urdu ? 'riyadh-arabic-chapter-title' : 'riyadh-chapter-title'} style={[styles.title, { color: c.ink }]}>
              {title}
            </Text>
            {entry.n !== undefined ? (
              <Text style={[styles.meta, { color: c.muted }]}>
                {t.riyadh.chapterOf(f.num(entry.n), f.num(372))}
                {entry.h ? sep + t.riyadh.hadithRange(f.num(entry.h[0]), f.num(entry.h[1])) : ''}
              </Text>
            ) : null}
          </View>
        </View>
        <View style={styles.tools}>
          {entry.n !== undefined
            ? action('star', fav ? t.riyadh.favRemove(title) : t.riyadh.favAdd(title), () => updateSettings((s) => ({ ...s, riyadh: { ...s.riyadh, favPages: toggleIn(s.riyadh.favPages, page) } })), 'riyadh-chapter-star', fav)
            : null}
          <Pressable
            testID="riyadh-note"
            accessibilityRole="button"
            accessibilityLabel={t.riyadh.noteTitle(title)}
            onPress={() => {
              setDraft(note);
              setNoteOpen(true);
            }}
            style={[styles.small, { backgroundColor: note ? c.accentSoft : c.bg }]}
          >
            <Icon name="file" size={18} color={note ? c.accent : c.muted} />
          </Pressable>
          {action('textSmaller', t.riyadh.fontDown, () => setFont(-1), 'riyadh-smaller', false, r.font <= RIYADH_FONT_MIN)}
          {action('textLarger', t.riyadh.fontUp, () => setFont(1), 'riyadh-larger', false, r.font >= RIYADH_FONT_MAX)}
          <View style={styles.flex} />
          {ar?.a ? (
            <Pressable
              testID="riyadh-listen"
              accessibilityRole="button"
              accessibilityLabel={silent ? `${t.riyadh.listen}${sep}${t.riyadh.audioBy}` : t.riyadh.pause}
              onPress={() => (audio === 'paused' ? resumeRiyadhAudio() : silent ? void playRiyadhAudio(ar.a!, { title, artist: `${t.riyadh.title}${sep}${t.riyadh.audioBy}` }) : stopRiyadhAudio())}
              style={[styles.listen, { backgroundColor: silent ? c.accent : c.accentSoft }]}
            >
              <Icon name={silent ? 'play' : 'power'} size={16} color={silent ? c.onAccent : c.accent} />
              <Text style={[styles.listenText, { color: silent ? c.onAccent : c.accent }]}>
                {audio === 'loading' ? t.riyadh.loading : audio === 'playing' ? t.riyadh.pause : t.riyadh.listen}
              </Text>
            </Pressable>
          ) : null}
        </View>
          {ar?.a ? <Text style={[styles.audioError, { color: c.muted }]}>{audio === 'error' ? t.riyadh.audioFailed : t.riyadh.audioBy}</Text> : null}
        {(!arabicUi || urdu) && t.riyadh.translation ? (
          <View style={[styles.notice, { backgroundColor: c.accentSoft }]}>
            <Icon name="globe" size={16} color={c.accent} />
            <Text style={[styles.noticeText, { color: c.ink }]}>{t.riyadh.translation}</Text>
          </View>
        ) : null}
        {note ? (
          <Pressable testID="riyadh-note-shown" accessibilityLabel={t.riyadh.note} accessibilityRole="button" onPress={() => { setDraft(note); setNoteOpen(true); }} style={[styles.notice, { backgroundColor: c.accentSoft }]}>
            <Icon name="file" size={16} color={c.accent} />
            <View style={styles.noteCol}>
              <Text style={[styles.noticeText, { color: c.ink, fontFamily: FONTS.bold }]}>{t.riyadh.noteLabel}</Text>
              <Text testID="riyadh-arabic-note-text" style={[styles.noticeText, { color: c.ink, writingDirection: 'auto' }]}>
                {note}
              </Text>
            </View>
          </Pressable>
        ) : null}
        {/* Every run of text between the hadith cards sits in a white card of its own, never on the
            pattern (Mohamed, 17 Dec: «أي كتابة خلفيتها بيضاء»). */}
        {cards.slice(0, limit)}
      </ScrollView>

      <View style={[styles.nav, { borderTopColor: c.line }]}>
        {prev ? (
          <Pressable testID="riyadh-prev" accessibilityRole="button" accessibilityLabel={t.riyadh.prev(titleOf(prev))} onPress={() => onOpen(prev.p)} style={[styles.navBtn, { backgroundColor: c.card }]}>
            <Chevron direction={rtl ? 'right' : 'left'} color={c.ink} size={16} />
            <Text testID="riyadh-prev-text" style={[styles.navText, { color: c.ink }]}>
              {prev.n !== undefined ? t.riyadh.chapterNo(f.num(prev.n)) : t.riyadh.intro}
            </Text>
          </Pressable>
        ) : (
          <View style={styles.flex} />
        )}
        {next ? (
          <Pressable testID="riyadh-next" accessibilityRole="button" accessibilityLabel={t.riyadh.next(titleOf(next))} onPress={() => onOpen(next.p)} style={[styles.navBtn, styles.navEnd, { backgroundColor: c.card }]}>
            <Text testID="riyadh-next-text" style={[styles.navText, { color: c.ink }]}>
              {next.n !== undefined ? t.riyadh.chapterNo(f.num(next.n)) : t.riyadh.intro}
            </Text>
            <Chevron direction={rtl ? 'left' : 'right'} color={c.ink} size={16} />
          </Pressable>
        ) : (
          <View style={styles.flex} />
        )}
      </View>

      <BottomSheet visible={noteOpen} onClose={() => setNoteOpen(false)} background={c.card} rtl={rtl} testID="riyadh-note-sheet">
        <Text style={[styles.sheetTitle, { color: c.ink }]}>{t.riyadh.noteTitle(title)}</Text>
        <TextInput
          testID="riyadh-note-input"
          value={draft}
          onChangeText={setDraft}
          multiline
          placeholder={t.riyadh.notePlaceholder}
          placeholderTextColor={c.muted}
          accessibilityLabel={t.riyadh.notePlaceholder}
          style={[styles.noteInput, { color: c.ink, borderColor: c.line, backgroundColor: c.bg }]}
        />
        <View style={styles.sheetRow}>
          {note ? (
            <Pressable
              testID="riyadh-note-delete"
              accessibilityRole="button"
              onPress={() => {
                updateSettings((s) => ({ ...s, riyadh: { ...s.riyadh, notes: setNote(s.riyadh.notes, page, '') } }));
                setNoteOpen(false);
              }}
              style={[styles.sheetBtn, { borderColor: c.line }]}
            >
              <Text style={[styles.sheetBtnText, { color: c.ink }]}>{t.riyadh.deleteNote}</Text>
            </Pressable>
          ) : null}
          <View style={styles.flex} />
          <Pressable testID="riyadh-note-cancel" accessibilityRole="button" onPress={() => setNoteOpen(false)} style={[styles.sheetBtn, { borderColor: c.line }]}>
            <Text style={[styles.sheetBtnText, { color: c.ink }]}>{t.riyadh.cancel}</Text>
          </Pressable>
          <Pressable
            testID="riyadh-note-save"
            accessibilityRole="button"
            onPress={() => {
              updateSettings((s) => ({ ...s, riyadh: { ...s.riyadh, notes: setNote(s.riyadh.notes, page, draft) } }));
              setNoteOpen(false);
            }}
            style={[styles.sheetBtn, { backgroundColor: c.accent, borderColor: c.accent }]}
          >
            <Text style={[styles.sheetBtnText, { color: c.onAccent }]}>{t.riyadh.save}</Text>
          </Pressable>
        </View>
      </BottomSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  textCard: { padding: 16, gap: 12 },
  root: { flex: 1 },
  flex: { flex: 1 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingTop: 12 },
  headText: { flex: 1, minWidth: 0, gap: 2 },
  title: { fontFamily: FONTS.bold, fontSize: 18, lineHeight: 28 },
  meta: { fontFamily: FONTS.medium, fontSize: 12, lineHeight: 18 },
  tools: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6 },
  small: { width: MIN_TOUCH, height: MIN_TOUCH, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  listen: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: MIN_TOUCH, paddingHorizontal: 14, borderRadius: 999 },
  listenText: { fontFamily: FONTS.bold, fontSize: 13 },
  audioError: { fontFamily: FONTS.regular, fontSize: 12 },
  list: { paddingHorizontal: 16, paddingBottom: 20, gap: 10 },
  notice: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, padding: 12, borderRadius: 14 },
  noticeText: { flex: 1, fontFamily: FONTS.regular, fontSize: 13, lineHeight: 21 },
  noTr: { fontFamily: FONTS.regular, fontSize: 12, lineHeight: 18 },
  group: { gap: 10 },
  noteCol: { flex: 1, gap: 2 },
  card: { borderRadius: 18, borderWidth: 1.5, padding: 14, gap: 10 },
  cardHead: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  num: { minWidth: 40, height: 32, paddingHorizontal: 10, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  numText: { fontFamily: FONTS.bold, fontSize: 13 },
  hadith: { fontFamily: FONTS.quran, writingDirection: 'rtl' },
  para: { fontFamily: FONTS.regular, writingDirection: 'auto' },
  paraAr: { fontFamily: FONTS.regular, writingDirection: 'rtl' },
  translated: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 8 },
  copied: { fontFamily: FONTS.semibold, fontSize: 12 },
  bookBanner: { borderWidth: 1.5, borderRadius: 14, paddingVertical: 10, paddingHorizontal: 12, alignItems: 'center' },
  bookText: { fontFamily: FONTS.bold, fontSize: 17, lineHeight: 28, textAlign: 'center' },
  heading: { fontFamily: FONTS.bold, fontSize: 16, lineHeight: 26, textAlign: 'center' },
  sectionRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 4 },
  sectionDot: { width: 6, height: 18, borderRadius: 3 },
  section: { flex: 1, fontFamily: FONTS.bold, fontSize: 15, lineHeight: 24 },
  sourceLine: { fontFamily: FONTS.regular, fontSize: 12, lineHeight: 18, marginTop: 8 },
  nav: { flexDirection: 'row', gap: 8, paddingHorizontal: 16, paddingVertical: 8, borderTopWidth: StyleSheet.hairlineWidth },
  navBtn: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: MIN_TOUCH, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 14 },
  navEnd: { justifyContent: 'flex-end' },
  navText: { flexShrink: 1, fontFamily: FONTS.semibold, fontSize: 12, lineHeight: 18 },
  sheetTitle: { fontFamily: FONTS.bold, fontSize: 16, lineHeight: 26 },
  noteInput: { minHeight: 140, maxHeight: 280, borderWidth: 1, borderRadius: 14, padding: 12, fontFamily: FONTS.regular, fontSize: 15, lineHeight: 24, textAlignVertical: 'top' },
  sheetRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8 },
  sheetBtn: { minHeight: MIN_TOUCH, paddingHorizontal: 16, borderRadius: 14, borderWidth: 1.5, justifyContent: 'center' },
  sheetBtnText: { fontFamily: FONTS.bold, fontSize: 14 },
});
