/**
 * The mushaf screen, shared by «القرآن الكريم» and «ورد الختمة»: the Complex's
 * pages (swiped like a book or stacked), an ayah menu on tap (tafsir, mark,
 * note, listen from here, copy, share), recitation ayah by ayah with the
 * recited ayah lit and the page turned with it, and, in wird mode, the
 * «قرأت ورد اليوم» bar.
 *
 * The open page (and the wird bookmark) are saved when the screen closes, not
 * on every swipe: each settings change re-plans the notifications.
 */
import { recordReading } from '../../domain/readingHistory';
import * as Clipboard from 'expo-clipboard';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { tajweedColors, tajweedKey } from '../../domain/tajweed';
import { ActivityIndicator, Pressable, ScrollView, Share, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';
import { PAGE_STARTS, SURAS, TAJWEED_UNMATCHED } from '../../data/quranMeta';
import { chooseReciter, MUSHAF_LOOKS, PAUSE_STEPS, planOf, reciterOrder, reciterStyle, SHEET_TABS, type ListenSettings, type MushafLook } from '../../domain/quranSettings';
import { onPreview, stopPreview, togglePreview } from '../../services/reciterPreview';
import { RIWAYAT, riwayaPage, withRiwayaPage, type RiwayaId } from '../../domain/riwayat';
import type { Settings } from '../../domain/types';
import { isReady, loadRiwayaFont, riwayaSource, riwayaSuras } from '../../services/riwayaPacks';
import { RiwayaSheet } from '../components/RiwayaSheet';
import { ayahPlace } from '../../domain/ayahPick';
import { toggleMark } from '../../domain/quranNotes';
import { afterDone, MAX_COUNT, restart, sessionOf, STOP_AT, type Recitation, type StopAt } from '../../domain/recitations';
import { applyRead, juzOf, pageOf, refOf, TOTAL_AYAHS, type Portion } from '../../domain/wird';
import { fmt } from '../../i18n/format';
import { listenController, type ListenState } from '../../services/quranListen';
import { clearSaved, savedBytes } from '../../services/recitationCache';
import type { AyahText } from '../../services/quranText';
import { useApp } from '../../state/AppState';
import { AyahSheet } from '../components/AyahSheet';
import { WordTajweedSheet } from '../components/WordTajweedSheet';
import type { SheetWord } from '../../domain/wordTajweed';
import { QuranSearchSheet } from '../components/QuranSearch';
import { BottomSheet } from '../components/BottomSheet';
import { Chevron } from '../components/Chevron';
import { Icon, type IconName } from '../components/Icon';
import { QuranStarIcon } from '../components/ColorIcons';
import { sectionColor } from '../components/ColorTile';
import { isRightPage, mushafColors, PageSide, PlainPageFoot, type MushafColors } from '../mushaf/mushafArt';
import { MushafView } from '../mushaf/MushafView';
import { wholeAyah, type AyahWord } from '../mushaf/MushafPage';
import { QuranWords, tajweedColoursDrawn } from '../mushaf/QuranWord';
import { useTasmee } from '../mushaf/useTasmee';
import { ARABIC_TEXT, ayahMark, suraName } from '../quranUi';
import { FONTS, MIN_TOUCH, RADIUS } from '../theme';
import { useUi } from '../useUi';
import { useScreenSize } from '../useScreen';

interface Props {
  /** Page to open (1–604); `at` wins when given. */
  readonly page?: number;
  /** Ayah to open at. */
  readonly at?: number;
  /** Mark the ayah opened at (from «اختيار آية محددة») until another ayah is tapped. */
  readonly mark?: boolean;
  /** Today's wird portion: shows «قرأت ورد اليوم» and keeps the plan's bookmark. */
  readonly portion?: Portion;
  readonly onBack: () => void;
  /** The index (suras, juz, marks); absent in wird mode. */
  readonly onIndex?: () => void;
  /** Tells the app shell to hide (true) or show its tab bar, for full-screen reading. */
  readonly onFull?: (full: boolean) => void;
  /** A saved recitation to play as the screen opens (its id), and whether to start it over. */
  readonly recite?: { readonly id: string; readonly fromStart?: boolean };
  /** Opens with the recitation sheet up, from the top of the page («المصحف المعلّم» on the home page). */
  readonly listen?: boolean;
  /** Opens «التسميع» from this ayah (the home card of a sura in progress). */
  readonly tasmee?: number;
}

const arNum = (n: number) => fmt('ar').num(n);
/** The juz at the top of the page, and the next one when it starts further down the page. */
const juzSpan = (page: number): [number, number?] => {
  const a = juzOf(PAGE_STARTS[page - 1]);
  const b = juzOf((page < PAGE_STARTS.length ? PAGE_STARTS[page] : TOTAL_AYAHS) - 1);
  return b !== a ? [a, b] : [a];
};
const lastOfSura = (g: number) => {
  const s = SURAS[refOf(g).sura - 1];
  return s.start + s.ayas - 1;
};

/** Another riwaya shows no highlights: the marks, selection and recitation are kept by Hafs's ayahs. */
const NO_TINTS = { selected: null, playing: null, marks: new Set<number>(), range: null, found: null };

/** Saves the page left: Hafs's in quran.page, another riwaya's in its own place. */
function savePage(s: Settings, riwaya: RiwayaId, page: number): Settings {
  if (riwaya === 'hafs') return s.quran.page === page ? s : { ...s, quran: { ...s.quran, page } };
  if (s.quran.riwayat.pages[riwaya] === page) return s;
  return { ...s, quran: { ...s.quran, riwayat: withRiwayaPage({ ...s.quran.riwayat, current: riwaya }, page) } };
}

/** Sura and ayah of the g-th ayah, by a riwaya's own sura counts. */
export function refIn(ayas: readonly number[], g: number): { sura: number; aya: number } {
  let left = g;
  for (let i = 0; i < ayas.length; i++) {
    if (left < ayas[i]) return { sura: i + 1, aya: left + 1 };
    left -= ayas[i];
  }
  return { sura: ayas.length, aya: ayas[ayas.length - 1] ?? 1 };
}

export function MushafScreen({ page: openPage, at, mark, portion, onBack, onIndex, recite, listen: openWithListen, tasmee: openTasmeeAt, onFull }: Props) {
  const { settings, updateSettings, quran, wirdDayNow } = useApp();
  const { t, tokens, rtl, lang, f } = useUi();
  const q = settings.quran;
  const [night, setNight] = useState(q.night || tokens.mode === 'dark');
  const [white, setWhite] = useState(q.white);
  const [view, setView] = useState(q.view);
  const [look, setLook] = useState<MushafLook>(q.look);
  const [bold, setBold] = useState(q.bold);
  // «المصحف بروايات متعددة» (design أ): free reading opens in the riwaya last read. The wird, listening
  // and a recitation stay in Hafs, whose numbering they use, with no way to switch. An ayah opened from
  // search, a juz or a bookmark opens in Hafs too, but the pill still switches (Mohamed, 18 Dec: «ساعات
  // يفتح وساعات لا»). A sura from the index opens in the riwaya last read: its first page is the same
  // page in all of them (checked on the five packs).
  const fixedHafs = !!portion || !!openWithListen || !!recite;
  const suraStart = at !== undefined && SURAS.some((s) => s.start === at);
  const [riwaya, setRiwaya] = useState<RiwayaId>(() =>
    fixedHafs || (at !== undefined && !suraStart) || !isReady(q.riwayat.current) ? 'hafs' : q.riwayat.current,
  );
  const [riwayaFont, setRiwayaFont] = useState<string | null>(null);
  const [riwayaAyas, setRiwayaAyas] = useState<number[] | null>(null);
  const [riwayaSheet, setRiwayaSheet] = useState(false);
  const [hafsOnly, setHafsOnly] = useState(false);
  const inHafs = riwaya === 'hafs';
  // «التجويد الملوّن»: Hafs only, and only where the colours can be drawn (Android 12 and later on Android).
  const tajweedHere = inHafs && tajweedColoursDrawn;
  const riwayaName = (id: RiwayaId) => t.quran.riwayat.of(t.quran.riwayat.names[id], t.quran.riwayat.imams[RIWAYAT.find((x) => x.id === id)?.imam ?? 'asim']);
  // Switching keeps the page of the riwaya left and opens the other where it was last read.
  const switchRiwaya = (id: RiwayaId, here = false) => {
    setRiwayaSheet(false);
    setHafsOnly(false);
    if (id === riwayaRef.current) return;
    const from = riwayaRef.current;
    const left = pageRef.current;
    updateSettings((s) => {
      const saved = savePage(s, from, left);
      return { ...saved, quran: { ...saved.quran, riwayat: { ...saved.quran.riwayat, current: id } } };
    });
    setSelected(null);
    setFound(null);
    setRiwaya(id);
    // «افتح هذه الصفحة برواية حفص» keeps the page in view, and so does a mushaf opened at a sura or an
    // ayah (the page the reader came for); otherwise the sheet opens each riwaya where it was left.
    const keep = here || at !== undefined;
    setPage(keep ? left : id === 'hafs' ? settings.quran.page : riwayaPage(settings.quran.riwayat, id, settings.quran.page));
  };
  const [page, setPage] = useState(at !== undefined ? pageOf(at) : (openPage ?? riwayaPage(q.riwayat, riwaya, q.page)));
  const noteShown = useRef(false);
  const riwayaRef = useRef(riwaya);
  riwayaRef.current = riwaya;
  useEffect(() => {
    if (riwaya === 'hafs') return undefined;
    let live = true;
    setRiwayaFont(null);
    setRiwayaAyas(null);
    Promise.all([loadRiwayaFont(riwaya), riwayaSuras(riwaya)])
      .then(([family, ayas]) => {
        if (!live) return;
        setRiwayaFont(family);
        setRiwayaAyas(ayas);
      })
      .catch(() => live && setRiwaya('hafs'));
    return () => {
      live = false;
    };
  }, [riwaya]);
  const [goTo, setGoTo] = useState<{ page: number; at: number } | null>(null);
  const [selected, setSelected] = useState<AyahText | null>(null);
  // The words of the ayah the menu is on, with their tajweed runs, as the page gave them (the colours on).
  const [menuWords, setMenuWords] = useState<{ g: number; words: readonly AyahWord[] } | null>(null);
  const [found, setFound] = useState<number | null>(mark && at !== undefined ? at : null);
  const [sheet, setSheet] = useState<{ ayah: AyahText; note: boolean } | null>(null);
  const [options, setOptions] = useState(false);
  const [searching, setSearching] = useState(false);
  const [full, setFull] = useState(false);
  // «التجويد الملوّن» (Mohamed, 18 Dec: shown or hidden from the page itself; تجريبي, off by default).
  const [tajweedOn, setTajweedOn] = useState(q.tajweed);
  const [tajweedKeyOpen, setTajweedKeyOpen] = useState(q.tajweedKey);
  useEffect(() => {
    onFull?.(full);
  }, [full]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => onFull?.(false), []); // eslint-disable-line react-hooks/exhaustive-deps
  const [listenFrom, setListenFrom] = useState<number | null>(null);
  const [listenTo, setListenTo] = useState<number | null>(null);
  /** Picking the recitation's ayahs on the page: first tap the first ayah, then (for a range) the last. */
  const [pick, setPick] = useState<{ readonly first: number | null } | null>(null);
  const listenFromBefore = useRef<number | null>(null);
  const openListen = (from: number) => {
    setListenTo(lastOfSura(from));
    setListenFrom(from);
  };
  useEffect(() => {
    if (openWithListen) openListen(PAGE_STARTS[page - 1]);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const [listen, setListen] = useState<ListenState>(() => listenController().state());
  const [copied, setCopied] = useState(false);
  const c: MushafColors = mushafColors(look, night, white);
  const plan = settings.wird.plan;

  // Recitation: follow the recited ayah, and stop when the screen closes.
  useEffect(() => listenController().subscribe(setListen), []);
  // Stops with the screen unless the recitation plays on in the background.
  useEffect(
    () => () => {
      if (!listenController().state().active) return;
      if (!backgroundRef.current) listenController().stop();
    },
    [],
  );
  const playing = listen.active ? (listen.step?.g ?? null) : null;
  const backgroundRef = useRef(q.listen.background);
  backgroundRef.current = settings.quran.listen.background;
  const followRef = useRef(q.listen.follow);
  followRef.current = q.listen.follow;
  const pageRef = useRef(page);
  pageRef.current = page;
  // Turn the page only when the recitation moves on to another ayah while it plays: never when
  // the screen opens (the reader chose where to open it) and never while it is paused, so the
  // reader can go to another sura without being pulled back.
  const lastRecited = useRef(playing);
  useEffect(() => {
    const before = lastRecited.current;
    lastRecited.current = playing;
    if (playing === null || playing === before || !listen.playing || !followRef.current) return;
    const p = pageOf(playing);
    if (p !== pageRef.current) setGoTo({ page: p, at: Date.now() });
  }, [playing, listen.playing]);

  // The reading's start goes to «القراءات السابقة» once, when the screen opens.
  useEffect(() => {
    const g = at ?? PAGE_STARTS[page - 1];
    updateSettings((s) => ({ ...s, quran: { ...s.quran, history: recordReading(s.quran.history, g, Date.now()) } }));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // The page is saved as it turns (the app may be swiped away before the screen closes:
  // Mohamed found «أكمل القراءة» stuck on an old page, 5 Dec) and once more on close.
  useEffect(() => {
    updateSettings((s) => savePage(s, riwayaRef.current, page));
  }, [page]); // eslint-disable-line react-hooks/exhaustive-deps
  const seen = useRef<number | null>(null);
  useEffect(
    () => () => {
      const last = pageRef.current;
      const g = seen.current;
      updateSettings((s) => {
        let next = savePage(s, riwayaRef.current, last);
        if (portion && g !== null && next.wird.plan && next.wird.plan.bookmark !== g)
          next = {
            ...next,
            wird: { ...next.wird, plan: { ...next.wird.plan, bookmark: g } },
          };
        return next;
      });
    },
    [], // eslint-disable-line react-hooks/exhaustive-deps
  );
  const onPage = useCallback(
    (p: number) => {
      setPage(p);
      if (portion) seen.current = Math.min(Math.max(PAGE_STARTS[p - 1], portion.from), portion.to);
    },
    [portion],
  );

  // «التسميع» (design أ): on the page itself; Hafs only.
  const tasmee = useTasmee({
    page,
    c,
    night,
    inHafs,
    portion,
    goToPage: (p: number) => {
      onPage(p);
      setGoTo({ page: p, at: Date.now() });
    },
    openHafs: () => switchRiwaya('hafs', true),
  });
  const openTasmee = (at?: number) => {
    setSelected(null);
    // The microphone and a recitation playing at once would hear the recitation.
    if (listenController().state().active) listenController().stop();
    tasmee.open(at);
  };
  useEffect(() => {
    if (openTasmeeAt !== undefined) openTasmee(openTasmeeAt);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const marks = useMemo(() => new Set(settings.quranMarks), [settings.quranMarks]);
  const pickRange = pick?.first != null ? ([pick.first, pick.first] as const) : null;
  // The layer shows in Hafs only. Its key, hint and word sheet stay away while «التسميع» runs, but the colours
  // stay on the words (Mohamed, build 186: «حروف التجويد تختفي» when a tasmee started).
  const showTajweed = tajweedOn && tajweedHere && !tasmee.active;
  const tajweedPalette = useMemo(() => (tajweedOn && tajweedHere ? tajweedColors(night) : null), [tajweedOn, tajweedHere, night]);
  const tints = useMemo(() => ({ selected: selected?.g ?? null, playing, marks, range: pickRange, found, words: tasmee.words, tajweed: tajweedPalette }), [selected, playing, marks, pickRange?.[0], found, tasmee.words, tajweedPalette]); // eslint-disable-line react-hooks/exhaustive-deps
  const toggleTajweed = (v: boolean) => {
    setTajweedOn(v);
    setQuran({ tajweed: v });
  };
  // The ayah menu names the rules marked in its ayah while the layer is on.
  const [ayahRules, setAyahRules] = useState<{ g: number; rules: number[] } | null>(null);
  useEffect(() => {
    if (!selected || !showTajweed) return;
    let live = true;
    quran.tajweed(selected.g).then((rules) => live && setAyahRules({ g: selected.g, rules }));
    return () => {
      live = false;
    };
  }, [selected?.g, showTajweed, quran]); // eslint-disable-line react-hooks/exhaustive-deps
  // «تجويد الكلمة» (design أ, 19 Dec): a long press on a word, while the colours are on, opens its sheet.
  const [wordSheet, setWordSheet] = useState<{ g: number; list: readonly SheetWord[]; at: number; from: number; count: 1 | 2 } | null>(null);
  const [wordCounts, setWordCounts] = useState<{ g: number; counts: (readonly [number, number])[] } | null>(null);
  const onWordLong = useCallback(
    (g: number, list: readonly SheetWord[], at: number) => {
      setWordSheet({ g, list, at, from: at, count: 1 });
      if (!settings.quran.tajweedHint) updateSettings((x) => ({ ...x, quran: { ...x.quran, tajweedHint: true } }));
    },
    [settings.quran.tajweedHint, updateSettings],
  );
  useEffect(() => {
    if (!wordSheet) return;
    let live = true;
    quran.tajweedCounts(wordSheet.g).then((counts) => live && setWordCounts({ g: wordSheet.g, counts }));
    return () => {
      live = false;
    };
  }, [wordSheet?.g, quran]); // eslint-disable-line react-hooks/exhaustive-deps
  const pickRef = useRef(pick);
  pickRef.current = pick;
  const scopeRef = useRef(q.listen.scope);
  scopeRef.current = settings.quran.listen.scope;
  const onAyah = useCallback(
    (g: number, words?: readonly AyahWord[]) => {
      setFound(null);
      setMenuWords(words ? { g, words } : null);
      // The tafsir, notes and recitation use Hafs's ayahs: another riwaya shows a gentle note.
      // Shown once per visit on an ayah, so reading is not interrupted at every touch.
      if (riwayaRef.current !== 'hafs') {
        if (!noteShown.current) setHafsOnly(true);
        noteShown.current = true;
        return;
      }
      const pk = pickRef.current;
      if (pk) {
        // Like choosing dates: the first tap is the first ayah, the second the last.
        if (scopeRef.current === 'range' && pk.first === null) return setPick({ first: g });
        const a = pk.first ?? g;
        setPick(null);
        setListenTo(Math.max(a, g));
        setListenFrom(Math.min(a, g));
        return;
      }
      quran
        .ayahs([g])
        .then((r) => r[0] && setSelected(r[0]))
        .catch(() => undefined);
    },
    [quran],
  );
  const ayahLabel = useCallback(
    (g: number) => {
      // Another riwaya numbers its ayahs by its own count.
      const r = riwayaAyas ? refIn(riwayaAyas, g) : refOf(g);
      return t.wird.sheet.title(suraName(r.sura, lang), r.aya);
    },
    [t, lang, riwayaAyas],
  );
  const pageNumber = useCallback((n: number) => arNum(n), []);
  const sideLabel = useCallback((n: number) => (isRightPage(n) ? t.quran.right : t.quran.left), [t]);
  const quarterLabel = useCallback((n: number) => {
    const at = ayahPlace(PAGE_STARTS[n - 1]);
    return t.quran.quarterMark(at.hizb, at.rub);
  }, [t]);
  // «التجويد الملوّن»'s button under the page, beside the mic (Mohamed, 18 Dec: «تحت الصفحة»), only where it
  // leaves the page number's foot clear. The foot is measured, not guessed: its widest form in this look and
  // language (the longest quarter labels), drawn unseen; its texts don't scale with the system font.
  const [wrapW, setWrapW] = useState(0);
  const [footW, setFootW] = useState<Record<number, number>>({});
  const widestFeet = useMemo(() => {
    const all = Array.from({ length: PAGE_STARTS.length }, (_, i) => i + 1);
    return all.sort((a, b) => (quarterLabel(b) + sideLabel(b)).length - (quarterLabel(a) + sideLabel(a)).length).slice(0, 3);
  }, [quarterLabel, sideLabel]);
  const footMax = widestFeet.every((n) => footW[n] !== undefined) ? Math.max(...widestFeet.map((n) => footW[n])) : null;
  const tajweedRoom = footMax !== null && wrapW > 0 && (wrapW - footMax) / 2 >= TAJWEED_BTN_END + 6;

  const first = refOf(PAGE_STARTS[page - 1]);
  const setQuran = (patch: Partial<typeof q>) => updateSettings((s) => ({ ...s, quran: { ...s.quran, ...patch } }));
  const setListenSettings = (patch: Partial<ListenSettings>) =>
    updateSettings((s) => ({
      ...s,
      quran: { ...s.quran, listen: { ...s.quran.listen, ...patch } },
    }));

  const startListening = (from: number, to: number | null) => {
    const l = settings.quran.listen;
    listenController().start(planOf(from, to, l), l.reciter, l.pause, {
      keep: l.keep,
      background: l.background,
      title: ayahLabel,
      artist: t.quran.listen.reciters[l.reciter] ?? '',
    });
    setListenFrom(null);
  };

  // --- Saved recitations («تلاوات») ---
  const shortRef = useCallback((g: number) => `${suraName(refOf(g).sura, lang)} ${f.num(refOf(g).aya)}`, [lang, f]);
  const rangeText = (a: number, b: number) => t.quran.rec.range(shortRef(a), refOf(a).sura === refOf(b).sura ? f.num(refOf(b).aya) : shortRef(b));
  const [saving, setSaving] = useState<{ from: number; to: number } | null>(null);
  const [finished, setFinished] = useState<{
    r: Recitation;
    from: number;
    to: number;
  } | null>(null);
  const playRecitation = (r: Recitation, again = false) => {
    const sess = again && finished ? { from: finished.from, to: finished.to } : sessionOf(r);
    const l = settings.quran.listen;
    listenController().start(
      planOf(sess.from, sess.to, {
        ...l,
        scope: 'range',
        reciter: r.reciter,
        repeatAyah: r.repeatAyah,
        repeatRange: r.repeatRange,
        pause: r.pause,
      }),
      r.reciter,
      r.pause,
      {
        keep: l.keep,
        background: l.background,
        title: ayahLabel,
        artist: t.quran.listen.reciters[r.reciter] ?? '',
        // Only a recitation heard to its end moves where the next one starts; a repeat does not.
        onDone: () => {
          if (!again)
            updateSettings((st) => ({
              ...st,
              quran: {
                ...st.quran,
                recitations: st.quran.recitations.map((x) => (x.id === r.id ? afterDone(x, sess, wirdDayNow()) : x)),
              },
            }));
          setFinished({ r, from: sess.from, to: sess.to });
        },
      },
    );
    setFinished(null);
    if (pageOf(sess.from) !== pageRef.current) setGoTo({ page: pageOf(sess.from), at: Date.now() });
    // The recitation's reciter and settings become the recitation settings too, so the sheet shows
    // what is playing and the next listen starts the same way (Mohamed, 15 Dec 17:50: «تيجي زي ما هي»).
    const cur = settings.quran.listen;
    if (cur.reciter !== r.reciter || cur.repeatAyah !== r.repeatAyah || cur.repeatRange !== r.repeatRange || cur.pause !== r.pause)
      setListenSettings({ ...chooseReciter(cur, r.reciter), repeatAyah: r.repeatAyah, repeatRange: r.repeatRange, pause: r.pause });
  };
  useEffect(() => {
    if (!recite) return;
    const r = settings.quran.recitations.find((x) => x.id === recite.id);
    if (!r) return;
    const use = recite.fromStart ? restart(r) : r;
    if (recite.fromStart)
      updateSettings((st) => ({
        ...st,
        quran: {
          ...st.quran,
          recitations: st.quran.recitations.map((x) => (x.id === r.id ? use : x)),
        },
      }));
    playRecitation(use);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const saveRecitation = (rec: Recitation) => {
    updateSettings((st) => ({
      ...st,
      quran: { ...st.quran, recitations: [...st.quran.recitations, rec] },
    }));
    setSaving(null);
  };

  const plain = selected ? `${selected.text}${ayahMark(selected.aya)}\n[${ayahLabel(selected.g)}]` : '';
  const done = !!portion && !!plan && plan.read >= portion.to;
  const markRead = () => {
    if (!portion) return;
    const day = wirdDayNow();
    seen.current = null; // applyRead moves the bookmark to the end of the portion
    updateSettings((s) => ({ ...s, wird: applyRead(s.wird, portion, day) }));
    onBack();
  };

  // The header holds up to five buttons beside the sura's name. On narrow phones (and with a larger
  // system font) the name had about 46 dp at 320 and was cut (6 Dec): the buttons get smaller and
  // closer, the subtitle drops the juz, and the two lines shrink to fit rather than wrap.
  const { width: screenW, fontScale } = useScreenSize();
  // The riwaya is a small button beside the listen button (Mohamed, 15 Dec), not a row over the page.
  // It costs the title room, so on narrow phones the buttons are smaller and closer, the chip
  // drops its arrow, and the title is the sura's name without «سورة».
  const headBtns = onIndex ? 5 : 4;
  const hb = screenW < 340 ? 34 : screenW < 400 ? 38 : MIN_TOUCH;
  const hGap = screenW < 400 ? 2 : 6;
  const chipW = screenW < 360 ? 52 : 64;
  const titleRoom = screenW - 24 - headBtns * hb - chipW - (headBtns + 1) * hGap;
  const compactSub = titleRoom < 150 * Math.min(fontScale, 1.3);
  const plainTitle = titleRoom < 130;
  const btn = [styles.hBtn, { backgroundColor: c.chip, width: hb, height: hb }];
  return (
    <View testID="mushaf-screen" style={[styles.root, { backgroundColor: c.bg }]}>
      {full ? null : (
        <View style={[styles.header, { gap: hGap }]}>
          <Pressable testID="mushaf-back" accessibilityRole="button" accessibilityLabel={t.common.back} onPress={onBack} style={btn}>
            <Chevron direction={rtl ? 'right' : 'left'} color={c.ink} />
          </Pressable>
          <View style={styles.headText}>
            <Text testID="mushaf-sura" accessibilityLabel={lang === 'ar' ? t.quran.suraName(suraName(first.sura, lang)) : undefined} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6} maxFontSizeMultiplier={1.15} style={[styles.hTitle, { color: c.ink }]}>
              {lang === 'ar' && !plainTitle ? t.quran.suraName(suraName(first.sura, lang)) : suraName(first.sura, lang)}
            </Text>
            <Text testID="mushaf-head-sub" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75} maxFontSizeMultiplier={1.15} style={[styles.hSub, { color: c.muted }]}>
              {compactSub || !inHafs ? t.wird.reader.page(page) : t.quran.pageJuz(page, ...juzSpan(page))}
            </Text>
          </View>
          {onIndex ? (
            <Pressable testID="mushaf-index" accessibilityRole="button" accessibilityLabel={t.quran.index} onPress={onIndex} style={btn}>
              {/* Mohamed, 20 Dec: the index button carries the «القرآن الكريم» star, as the tab bar does. */}
              <QuranStarIcon size={24} color={c.ink} />
            </Pressable>
          ) : null}
          <Pressable testID="mushaf-search" accessibilityRole="button" accessibilityLabel={t.quran.searchAyat} onPress={() => (inHafs ? setSearching(true) : setHafsOnly(true))} style={btn}>
            <Icon name="search" size={19} color={c.ink} />
          </Pressable>
          {fixedHafs ? (
            // The wird and search results read Hafs: said plainly, without a way to switch here.
            <View testID="riwaya-label" accessible accessibilityLabel={riwayaName('hafs')} style={[styles.riwayaChip, { height: hb, maxWidth: chipW, backgroundColor: c.chip }]}>
              <Text numberOfLines={1} maxFontSizeMultiplier={1.15} style={[styles.riwayaChipText, { color: c.muted }]}>
                {t.quran.riwayat.names.hafs}
              </Text>
            </View>
          ) : (
            <Pressable
              testID="riwaya-chip"
              accessibilityRole="button"
              accessibilityLabel={t.quran.riwayat.chipA11y(riwayaName(riwaya))}
              onPress={() => setRiwayaSheet(true)}
              style={[styles.riwayaChip, { height: hb, maxWidth: chipW, backgroundColor: inHafs ? c.chip : c.green }]}
            >
              <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6} maxFontSizeMultiplier={1.15} style={[styles.riwayaChipText, { color: inHafs ? c.ink : c.onGreen }]}>
                {t.quran.riwayat.names[riwaya]}
              </Text>
              {/* No arrow in the narrow chip of a 320 wide phone: «Warsch» did not fit beside it at 130%, even at 60%. */}
              {chipW > 60 ? <Icon name="down" size={12} color={inHafs ? c.muted : c.onGreen} /> : null}
            </Pressable>
          )}
          <Pressable testID="mushaf-listen" accessibilityRole="button" accessibilityLabel={t.quran.listen.title} onPress={() => (inHafs ? openListen(PAGE_STARTS[page - 1]) : setHafsOnly(true))} style={btn}>
            <Headphones color={c.ink} />
          </Pressable>
          <Pressable testID="mushaf-options" accessibilityRole="button" accessibilityLabel={t.quran.view} onPress={() => setOptions(true)} style={btn}>
            <Icon name="settings" size={19} color={sectionColor('settings', c.ink)} strokeWidth={2.1} />
          </Pressable>
        </View>
      )}

      {pick ? (
        <View testID="pick-banner" style={[styles.pickBar, { backgroundColor: c.green }]}>
          <Text testID="pick-hint" style={[styles.pickText, { color: c.onGreen }]}>
            {settings.quran.listen.scope !== 'range' ? t.quran.listen.pickOne : pick.first === null ? t.quran.listen.pickFirst : t.quran.listen.pickLast}
          </Text>
          <Pressable
            testID="pick-cancel"
            accessibilityRole="button"
            onPress={() => {
              const back = pick.first ?? listenFromBefore.current;
              setPick(null);
              if (back !== null) openListen(back);
            }}
            style={styles.pickCancel}
          >
            <Text style={[styles.pickCancelText, { color: c.onGreen }]}>{t.quran.listen.pickCancel}</Text>
          </Pressable>
        </View>
      ) : null}

      <View testID="mushaf-view-wrap" style={styles.viewWrap} onLayout={(e) => setWrapW(e.nativeEvent.layout.width)}>
        {inHafs || riwayaFont ? (
        <MushafView
          key={riwaya}
          source={inHafs ? undefined : riwayaSource(riwaya)}
          font={riwayaFont ?? undefined}
          suraAyas={riwayaAyas ?? undefined}
          page={page}
          mode={view}
          look={look}
          bold={bold}
          c={c}
          tints={inHafs ? tints : NO_TINTS}
          onAyah={onAyah}
          onWordLong={showTajweed ? onWordLong : undefined}
          onPage={onPage}
          ayahLabel={ayahLabel}
          pageNumber={pageNumber}
          sideLabel={sideLabel}
          quarterLabel={inHafs ? quarterLabel : undefined}
          goTo={goTo}
        />
        ) : (
          <ActivityIndicator testID="riwaya-loading" style={styles.flex1} color={c.green} />
        )}
        {/* «التسميع»: under the page, on the other side of the page number (the header has no room left). */}
        <Pressable
          testID="mushaf-tasmee"
          accessibilityRole="button"
          accessibilityLabel={t.tasmee.title}
          onPress={() => openTasmee()}
          hitSlop={6}
          style={[styles.tasmeeEnter, { backgroundColor: tasmee.active ? c.green : c.chip }]}
        >
          <Icon name="mic" size={20} color={tasmee.active ? c.onGreen : c.ink} />
        </Pressable>
        {/* Full screen on and off: beside the page number, under the page (never over the text). */}
        <Pressable
          testID={full ? 'mushaf-full-exit' : 'mushaf-full'}
          accessibilityRole="button"
          accessibilityLabel={full ? t.quran.exitFull : t.quran.full}
          onPress={() => setFull(!full)}
          hitSlop={6}
          style={[styles.fullEnter, { backgroundColor: c.chip }]}
        >
          <FullGlyph color={c.ink} expand={!full} />
        </Pressable>
        {/* «التجويد الملوّن» shown or hidden from the page, beside the mic: only where the page number's foot stays clear. */}
        {tajweedRoom && tajweedHere && !tasmee.active && !full ? (
          <Pressable
            testID="mushaf-tajweed-button"
            accessibilityRole="switch"
            accessibilityState={{ checked: tajweedOn }}
            accessibilityLabel={`${t.quran.tajweed.title} (${t.quran.tajweed.experimental})`}
            onPress={() => toggleTajweed(!tajweedOn)}
            hitSlop={6}
            style={[styles.tajweedEnter, { backgroundColor: tajweedOn ? c.green : c.chip }]}
          >
            <Icon name="palette" size={20} color={tajweedOn ? c.onGreen : c.ink} />
          </Pressable>
        ) : null}
        {/*
          The colour key sits in the page's own foot, over the page-number pill (the number stays at its start), so
          the page keeps the height and line pitch it has without the layer (on a 320 wide phone at 130% the bar
          under the page brought the lines closer). Open: the key scrolls sideways; folded: the number, the
          «تجريبي» badge and the fold. ✕ hides the colours on every phone.
        */}
        {showTajweed && !full ? (
          <View
            testID="tajweed-key"
            style={[styles.keyBar, { backgroundColor: c.panel, borderColor: c.line, start: tajweedRoom ? TAJWEED_BTN_END + 6 : MIC_END + 6, end: MIC_END + 6 }]}
          >
            <Text allowFontScaling={false} style={[styles.keyNum, { color: c.green }]}>{pageNumber(page)}</Text>
            <Pressable
              testID="tajweed-key-toggle"
              accessibilityRole="button"
              accessibilityState={{ expanded: tajweedKeyOpen }}
              accessibilityLabel={tajweedKeyOpen ? t.quran.tajweed.keyClose : t.quran.tajweed.keyOpen}
              onPress={() => {
                setTajweedKeyOpen(!tajweedKeyOpen);
                setQuran({ tajweedKey: !tajweedKeyOpen });
              }}
              hitSlop={5}
              style={styles.keyFold}
            >
              <Icon name={tajweedKeyOpen ? 'chevronRight' : 'chevronLeft'} size={16} color={c.muted} />
            </Pressable>
            <Text maxFontSizeMultiplier={1.15} style={[styles.expBadge, styles.expInRow, { color: c.ink, backgroundColor: c.chip }]}>
              {t.quran.tajweed.experimental}
            </Text>
            {tajweedKeyOpen ? (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.flex1} contentContainerStyle={styles.keyRow}>
                {tajweedKey(night).map((e) => (
                  <View key={e.color} style={[styles.ruleChip, { backgroundColor: c.chip }]}>
                    <View style={[styles.keyDot, { backgroundColor: e.color }]} />
                    <Text maxFontSizeMultiplier={1.15} style={[styles.keyText, { color: c.ink }]}>
                      {e.rules.includes('silent') ? t.quran.tajweed.greyGroup : e.rules.map((r) => t.quran.tajweed.rules[r]).join(lang === 'ar' ? '، ' : ', ')}
                    </Text>
                  </View>
                ))}
              </ScrollView>
            ) : (
              // Folded: no title (the fold button says «إظهار مفتاح الألوان»), so it fits the narrowest phone.
              <View style={styles.flex1} />
            )}
            <Pressable
              testID="mushaf-tajweed"
              accessibilityRole="button"
              accessibilityLabel={t.quran.tajweed.hide}
              onPress={() => toggleTajweed(false)}
              hitSlop={7}
              style={[styles.keyHide, { backgroundColor: c.chip }]}
            >
              <Icon name="close" size={16} color={c.ink} />
            </Pressable>
          </View>
        ) : null}
        {/* The widest page-number feet of this look, drawn unseen to measure the room beside the mic. */}
        <View pointerEvents="none" importantForAccessibility="no-hide-descendants" accessibilityElementsHidden style={styles.measure}>
          {widestFeet.map((n) => (
            <View key={`${look}-${n}`} testID={`foot-measure-${n}`} style={styles.measureItem} onLayout={(e) => {
              const w = e.nativeEvent.layout.width;
              setFootW((f) => (f[n] === w ? f : { ...f, [n]: w }));
            }}>
              {look === 'plain' ? (
                <PlainPageFoot c={c} number={pageNumber(n)} quarter={quarterLabel(n)} side={sideLabel(n)} />
              ) : (
                <PageSide page={n} c={c} number={pageNumber(n)} side={sideLabel(n)} />
              )}
            </View>
          ))}
        </View>
      </View>

      {hafsOnly ? (
        <View testID="hafs-only" style={[styles.hafsNote, { backgroundColor: c.panel, borderColor: c.line }]}>
          <Text style={[styles.hafsNoteText, { color: c.ink }]}>{t.quran.riwayat.hafsOnly}</Text>
          <View style={styles.hafsNoteRow}>
            <Pressable testID="hafs-only-open" accessibilityRole="button" onPress={() => switchRiwaya('hafs', true)} style={[styles.hafsNoteBtn, { backgroundColor: c.green }]}>
              <Text style={[styles.hafsNoteBtnText, { color: c.onGreen }]}>{t.quran.riwayat.openInHafs}</Text>
            </Pressable>
            <Pressable testID="hafs-only-close" accessibilityRole="button" accessibilityLabel={t.more.close} onPress={() => setHafsOnly(false)} style={styles.hafsNoteClose}>
              <Icon name="close" size={18} color={c.muted} />
            </Pressable>
          </View>
        </View>
      ) : null}

      <WordTajweedSheet
        open={wordSheet ? { g: wordSheet.g, words: wordSheet.list.slice(wordSheet.from, wordSheet.from + wordSheet.count), next: wordSheet.list[wordSheet.from + wordSheet.count] } : null}
        c={c}
        dark={night}
        counts={wordSheet && wordCounts?.g === wordSheet.g ? wordCounts.counts : null}
        canPrev={!!wordSheet && wordSheet.count === 1 && wordSheet.from > 0}
        canNext={!!wordSheet && wordSheet.count === 1 && wordSheet.from + 1 < wordSheet.list.length}
        onAdd={(side) => setWordSheet((w) => (w ? { ...w, from: side === 'prev' ? w.from - 1 : w.from, count: 2 } : w))}
        onSingle={() => setWordSheet((w) => (w ? { ...w, from: w.at, count: 1 } : w))}
        onClose={() => setWordSheet(null)}
      />

      <RiwayaSheet
        visible={riwayaSheet}
        current={riwaya}
        c={{ card: c.card, ink: c.ink, muted: c.muted, line: c.line, green: c.green, onGreen: c.onGreen, chip: c.chip }}
        onChoose={switchRiwaya}
        onClose={() => setRiwayaSheet(false)}
      />

      {listen.active ? (
        <PlayerBar c={c} state={listen} label={listen.step ? ayahLabel(listen.step.g) : ''} onSettings={() => openListen(listen.step?.g ?? PAGE_STARTS[page - 1])} />
      ) : null}

      {portion && !full && !tasmee.active ? (
        <View style={[styles.wirdBar, { backgroundColor: c.panel, borderColor: c.line }]}>
          {done ? (
            <View style={styles.doneRow}>
              <Icon name="check" size={18} color={c.green} strokeWidth={2.4} />
              <Text style={[styles.doneText, { color: c.green }]}>{t.wird.doneToday}</Text>
            </View>
          ) : (
            <Pressable testID="reader-mark-read" accessibilityRole="button" onPress={markRead} style={[styles.markBtn, { backgroundColor: c.green }]}>
              <Text style={[styles.markText, { color: c.onGreen }]}>{t.wird.markRead}</Text>
            </Pressable>
          )}
        </View>
      ) : null}

      {tasmee.ui}

      {/* Ayah menu */}
      <BottomSheet visible={!!selected && !sheet} onClose={() => setSelected(null)} background={c.card} rtl={rtl} testID="ayah-menu">
        {selected ? (
          <>
            <Text style={[styles.menuTitle, { color: c.green }]}>{ayahLabel(selected.g)}</Text>
            <ScrollView style={styles.menuAyahBox} nestedScrollEnabled>
              {showTajweed && tajweedPalette && menuWords?.g === selected.g && wholeAyah(menuWords.words, selected.text) ? (
                // The ayah in its tajweed colours when the layer is on (Mohamed, 20 Dec), from the page's own words
                // and runs; drawn word by word as the page draws them. Plain when the page did not hold it all.
                <QuranWords
                  testID="ayah-menu-arabic"
                  accessibilityLabel={`${selected.text}${ayahMark(selected.aya)}`}
                  words={menuWords.words}
                  colors={tajweedPalette}
                  fontFamily={FONTS.mushaf}
                  fontSize={21}
                  ink={c.ink}
                  textStyle={[styles.menuAyah, ARABIC_TEXT]}
                  rowStyle={styles.menuAyahWords}
                />
              ) : (
                <Text testID="ayah-menu-arabic" accessibilityLanguage="ar" style={[styles.menuAyah, ARABIC_TEXT, { color: c.ink }]}>
                  {selected.text}
                  {ayahMark(selected.aya)}
                </Text>
              )}
              {showTajweed && ayahRules?.g === selected.g ? (
                // Under the ayah, inside its box (the menu keeps its height): one line that scrolls sideways.
                <ScrollView testID="ayah-tajweed" horizontal showsHorizontalScrollIndicator={false} style={[styles.ayahRules, { borderColor: c.line }]} contentContainerStyle={[styles.keyRow, styles.ayahRuleRow]}>
                  <Text maxFontSizeMultiplier={1.3} style={[styles.keyTitle, styles.expInRow, { color: c.green }]}>{t.quran.tajweed.inAyah}</Text>
                  <Text style={[styles.expBadge, styles.expInRow, { color: c.ink, backgroundColor: c.chip }]}>{t.quran.tajweed.experimental}</Text>
                  {ayahRules.rules.length ? (
                    tajweedKey(night, ayahRules.rules).map((e) => (
                      <View key={e.color} style={[styles.ruleChip, { backgroundColor: c.chip }]}>
                        <View style={[styles.keyDot, { backgroundColor: e.color }]} />
                        <Text style={[styles.keyText, { color: c.ink }]}>{e.rules.map((r) => t.quran.tajweed.rules[r]).join(lang === 'ar' ? '، ' : ', ')}</Text>
                      </View>
                    ))
                  ) : (
                    <Text style={[styles.keyText, styles.expInRow, { color: c.muted }]}>{TAJWEED_UNMATCHED.includes(ayahRules.g) ? t.quran.tajweed.none : t.quran.tajweed.noRules}</Text>
                  )}
                </ScrollView>
              ) : null}
              {/* «تجويد الكلمة»: how to open it, until the reader has held a word once (not drawn over the page). */}
              {showTajweed && !q.tajweedHint ? (
                <Text testID="word-tajweed-hint" style={[styles.keyText, styles.hintLine, { color: c.muted }]}>
                  {t.quran.tajweed.word.hint}
                </Text>
              ) : null}
            </ScrollView>
            <View style={styles.grid}>
              <MenuItem c={c} icon="hisn" label={t.quran.menu.tafsir} testID="menu-tafsir" onPress={() => setSheet({ ayah: selected, note: false })} />
              <MenuItem
                c={c}
                icon="bookmark"
                active={marks.has(selected.g)}
                label={marks.has(selected.g) ? t.quran.menu.unmark : t.quran.menu.mark}
                testID="menu-mark"
                onPress={() =>
                  updateSettings((s) => ({
                    ...s,
                    quranMarks: toggleMark(s.quranMarks, selected.g),
                  }))
                }
              />
              <MenuItem c={c} icon="scroll" label={t.quran.menu.note} testID="menu-note" onPress={() => setSheet({ ayah: selected, note: true })} />
              <MenuItem
                c={c}
                icon="restart"
                label={t.quran.menu.listen}
                testID="menu-listen"
                onPress={() => {
                  const g = selected.g;
                  setSelected(null);
                  openListen(g);
                }}
              />
              <MenuItem
                c={c}
                icon="copy"
                label={copied ? t.quran.menu.copied : t.quran.menu.copy}
                testID="menu-copy"
                onPress={() =>
                  Clipboard.setStringAsync(plain)
                    .then(() => {
                      setCopied(true);
                      setTimeout(() => setCopied(false), 1600);
                    })
                    .catch(() => undefined)
                }
              />
              <MenuItem c={c} icon="share" label={t.quran.menu.share} testID="menu-share" onPress={() => Share.share({ message: plain }).catch(() => undefined)} />
              <MenuItem c={c} icon="mic" label={t.tasmee.fromHere} testID="menu-tasmee" onPress={() => openTasmee(selected.g)} />
            </View>
          </>
        ) : null}
      </BottomSheet>

      <AyahSheet
        key={sheet ? `${sheet.ayah.g}-${sheet.note}` : 'none'}
        ayah={sheet?.ayah ?? null}
        note={sheet?.note}
        onClose={() => {
          setSheet(null);
          setSelected(null);
        }}
      />

      {/* View options */}
      <QuranSearchSheet
        visible={searching}
        c={{ bg: c.bg, card: c.card, ink: c.ink, muted: c.muted, line: c.line, accent: c.green, onAccent: c.onGreen, chip: c.chip }}
        onClose={() => setSearching(false)}
        onOpen={(g) => {
          // Open the ayah's page and mark it, as the index's search does.
          setSearching(false);
          setSelected(null);
          setFound(g);
          onPage(pageOf(g));
          setGoTo({ page: pageOf(g), at: Date.now() });
        }}
        onPage={(p) => {
          // A sura or a page from the search: its page, nothing marked.
          setSearching(false);
          setSelected(null);
          onPage(p);
          setGoTo({ page: p, at: Date.now() });
        }}
      />
      <BottomSheet visible={options} onClose={() => setOptions(false)} background={c.card} rtl={rtl} testID="mushaf-options-sheet">
        {/* Scrolls when the options do not fit: a small phone with large text (17 Dec, with the tafsir row). */}
        <ScrollView style={styles.optionsScroll} contentContainerStyle={styles.optionsBody}>
          <Text style={[styles.sheetTitle, { color: c.ink }]}>{t.quran.view}</Text>
          <Segmented
            c={c}
            value={view}
            items={[
              { value: 'pages', label: t.quran.viewPages, testID: 'view-pages' },
              {
                value: 'scroll',
                label: t.quran.viewScroll,
                testID: 'view-scroll',
              },
            ]}
            onChange={(v) => {
              setView(v);
              setQuran({ view: v });
            }}
          />
          <Text style={[styles.sheetTitle, { color: c.ink }]}>{t.quran.look}</Text>
          <LookPicker
            c={c}
            value={look}
            night={night}
            white={white}
            labels={{ green: t.quran.lookGreen, blue: t.quran.lookBlue, red: t.quran.lookRed, egypt: t.quran.lookEgypt, plain: t.quran.lookPlain }}
            onChange={(v) => {
              setLook(v);
              setQuran({ look: v });
            }}
          />
          <Text style={[styles.sheetTitle, styles.titlePad, { color: c.ink }]}>{t.quran.tafsirFirst}</Text>
          <Segmented
            c={c}
            value={settings.quran.tafsir}
            grid
            items={SHEET_TABS.map((x) => ({ value: x, label: x === 'sarf' ? t.wird.sheet.sarf.tab : t.wird.sheet.books[x].tab, testID: `tafsir-first-${x}` }))}
            onChange={(v) => setQuran({ tafsir: v })}
          />
          <ToggleRow
            c={c}
            label={t.quran.bold}
            value={bold}
            testID="mushaf-bold"
            onChange={(v) => {
              setBold(v);
              setQuran({ bold: v });
            }}
          />
          {tajweedColoursDrawn ? (
            <ToggleRow
              c={c}
              label={`${t.quran.tajweed.title} (${t.quran.tajweed.experimental})`}
              value={tajweedOn}
              testID="mushaf-tajweed-option"
              onChange={(v) => (inHafs ? toggleTajweed(v) : (setOptions(false), setHafsOnly(true)))}
            />
          ) : null}
          {/* No paragraph under the switch: «(تجريبي)» in its label is enough (Mohamed, 20 Dec). The word
              sheet's footer and the sources page still say where the colours come from. */}
          <ToggleRow
            c={c}
            label={t.quran.white}
            value={white}
            testID="mushaf-white"
            onChange={(v) => {
              setWhite(v);
              setQuran({ white: v });
            }}
          />
          <ToggleRow
            c={c}
            label={t.quran.night}
            value={night}
            testID="mushaf-night"
            onChange={(v) => {
              setNight(v);
              setQuran({ night: v });
            }}
          />
        </ScrollView>
      </BottomSheet>

      <ListenSheet
        c={c}
        from={listenFrom}
        to={listenTo}
        onPick={() => {
          listenFromBefore.current = listenFrom;
          setListenFrom(null);
          setPick({ first: null });
        }}
        settings={settings.quran.listen}
        onChange={setListenSettings}
        onClose={() => setListenFrom(null)}
        onStart={startListening}
        ayahLabel={ayahLabel}
        active={listen.active}
        onStop={() => {
          listenController().stop();
          setListenFrom(null);
        }}
        onSave={(from, to) => {
          setListenFrom(null);
          setSaving({ from, to });
        }}
      />

      <SaveRecitationSheet
        c={c}
        range={saving}
        listen={settings.quran.listen}
        rangeText={rangeText}
        shortRef={shortRef}
        defaultName={saving ? rangeText(saving.from, saving.to) : ''}
        onClose={() => setSaving(null)}
        onSave={saveRecitation}
      />

      {finished ? (
        <View testID="recitation-done" style={[styles.doneCard, { backgroundColor: c.card, borderColor: c.line }]}>
          <Text style={[styles.doneTitle, { color: c.ink }]}>{t.quran.rec.done}</Text>
          <Text style={[styles.refLine, { color: c.ink }]}>{t.quran.rec.doneWhat(finished.r.name, rangeText(finished.from, finished.to))}</Text>
          {finished.r.continues ? (
            <Text testID="recitation-next" style={[styles.refLine, styles.donePanel, { color: c.ink, backgroundColor: c.panel }]}>
              {(() => {
                const nx = sessionOf(afterDone(finished.r, finished, ''));
                return t.quran.rec.next(rangeText(nx.from, nx.to));
              })()}
            </Text>
          ) : null}
          <View style={styles.recDoneRow}>
            <Pressable testID="recitation-ok" accessibilityRole="button" onPress={() => setFinished(null)} style={[styles.doneBtn, { flex: 2, backgroundColor: c.green }]}>
              <Text style={[styles.markText, { color: c.onGreen }]}>{t.quran.rec.ok}</Text>
            </Pressable>
            <Pressable
              testID="recitation-again"
              accessibilityRole="button"
              onPress={() => playRecitation(finished.r, true)}
              style={[styles.doneBtn, { flex: 1, borderColor: c.line, borderWidth: 1.5 }]}
            >
              <Text style={[styles.doneAgain, { color: c.green }]}>{t.quran.rec.again}</Text>
            </Pressable>
          </View>
        </View>
      ) : null}
    </View>
  );
}

/** «حفظ كتلاوة»: the recitation's settings kept under a name; the same ayahs every time, or continuing in the same rhythm. */
function SaveRecitationSheet(p: {
  c: MushafColors;
  range: { from: number; to: number } | null;
  listen: ListenSettings;
  rangeText: (a: number, b: number) => string;
  shortRef: (g: number) => string;
  defaultName: string;
  onClose: () => void;
  onSave: (r: Recitation) => void;
}) {
  const { t, rtl } = useUi();
  const { c } = p;
  const [name, setName] = useState('');
  const [continues, setContinues] = useState(true);
  const [count, setCount] = useState(10);
  const [stopAt, setStopAt] = useState<StopAt>('none');
  useEffect(() => {
    if (!p.range) return;
    setName(p.defaultName);
    setCount(Math.min(MAX_COUNT, p.range.to - p.range.from + 1));
  }, [p.range]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!p.range)
    return (
      <BottomSheet visible={false} onClose={p.onClose} background={c.card} rtl={rtl} testID="save-recitation">
        {null}
      </BottomSheet>
    );
  const { from, to } = p.range;
  const l = p.listen;
  const save = () =>
    p.onSave({
      id: `r${Date.now().toString(36)}`,
      name: name.trim() || p.defaultName,
      reciter: l.reciter,
      repeatAyah: l.repeatAyah,
      repeatRange: l.repeatRange,
      pause: l.pause,
      from,
      to,
      continues,
      count,
      stopAt,
      next: from,
    });
  const facts = [
    t.quran.listen.reciters[l.reciter],
    l.repeatAyah > 1 ? t.quran.rec.repeatFact(t.quran.listen.times(l.repeatAyah)) : null,
    l.pause ? t.quran.rec.pauseFact(t.quran.listen.pauseValue(l.pause)) : null,
    p.rangeText(from, to),
  ]
    .filter(Boolean)
    .join(t.common.comma);
  return (
    <BottomSheet visible onClose={p.onClose} background={c.card} rtl={rtl} testID="save-recitation">
      <ScrollView style={styles.sheetScroll} contentContainerStyle={styles.listenBody} keyboardShouldPersistTaps="handled">
        <Text style={[styles.sheetTitle, { color: c.ink }]}>{t.quran.rec.saveTitle}</Text>
        <Text style={[styles.section, { color: c.green }]}>{t.quran.rec.name}</Text>
        <TextInput testID="recitation-name" value={name} onChangeText={setName} maxLength={80} style={[styles.input, { color: c.ink, borderColor: c.line }]} />
        <Text style={[styles.hintStart, { color: c.muted }]}>{facts}</Text>
        <Text style={[styles.section, { color: c.green }]}>{t.quran.rec.whenDone}</Text>
        <Choice c={c} on={!continues} title={t.quran.rec.sameTitle} sub={t.quran.rec.sameSub(p.rangeText(from, to))} testID="recitation-same" onPress={() => setContinues(false)} />
        <Choice
          c={c}
          on={continues}
          title={t.quran.rec.contTitle}
          sub={t.quran.rec.contSub(p.shortRef(Math.min(from + count, TOTAL_AYAHS - 1)))}
          testID="recitation-continue"
          onPress={() => setContinues(true)}
        />
        {continues ? (
          <>
            <Text style={[styles.section, { color: c.green }]}>{t.quran.rec.each}</Text>
            <Stepper
              c={c}
              label={t.quran.rec.count}
              value={t.quran.ayatCount(count)}
              testID="recitation-count"
              onMinus={() => setCount(Math.max(1, count - 1))}
              onPlus={() => setCount(Math.min(MAX_COUNT, count + 1))}
              onLongMinus={() => setCount(Math.max(1, count - 10))}
              onLongPlus={() => setCount(Math.min(MAX_COUNT, count + 10))}
            />
            <Text style={[styles.rowLabel, { color: c.ink }]}>{t.quran.rec.stopLabel}</Text>
            <View style={styles.wrap}>
              {STOP_AT.map((u) => {
                const on = u === stopAt;
                return (
                  <Pressable
                    key={u}
                    testID={`stop-${u}`}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: on }}
                    onPress={() => setStopAt(u)}
                    style={[styles.chip, { backgroundColor: on ? c.green : c.chip }]}
                  >
                    <Text style={[styles.chipText, { color: on ? c.onGreen : c.ink }]}>{t.quran.rec.stopAt[u]}</Text>
                  </Pressable>
                );
              })}
            </View>
            <Text style={[styles.hintStart, { color: c.muted }]}>{t.quran.rec.stopHint}</Text>
          </>
        ) : null}
        <Pressable testID="recitation-save" accessibilityRole="button" onPress={save} style={[styles.markBtn, { backgroundColor: c.green }]}>
          <Text style={[styles.markText, { color: c.onGreen }]}>{t.quran.rec.save}</Text>
        </Pressable>
      </ScrollView>
    </BottomSheet>
  );
}

function Choice({ c, on, title, sub, onPress, testID }: { c: MushafColors; on: boolean; title: string; sub: string; onPress: () => void; testID: string }) {
  return (
    <Pressable
      testID={testID}
      accessibilityRole="radio"
      accessibilityState={{ selected: on }}
      onPress={onPress}
      style={[
        styles.choice,
        {
          borderColor: on ? c.green : c.line,
          backgroundColor: on ? c.panel : c.card,
        },
      ]}
    >
      <View style={[styles.radio, { borderColor: c.green }]}>{on ? <View style={[styles.radioDot, { backgroundColor: c.green }]} /> : null}</View>
      <View style={styles.flex1}>
        <Text style={[styles.choiceTitle, { color: c.ink }]}>{title}</Text>
        <Text style={[styles.refLine, { color: c.muted }]}>{sub}</Text>
      </View>
    </Pressable>
  );
}

function MenuItem({ c, icon, label, onPress, testID, active }: { c: MushafColors; icon: IconName; label: string; onPress: () => void; testID: string; active?: boolean }) {
  return (
    <Pressable testID={testID} accessibilityRole="button" onPress={onPress} style={[styles.menuItem, { backgroundColor: active ? c.hl : c.panel, borderColor: c.line }]}>
      <Icon name={icon} size={21} color={c.green} fill={active && icon === 'bookmark' ? c.green : 'none'} />
      <Text numberOfLines={4} style={[styles.menuLabel, { color: c.ink }]}>
        {label}
      </Text>
    </Pressable>
  );
}

/** `grid`: two to a row (the four of «ما يظهر عند فتح الآية», 17 Dec: four in one row do not fit a small phone). */
function Segmented<V extends string>({ c, value, items, onChange, grid = false }: { c: MushafColors; value: V; items: { value: V; label: string; testID: string }[]; onChange: (v: V) => void; grid?: boolean }) {
  return (
    <View style={[styles.seg, grid && styles.segGrid, { backgroundColor: c.chip }]}>
      {items.map((it) => {
        const on = it.value === value;
        return (
          <Pressable
            key={it.value}
            testID={it.testID}
            accessibilityRole="radio"
            accessibilityState={{ selected: on }}
            onPress={() => onChange(it.value)}
            style={[styles.segItem, grid && styles.segGridItem, on && { backgroundColor: c.green }]}
          >
            {/* Two lines, a little smaller when needed: «Bis zu einem Vers» took three at 320 with 130% text. */}
            <Text numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.8} style={[styles.segText, { color: on ? c.onGreen : c.ink }]}>
              {it.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** The five looks as small page swatches: the frame colour of each, and the name under it. */
function LookPicker({ c, value, night, white, labels, onChange }: { c: MushafColors; value: MushafLook; night: boolean; white: boolean; labels: Record<MushafLook, string>; onChange: (v: MushafLook) => void }) {
  return (
    <View accessibilityRole="radiogroup" style={styles.looks}>
      {MUSHAF_LOOKS.map((k) => {
        const lc = mushafColors(k, night, white);
        const on = k === value;
        return (
          <Pressable key={k} testID={`look-${k}`} accessibilityRole="radio" accessibilityState={{ selected: on }} accessibilityLabel={labels[k]} onPress={() => onChange(k)} style={styles.lookItem}>
            <View style={[styles.lookSwatch, { backgroundColor: lc.page, borderColor: on ? c.green : c.line, borderWidth: on ? 2.5 : 1 }]}>
              {k === 'plain' ? <View style={[styles.lookRule, { backgroundColor: lc.green }]} /> : <View style={[styles.lookFrame, { borderColor: lc.green }]} />}
            </View>
            <Text numberOfLines={4} style={[styles.lookLabel, { color: on ? c.green : c.ink, fontFamily: on ? FONTS.bold : FONTS.medium }]}>
              {labels[k]}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

function ToggleRow({ c, label, value, onChange, testID }: { c: MushafColors; label: string; value: boolean; onChange: (v: boolean) => void; testID: string }) {
  return (
    <View style={styles.toggleRow}>
      <Text style={[styles.rowLabel, { color: c.ink }]}>{label}</Text>
      <Switch testID={testID} value={value} onValueChange={onChange} trackColor={{ true: c.green, false: c.line }} thumbColor={c.card} />
    </View>
  );
}

function Stepper({
  c,
  label,
  value,
  onMinus,
  onPlus,
  onLongMinus,
  onLongPlus,
  testID,
  labelTestID,
}: {
  c: MushafColors;
  label: string;
  value: string;
  onMinus: () => void;
  onPlus: () => void;
  /** A long press steps further (ten ayahs for the end of a range). */
  onLongMinus?: () => void;
  onLongPlus?: () => void;
  testID: string;
  labelTestID?: string;
}) {
  return (
    <View style={styles.toggleRow}>
      <Text testID={labelTestID} style={[styles.rowLabel, { color: c.ink }]}>
        {label}
      </Text>
      <View style={styles.stepper}>
        <Pressable testID={`${testID}-minus`} accessibilityRole="button" accessibilityLabel="−" onPress={onMinus} onLongPress={onLongMinus} style={[styles.stepBtn, { backgroundColor: c.chip }]}>
          <Text style={[styles.stepSign, { color: c.ink }]}>−</Text>
        </Pressable>
        <Text testID={`${testID}-value`} style={[styles.stepValue, { color: c.green }]}>
          {value}
        </Text>
        <Pressable testID={`${testID}-plus`} accessibilityRole="button" accessibilityLabel="+" onPress={onPlus} onLongPress={onLongPlus} style={[styles.stepBtn, { backgroundColor: c.chip }]}>
          <Text style={[styles.stepSign, { color: c.ink }]}>+</Text>
        </Pressable>
      </View>
    </View>
  );
}

/** Reciters shown before «عرض كل القرّاء» (Mohamed, 15 Dec: the last ones he listened to). */
const RECITERS_SHOWN = 4;

function ListenSheet(p: {
  c: MushafColors;
  from: number | null;
  /** The last ayah of a range (picked on the page, or the end of the sura). */
  to: number | null;
  /** Close the sheet and pick the ayahs on the page. */
  onPick: () => void;
  /** Save these settings and ayahs as a recitation. */
  onSave: (from: number, to: number) => void;
  settings: ListenSettings;
  onChange: (patch: Partial<ListenSettings>) => void;
  onClose: () => void;
  onStart: (from: number, to: number | null) => void;
  onStop: () => void;
  ayahLabel: (g: number) => string;
  active: boolean;
}) {
  const { t, rtl, f } = useUi();
  const { c, settings: l } = p;
  const [saved, setSaved] = useState(0);
  useEffect(() => {
    if (p.from !== null) setSaved(savedBytes());
  }, [p.from]);
  const from = p.from ?? 0;
  const end = Math.max(from, p.to ?? from);
  const pauseIdx = Math.max(0, PAUSE_STEPS.indexOf(l.pause));
  // The reciters as a list (Mohamed, 15 Dec, design ب): the last chosen first, then the ones
  // chosen before it, four shown and the rest a tap away. The order is taken when the sheet
  // opens, so a name does not jump from under the finger while choosing.
  const open = p.from !== null;
  const [order, setOrder] = useState(() => reciterOrder(l));
  const [allReciters, setAllReciters] = useState(false);
  const [preview, setPreview] = useState<string | null>(null);
  useEffect(() => {
    if (open) {
      setOrder(reciterOrder(l));
      setAllReciters(false);
    } else stopPreview();
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    onPreview(setPreview);
    return () => {
      onPreview(null);
      stopPreview();
    };
  }, []);
  const shownReciters = allReciters ? order : order.slice(0, RECITERS_SHOWN);
  return (
    <BottomSheet visible={p.from !== null} onClose={p.onClose} background={c.card} rtl={rtl} testID="listen-sheet">
      <ScrollView style={styles.sheetScroll} contentContainerStyle={styles.listenBody}>
        <Text style={[styles.sheetTitle, { color: c.ink }]}>{t.quran.listen.title}</Text>

        <Text style={[styles.section, { color: c.green }]}>{t.quran.listen.reciter}</Text>
        <View testID="reciter-list">
          {shownReciters.map((id) => {
            const on = id === l.reciter;
            const style = reciterStyle(id);
            const name = t.quran.listen.reciterShort[id];
            const hearing = preview === id;
            return (
              <View key={id} style={[styles.reciterItem, { borderBottomColor: c.line }]}>
                <Pressable
                  testID={`reciter-${id}`}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: on }}
                  accessibilityLabel={t.quran.listen.reciters[id]}
                  onPress={() => {
                    stopPreview();
                    p.onChange(chooseReciter(l, id));
                  }}
                  style={styles.reciterMain}
                >
                  <View style={[styles.reciterRadio, { borderColor: on ? c.green : c.muted, borderWidth: on ? 6 : 2 }]} />
                  {/* The style under the name, and «al-» kept with the name after it (a word joiner: the font has no U+2011). */}
                  <View style={styles.reciterText}>
                    <Text style={[styles.reciterName, { color: c.ink, fontFamily: on ? FONTS.bold : FONTS.regular }]}>{name.replace(/-/g, '-\u2060')}</Text>
                    {style ? (
                      <Text style={[styles.reciterTag, { color: c.muted, borderColor: c.line }]}>{t.quran.listen.reciterStyles[style]}</Text>
                    ) : null}
                  </View>
                </Pressable>
                {p.active ? null : (
                  <Pressable
                    testID={`reciter-preview-${id}`}
                    accessibilityRole="button"
                    accessibilityLabel={hearing ? t.quran.listen.stopPreviewA11y : t.quran.listen.previewA11y(name)}
                    onPress={() => togglePreview(id, from)}
                    style={styles.previewHit}
                  >
                    <View style={[styles.previewBtn, { borderColor: c.green, backgroundColor: hearing ? c.green : 'transparent' }]}>
                      <Icon name={hearing ? 'close' : 'play'} size={14} color={hearing ? c.onGreen : c.green} />
                    </View>
                  </Pressable>
                )}
              </View>
            );
          })}
          <Pressable
            testID="reciters-all"
            accessibilityRole="button"
            accessibilityState={{ expanded: allReciters }}
            onPress={() => setAllReciters(!allReciters)}
            style={styles.reciterMore}
          >
            <Text style={[styles.reciterMoreText, { color: c.green }]}>
              {allReciters ? t.quran.listen.fewerReciters : t.quran.listen.allReciters(f.num(order.length))}
            </Text>
            <Icon name={allReciters ? 'up' : 'down'} size={16} color={c.green} />
          </Pressable>
        </View>

        <Text style={[styles.section, { color: c.green }]}>{t.quran.listen.what}</Text>
        <Segmented
          c={c}
          value={l.scope}
          items={[
            { value: 'one', label: t.quran.listen.one, testID: 'scope-one' },
            {
              value: 'range',
              label: t.quran.listen.range,
              testID: 'scope-range',
            },
            { value: 'open', label: t.quran.listen.open, testID: 'scope-open' },
          ]}
          // «إلى آية محددة» is chosen on the page: first ayah, then last (tap it again to choose again).
          // Tapping «آية» again picks another single ayah.
          onChange={(v) => {
            p.onChange({ scope: v });
            if (v === 'range' || (v === 'one' && l.scope === 'one')) p.onPick();
          }}
        />
        <View style={styles.pickRow}>
          <View style={styles.flex1}>
            <Text testID="listen-from" style={[styles.refLine, { color: c.ink }]}>{`${t.quran.listen.from}: ${p.from === null ? '' : p.ayahLabel(from)}`}</Text>
            {l.scope === 'range' ? <Text testID="listen-to" style={[styles.refLine, { color: c.ink }]}>{`${t.quran.listen.to}: ${p.ayahLabel(end)}`}</Text> : null}
          </View>
        </View>

        <Text style={[styles.section, { color: c.green }]}>{t.quran.listen.learn}</Text>
        <Stepper
          c={c}
          label={t.quran.listen.repeatAyah}
          value={t.quran.listen.times(l.repeatAyah)}
          testID="repeat-ayah"
          onMinus={() => p.onChange({ repeatAyah: Math.max(1, l.repeatAyah - 1) })}
          onPlus={() => p.onChange({ repeatAyah: Math.min(10, l.repeatAyah + 1) })}
        />
        {l.scope !== 'open' ? (
          <Stepper
            c={c}
            label={t.quran.listen.repeatRange}
            value={t.quran.listen.times(l.repeatRange)}
            testID="repeat-range"
            // 1 … 10, then 0 (without end)
            onMinus={() =>
              p.onChange({
                repeatRange: l.repeatRange === 0 ? 10 : Math.max(1, l.repeatRange - 1),
              })
            }
            onPlus={() =>
              p.onChange({
                repeatRange: l.repeatRange === 0 ? 0 : l.repeatRange >= 10 ? 0 : l.repeatRange + 1,
              })
            }
          />
        ) : null}
        <Stepper
          c={c}
          label={t.quran.listen.pause}
          value={t.quran.listen.pauseValue(l.pause)}
          testID="pause"
          onMinus={() => p.onChange({ pause: PAUSE_STEPS[Math.max(0, pauseIdx - 1)] })}
          onPlus={() =>
            p.onChange({
              pause: PAUSE_STEPS[Math.min(PAUSE_STEPS.length - 1, pauseIdx + 1)],
            })
          }
        />
        <Text style={[styles.hint, { color: c.muted }]}>{t.quran.listen.pauseHint}</Text>
        <ToggleRow c={c} label={t.quran.listen.follow} value={l.follow} testID="listen-follow" onChange={(v) => p.onChange({ follow: v })} />
        <ToggleRow c={c} label={t.quran.listen.background} value={l.background} testID="listen-background" onChange={(v) => p.onChange({ background: v })} />
        <ToggleRow c={c} label={t.quran.listen.keep} value={l.keep} testID="listen-keep" onChange={(v) => p.onChange({ keep: v })} />
        {saved > 0 ? (
          <View style={styles.toggleRow}>
            <Text testID="listen-saved" style={[styles.rowLabel, { color: c.muted }]}>
              {t.quran.listen.saved(f.num(Math.round((saved / 1048576) * 10) / 10))}
            </Text>
            <Pressable
              testID="listen-clear"
              accessibilityRole="button"
              onPress={() => {
                clearSaved();
                setSaved(savedBytes());
              }}
              style={[styles.chip, { backgroundColor: c.chip }]}
            >
              <Text style={[styles.chipText, { color: c.ink }]}>{t.quran.listen.clearSaved}</Text>
            </Pressable>
          </View>
        ) : null}

        <Pressable testID="listen-start" accessibilityRole="button" onPress={() => p.onStart(from, l.scope === 'range' ? end : null)} style={[styles.markBtn, { backgroundColor: c.green }]}>
          <Text style={[styles.markText, { color: c.onGreen }]}>{t.quran.listen.start}</Text>
        </Pressable>
        <Pressable
          testID="listen-save"
          accessibilityRole="button"
          onPress={() => p.onSave(from, l.scope === 'range' ? end : l.scope === 'one' ? from : lastOfSura(from))}
          style={[styles.markBtn, { borderWidth: 1.5, borderColor: c.green }]}
        >
          <Text style={[styles.markText, { color: c.green }]}>{t.quran.listen.saveAs}</Text>
        </Pressable>
        {p.active ? (
          <Pressable testID="listen-stop" accessibilityRole="button" onPress={p.onStop} style={[styles.markBtn, { backgroundColor: c.chip }]}>
            <Text style={[styles.markText, { color: c.ink }]}>{t.quran.listen.stop}</Text>
          </Pressable>
        ) : null}
        <Text style={[styles.hint, { color: c.muted }]}>{t.quran.listen.online}</Text>
      </ScrollView>
    </BottomSheet>
  );
}

/** The player: one slim row (the ayah and reciter or round, previous, play or pause, next, stop). */
export function PlayerBar({ c, state, label, onSettings }: { c: MushafColors; state: ListenState; label: string; onSettings: () => void }) {
  const { t, lang } = useUi();
  const ctl = listenController();
  const plan = state.plan;
  const step = state.step;
  const round =
    plan && step ? (plan.repeatAyah > 1 ? t.quran.listen.round(step.ayahRound, plan.repeatAyah) : plan.repeatRange !== 1 ? t.quran.listen.round(step.rangeRound, plan.repeatRange) : '') : '';
  // First line: the ayah (or the silence, or the failure); second: the reciter and the round.
  const sub = state.failed ? t.quran.listen.failed : state.waiting ? t.quran.listen.waiting : label;
  const who = round || t.quran.listen.reciters[state.reciter];
  return (
    <View testID="player-bar" style={[styles.player, { backgroundColor: c.deep }]}>
      {/* The text opens the recitation settings. */}
      <Pressable testID="player-settings" accessibilityRole="button" accessibilityLabel={t.quran.listen.settings} onPress={onSettings} style={styles.playerText}>
        <Text testID="player-now" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.65} style={[styles.playerSub, { color: '#FFFFFF' }]}>
          {sub}
        </Text>
        <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75} style={[styles.playerTitle, { color: '#CFE3D3' }]}>
          {who}
        </Text>
      </Pressable>
      {/* Next is on the left in the mushaf's direction. */}
      <View style={[styles.playerBtns, { direction: lang === 'ar' ? 'rtl' : 'ltr' }]}>
        <RoundBtn testID="player-prev" label={t.quran.listen.prev} onPress={() => ctl.skip(-1)}>
          <Glyph kind="prev" />
        </RoundBtn>
        <RoundBtn testID="player-toggle" label={state.playing && !state.waiting ? t.quran.listen.pauseBtn : t.quran.listen.play} onPress={() => ctl.toggle()} big>
          <Glyph kind={state.playing ? 'pause' : 'play'} />
        </RoundBtn>
        <RoundBtn testID="player-next" label={t.quran.listen.next} onPress={() => ctl.skip(1)}>
          <Glyph kind="next" />
        </RoundBtn>
        <RoundBtn testID="player-stop" label={t.quran.listen.stop} onPress={() => ctl.stop()}>
          <Icon name="close" size={16} color="#FFFFFF" />
        </RoundBtn>
      </View>
    </View>
  );
}

/** Full-screen glyph: four corners pointing out (enter) or in (leave). */
function FullGlyph({ color, expand }: { color: string; expand?: boolean }) {
  const d = expand ? 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5' : 'M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5';
  return (
    <Svg width={19} height={19} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <Path d={d} />
    </Svg>
  );
}

function RoundBtn({ children, onPress, label, testID, big }: { children: React.ReactNode; onPress: () => void; label: string; testID: string; big?: boolean }) {
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} onPress={onPress} hitSlop={4} style={[styles.round, big && styles.roundBig]}>
      {children}
    </Pressable>
  );
}

/** Play / pause / skip glyphs; skip arrows point the way pages turn in an Arabic book (next = left). */
function Glyph({ kind }: { kind: 'play' | 'pause' | 'next' | 'prev' }) {
  const fill = '#FFFFFF';
  return (
    <Svg width={18} height={18} viewBox="0 0 24 24">
      {kind === 'pause' ? (
        <>
          <Rect x={6} y={5} width={4} height={14} rx={1} fill={fill} />
          <Rect x={14} y={5} width={4} height={14} rx={1} fill={fill} />
        </>
      ) : kind === 'play' ? (
        <Path d="M17 5v14L6 12z" fill={fill} />
      ) : kind === 'next' ? (
        <Path d="M16 5v14L7 12zM5 5h2v14H5z" fill={fill} />
      ) : (
        <Path d="M8 5v14l9-7zM17 5h2v14h-2z" fill={fill} />
      )}
    </Svg>
  );
}

function Headphones({ color }: { color: string }) {
  return (
    <Svg width={20} height={20} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M4 15v-3a8 8 0 0 1 16 0v3" />
      <Path d="M4 15a2 2 0 0 1 2-2h1v7H6a2 2 0 0 1-2-2zM20 15a2 2 0 0 0-2-2h-1v7h1a2 2 0 0 0 2-2z" />
    </Svg>
  );
}

/** Where the mic button under the page ends, and where the tajweed button beside it ends (from the start edge). */
const MIC_END = 12 + MIN_TOUCH;
const TAJWEED_BTN_END = MIC_END + 6 + MIN_TOUCH;
const KEY_BAR_H = 34;

const styles = StyleSheet.create({
  reciterItem: { flexDirection: 'row', alignItems: 'center', gap: 10, borderBottomWidth: StyleSheet.hairlineWidth },
  reciterMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: MIN_TOUCH, paddingVertical: 6 },
  reciterRadio: { width: 20, height: 20, borderRadius: 10 },
  reciterText: { flex: 1, alignItems: 'flex-start', gap: 2 },
  reciterName: { fontSize: 14.5, lineHeight: 22 },
  reciterTag: { fontFamily: FONTS.medium, fontSize: 11, lineHeight: 16, borderWidth: 1, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 1 },
  previewHit: { width: MIN_TOUCH, height: MIN_TOUCH, alignItems: 'center', justifyContent: 'center' },
  previewBtn: { width: 32, height: 32, borderRadius: 16, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  reciterMore: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, minHeight: MIN_TOUCH },
  reciterMoreText: { fontFamily: FONTS.bold, fontSize: 13.5 },
  root: { flex: 1 },
  looks: { flexDirection: 'row', gap: 6 },
  lookItem: { flex: 1, alignItems: 'center', gap: 6, minHeight: MIN_TOUCH + 24, paddingVertical: 4 },
  lookSwatch: { width: 44, height: 56, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  lookFrame: { width: 32, height: 44, borderWidth: 2.5, borderRadius: 3 },
  lookRule: { width: 30, height: 2, borderRadius: 1 },
  lookLabel: { fontSize: 11, lineHeight: 15, textAlign: 'center' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingTop: 6,
    paddingBottom: 4,
  },
  hBtn: {
    width: MIN_TOUCH,
    height: MIN_TOUCH,
    borderRadius: RADIUS.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headText: { flex: 1, gap: 1 },
  hTitle: { fontFamily: FONTS.bold, fontSize: 17 },
  hSub: { fontFamily: FONTS.regular, fontSize: 12 },
  wirdBar: { borderTopWidth: 1, paddingHorizontal: 14, paddingVertical: 8 },
  doneRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    minHeight: MIN_TOUCH,
  },
  doneText: { fontFamily: FONTS.semibold, fontSize: 14.5 },
  markBtn: {
    minHeight: MIN_TOUCH + 4,
    borderRadius: RADIUS.control,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
  },
  markText: { fontFamily: FONTS.bold, fontSize: 15.5, textAlign: 'center' },
  menuTitle: { fontFamily: FONTS.bold, fontSize: 15, textAlign: 'center' },
  menuAyahBox: { maxHeight: 150, flexGrow: 0 },
  // The coloured ayah's words (Android): the Text's 46 line pitch at 21 (the words are 37 high).
  menuAyahWords: { paddingVertical: 4, paddingHorizontal: 8, rowGap: 9 },
  menuAyah: {
    fontFamily: FONTS.mushaf,
    fontSize: 21,
    lineHeight: 46,
    paddingVertical: 4,
    paddingHorizontal: 8,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    justifyContent: 'center',
    paddingBottom: 4,
  },
  menuItem: {
    width: '31%',
    minHeight: 80,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    padding: 6,
  },
  menuLabel: {
    fontFamily: FONTS.medium,
    fontSize: 12,
    lineHeight: 17,
    textAlign: 'center',
    paddingHorizontal: 2,
  },
  sheetTitle: { fontFamily: FONTS.bold, fontSize: 17, textAlign: 'center' },
  optionsScroll: { flexGrow: 0 },
  optionsBody: { gap: 10, paddingHorizontal: 2 },
  titlePad: { paddingHorizontal: 4 },
  seg: {
    flexDirection: 'row',
    borderRadius: RADIUS.control,
    padding: 3,
    gap: 3,
  },
  segItem: {
    flex: 1,
    minHeight: MIN_TOUCH,
    borderRadius: RADIUS.control - 2,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  segText: { fontFamily: FONTS.semibold, fontSize: 13, textAlign: 'center' },
  segGrid: { flexWrap: 'wrap' },
  segGridItem: { flexBasis: '48%', flexGrow: 1 },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    minHeight: MIN_TOUCH,
  },
  rowLabel: { flex: 1, fontFamily: FONTS.medium, fontSize: 14.5 },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  stepBtn: {
    minWidth: MIN_TOUCH,
    height: MIN_TOUCH,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  stepSign: { fontFamily: FONTS.bold, fontSize: 20 },
  stepValue: {
    fontFamily: FONTS.bold,
    fontSize: 14,
    minWidth: 70,
    textAlign: 'center',
  },
  // A scroll view in a sheet with a max height must shrink, or its end runs under the phone's navigation bar.
  sheetScroll: { flexShrink: 1 },
  listenBody: { gap: 10, paddingBottom: 8 },
  doneCard: {
    position: 'absolute',
    left: 10,
    right: 10,
    bottom: 10,
    borderRadius: 20,
    borderWidth: 1.5,
    padding: 14,
    gap: 8,
    elevation: 6,
    shadowColor: '#000',
    shadowOpacity: 0.15,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
  },
  doneTitle: { fontFamily: FONTS.bold, fontSize: 16 },
  donePanel: { borderRadius: 12, paddingHorizontal: 10, paddingVertical: 8 },
  recDoneRow: { flexDirection: 'row', gap: 8 },
  doneBtn: {
    minHeight: MIN_TOUCH,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  doneAgain: { fontFamily: FONTS.bold, fontSize: 13, textAlign: 'center' },
  input: {
    minHeight: MIN_TOUCH + 4,
    borderWidth: 1.5,
    borderRadius: 14,
    paddingHorizontal: 12,
    fontFamily: FONTS.regular,
    fontSize: 15,
  },
  hintStart: {
    fontFamily: FONTS.regular,
    fontSize: 12.5,
    paddingHorizontal: 3,
  },
  choice: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    borderWidth: 1.5,
    borderRadius: 14,
    padding: 12,
  },
  choiceTitle: { fontFamily: FONTS.bold, fontSize: 14.5 },
  radio: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  radioDot: { width: 12, height: 12, borderRadius: 6 },
  pickRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  flex1: { flex: 1, gap: 4 },
  pickBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginHorizontal: 12,
    marginBottom: 6,
    borderRadius: 14,
    paddingStart: 14,
    paddingEnd: 4,
    minHeight: MIN_TOUCH + 4,
  },
  pickText: { flex: 1, fontFamily: FONTS.semibold, fontSize: 14 },
  pickCancelText: { fontFamily: FONTS.bold, fontSize: 14 },
  pickCancel: {
    minHeight: MIN_TOUCH,
    minWidth: MIN_TOUCH,
    paddingHorizontal: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  section: { fontFamily: FONTS.bold, fontSize: 13.5, paddingTop: 4 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    minHeight: MIN_TOUCH,
    borderRadius: MIN_TOUCH / 2,
    paddingHorizontal: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipText: { fontFamily: FONTS.semibold, fontSize: 13 },
  refLine: { fontFamily: FONTS.regular, fontSize: 13 },
  hint: {
    fontFamily: FONTS.regular,
    fontSize: 12,
    textAlign: 'center',
    paddingHorizontal: 6,
  },
  player: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginHorizontal: 10,
    marginBottom: 6,
    borderRadius: 26,
    paddingStart: 14,
    paddingEnd: 4,
    paddingVertical: 2,
    minHeight: 48,
  },
  playerText: { flex: 1, minHeight: MIN_TOUCH, justifyContent: 'center' },
  playerTitle: { fontFamily: FONTS.regular, fontSize: 11 },
  playerSub: { fontFamily: FONTS.semibold, fontSize: 12.5 },
  viewWrap: { flex: 1 },
  riwayaChip: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 2, paddingHorizontal: 7, borderRadius: 12 },
  riwayaChipText: { fontFamily: FONTS.bold, fontSize: 12.5, flexShrink: 1 },
  hafsNote: { position: 'absolute', left: 12, right: 12, bottom: 12, borderWidth: 1, borderRadius: 16, padding: 12, gap: 8 },
  hafsNoteText: { fontFamily: FONTS.medium, fontSize: 13.5, lineHeight: 21 },
  hafsNoteRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  hafsNoteBtn: { flex: 1, minHeight: MIN_TOUCH, borderRadius: 12, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12 },
  hafsNoteBtnText: { fontFamily: FONTS.bold, fontSize: 13.5, textAlign: 'center' },
  hafsNoteClose: { width: MIN_TOUCH, height: MIN_TOUCH, alignItems: 'center', justifyContent: 'center' },
  // Lower than the mic (34 high, 3 from the bottom), so it stays inside the page's foot under the last line's marks.
  hintLine: { paddingTop: 6, paddingHorizontal: 4 },
  keyBar: { position: 'absolute', bottom: 3, height: KEY_BAR_H, flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: KEY_BAR_H / 2, paddingStart: 12, paddingEnd: 2, gap: 6 },
  keyNum: { fontFamily: FONTS.bold, fontSize: 15 },
  // A little room at the sides: a long French or German line's last glyph overhung the sheet by a pixel at 130%.
  toggleNote: { fontFamily: FONTS.regular, fontSize: 12.5, lineHeight: 20, marginTop: -4, marginBottom: 6, paddingHorizontal: 2 },
  tajweedEnter: { position: 'absolute', bottom: 0, start: MIC_END + 6, width: MIN_TOUCH, height: MIN_TOUCH, borderRadius: MIN_TOUCH / 2, alignItems: 'center', justifyContent: 'center' },
  measure: { position: 'absolute', start: 0, bottom: 0, opacity: 0, zIndex: -1 },
  measureItem: { position: 'absolute', start: 0, bottom: 0, alignSelf: 'flex-start' },
  keyHead: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 32 },
  keyFold: { width: 30, height: KEY_BAR_H - 2, alignItems: 'center', justifyContent: 'center' },
  // 30 drawn, 44 to the touch with its hitSlop.
  keyHide: { width: KEY_BAR_H - 4, height: KEY_BAR_H - 4, borderRadius: (KEY_BAR_H - 4) / 2, alignItems: 'center', justifyContent: 'center' },
  shrink: { flexShrink: 1 },
  expInRow: { alignSelf: 'center' },
  keyRow: { gap: 6, alignItems: 'center', paddingVertical: 4 },
  keyTitle: { fontFamily: FONTS.bold, fontSize: 13.5 },
  expBadge: { fontFamily: FONTS.bold, fontSize: 11, paddingHorizontal: 8, paddingVertical: 1, borderRadius: 10, overflow: 'hidden' },
  keyDot: { width: 11, height: 11, borderRadius: 3 },
  keyText: { fontFamily: FONTS.regular, fontSize: 13.5, flexShrink: 1 },
  ayahRules: { borderTopWidth: 1, paddingTop: 2, flexGrow: 0 },
  ayahRuleRow: { alignItems: 'center', paddingTop: 6, paddingBottom: 9 },
  ruleChip: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 9, paddingVertical: 3, borderRadius: 12, maxWidth: '100%' },
  tasmeeEnter: { position: 'absolute', bottom: 0, start: 12, width: MIN_TOUCH, height: MIN_TOUCH, borderRadius: MIN_TOUCH / 2, alignItems: 'center', justifyContent: 'center' },
  fullEnter: { position: 'absolute', bottom: 0, end: 12, width: MIN_TOUCH, height: MIN_TOUCH, borderRadius: MIN_TOUCH / 2, alignItems: 'center', justifyContent: 'center' },
  playerBtns: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  round: {
    width: MIN_TOUCH,
    height: MIN_TOUCH,
    alignItems: 'center',
    justifyContent: 'center',
  },
  roundBig: {
    width: MIN_TOUCH,
    height: MIN_TOUCH,
    borderRadius: MIN_TOUCH / 2,
    backgroundColor: 'rgba(255,255,255,0.18)',
  },
});
