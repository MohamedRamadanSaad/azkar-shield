/**
 * «طالب العلم» on screen: the student's state with today's day, the lessons it names, and the
 * changes, in one hook for the programme's screens. A lesson is a hadith (the encyclopedia, the
 * Forty, Riyadh as-Salihin; loaded on use) or a verse with its التفسير الميسر (read from the
 * Quran database, so it arrives a moment later: until then its text is empty).
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import { AYAH_WEIGHTS, JUZ_STARTS, SURAS } from '../data/quranMeta';
import { TAFSIR_GROUP_STARTS } from '../data/tafsirGroups';
import { NAWAWI } from '../data/nawawi';
import { riyadhArabic } from '../data/riyadhLoad';
import { RIYADH_TOC } from '../data/riyadhToc';
import { riyadhBooks } from '../domain/riyadh';
import { dateKey } from '../domain/sessions';
import { refOf } from '../domain/wird';
import {
  CUE_MAX,
  STAGE_SIZE,
  changeProgram,
  currentStage,
  dueReviews,
  itemsOfStage,
  shownStage,
  learnedEverywhere,
  matnOf,
  quizOf,
  newLeft,
  phaseOf,
  type Phase,
  type TalibCard,
  type TalibSaying,
  type TalibState,
} from '../domain/talib';
import {
  ayahOf,
  groupOf,
  juzVerses,
  kindOf,
  mixedPool,
  poolKeyOf,
  quranId,
  riyadhNumber,
  riyadhSayings,
  seedOf,
  sourcePools,
  wordsKey,
  type RiyadhSaying,
  type TalibKind,
} from '../domain/talibSources';
import type { QuranText } from '../services/quranText';
import { useApp } from '../state/AppState';
import { hadithData } from './hadithData';
import { riyadhUrdu } from '../data/riyadhI18n';
import { useUi } from './useUi';
import { isRtl, type Lang } from '../domain/types';
import type { TafsirId } from '../data/quranMeta';

export interface TalibEntry {
  readonly id: number;
  readonly kind: TalibKind;
  /** The words memorised (a hadith) or the verse (empty while it loads). */
  readonly matn: string;
  /** Above the words: «عن أبي هريرة … قال:», or the verse's sura and number. */
  readonly lead: string;
  /** Under the words: who reported it and its grade, or Riyadh's reference. */
  readonly source: string;
  /** The encyclopedia's translation of the hadith's title, outside Arabic. */
  readonly tr?: string;
  /** A lesson's التفسير الميسر (empty while it loads). */
  readonly tafsir?: string;
  /** The translation's own notes on these verses (Urdu), each after its ayah's number. */
  readonly notes?: string;
  /** A Quran lesson's verses (its group of التفسير الميسر), each with its number; empty while they load. */
  readonly verses?: readonly { readonly g: number; readonly aya: number; readonly text: string }[];
}

/** @deprecated the old name, kept for the screens written before verses came in. */
export type TalibHadith = TalibEntry;

export interface TalibView {
  readonly s: TalibState;
  readonly today: string;
  readonly stage: number;
  readonly phase: Phase;
  /** The lessons of the stage whose review and test come next, in order. */
  readonly stageItems: readonly TalibEntry[];
  /** The stage on view and its lessons: the one the new lessons go into. */
  readonly shown: number;
  readonly shownItems: readonly TalibEntry[];
  /** The next new lessons for today (up to what is left today). */
  readonly nextNew: readonly TalibEntry[];
  /** The next one to learn ahead, today's number done (Mohamed, 16 Dec: «احفظ التالي الآن»). */
  readonly ahead: TalibEntry | null;
  /** How many more the chosen sections hold. */
  readonly poolSize: number;
  readonly due: readonly TalibEntry[];
  readonly byId: (id: number) => TalibEntry | null;
  readonly update: (change: (s: TalibState) => TalibState) => void;
  /** «المرحلة الأولى: التأسيس». */
  readonly stageTitle: (n: number) => string;
  readonly stageName: (n: number) => string;
  /** Today's lesson or review is still waiting (the home's reminder). */
  readonly waiting: boolean;
}

// ---------- the sources, computed once ----------

let sayings: Map<number, RiyadhSaying> | null = null;
/** Riyadh's sayings the programme takes (the book is loaded the first time). */
export const riyadhSayingsOnce = () => (sayings ??= riyadhSayings(riyadhArabic()));
const NAWAWI_IDS = NAWAWI.map((n) => n.id);
/** Riyadh's books as its screen lists them (the same places as TalibSources.riyadh). */
export const TALIB_RIYADH_BOOKS = riyadhBooks(RIYADH_TOC);
const verseCache = new Map<number, { text: string; tafsir: string; notes?: string }>();
/** The language the cache's explanations are in: Urdu reads the Urdu translation, the others التفسير الميسر. */
let cacheLang: Lang = 'ar';
/** The book a lesson's verses are explained from. */
export const lessonBook = (lang: Lang): TafsirId => (lang === 'ur' ? 'junagarhi' : 'muyassar');
/** The translation alone, without its numbered notes. */
const translationOnly = (text: string) => text.split('\n\n[')[0].replace(/\s*\[\d+\]/g, '');
const notesOnly = (text: string, aya: number) => text.split('\n\n[').slice(1).map((n) => `(${aya}) ${n.replace(/^\d+\]\s*/, '').trim()}`);
/** A juz's lessons' verses (each group of التفسير الميسر whose start lies in the juz). */
export const juzLessonVerses = (juz: number) => juzVerses(juz, JUZ_STARTS, (g) => AYAH_WEIGHTS[g] ?? 0, TAFSIR_GROUP_STARTS);
/** The verses of a lesson: its group of التفسير الميسر. */
export const lessonVerses = (g: number): number[] => {
  const { from, to } = groupOf(g, TAFSIR_GROUP_STARTS);
  return Array.from({ length: to - from }, (_, k) => from + k);
};

/** The verses' text and tafsir not loaded yet; resolves when they are in the cache. */
export async function loadVerses(quran: QuranText, gs: readonly number[], lang: Lang): Promise<boolean> {
  if ((lang === 'ur') !== (cacheLang === 'ur')) verseCache.clear();
  cacheLang = lang;
  const want = [...new Set(gs)].filter((g) => g >= 0 && g < 6236 && !verseCache.has(g));
  if (!want.length) return false;
  const ayahs = await quran.ayahs(want);
  const explain = async (g: number): Promise<{ tafsir: string | null; notes?: string }> => {
    if (lang !== 'ur') return { tafsir: await quran.tafsir(g) };
    const own = lessonVerses(g);
    const all = (await Promise.all(own.map((x) => quran.tafsir(x, 'junagarhi')))).map((x) => x ?? '');
    return { tafsir: all.map(translationOnly).join(' '), notes: all.flatMap((x, i) => notesOnly(x, refOf(own[i]).aya)).join('\n') };
  };
  const tafsirs = await Promise.all(want.map(explain));
  want.forEach((g, i) => verseCache.set(g, { text: ayahs.find((a) => a.g === g)?.text ?? '', ...tafsirs[i], tafsir: tafsirs[i].tafsir ?? '' }));
  return true;
}

/** A verse offered as a choice: the first verse of a group, whole, with its place. */
export interface VerseOption {
  readonly g: number;
  readonly text: string;
  readonly ref: string;
}

const bareVerse = (v: string) => v.replace(/[^ء-ي]/g, '');

/**
 * The verses to choose among for a lesson's tafsir (the study's check and the test; Islamic review,
 * 16 Dec): the lesson's first verse and the first verses of the groups around it, each whole. A
 * verse worded like one of the lesson's own (الرحمن: «فبأي آلاء ربكما تكذبان») is never offered
 * as wrong. Null until they are loaded.
 */
export function useVerseChoices(gs: readonly number[]): ReadonlyMap<number, readonly VerseOption[]> | null {
  const { quran } = useApp();
  const { t, f, lang } = useUi();
  const key = gs.join(',');
  const [out, setOut] = useState<ReadonlyMap<number, readonly VerseOption[]> | null>(gs.length ? null : new Map());
  useEffect(() => {
    let live = true;
    const around = (g: number) => {
      const own = groupOf(g, TAFSIR_GROUP_STARTS);
      const i = TAFSIR_GROUP_STARTS.indexOf(own.from);
      return [i - 1, i + 1, i - 2, i + 2, i + 3, i - 3].map((k) => TAFSIR_GROUP_STARTS[k]).filter((x): x is number => x !== undefined);
    };
    const all = [...gs.flatMap(lessonVerses), ...gs.flatMap(around)];
    void loadVerses(quran, all, lang).then(() => {
      if (!live) return;
      const m = new Map<number, readonly VerseOption[]>();
      const optionOf = (g: number): VerseOption => {
        const { sura, aya } = refOf(g);
        const name = isRtl(lang) ? SURAS[sura - 1].name : SURAS[sura - 1].tname;
        return { g, text: verseCache.get(g)?.text ?? '', ref: t.talib.verseOf(name, f.num(aya)) };
      };
      for (const g of gs) {
        const mine = new Set(lessonVerses(g).map((x) => bareVerse(verseCache.get(x)?.text ?? '')));
        const tafsir = verseCache.get(g)?.tafsir ?? '';
        const others = around(g)
          .filter((x) => {
            const v = verseCache.get(x);
            return !!v?.text && v.tafsir !== tafsir && !mine.has(bareVerse(v.text));
          })
          .slice(0, 4)
          .map(optionOf);
        m.set(g, [optionOf(g), ...others]);
      }
      setOut(m);
    });
    return () => {
      live = false;
    };
  }, [key, quran, lang]); // eslint-disable-line react-hooks/exhaustive-deps
  return out;
}

/** Lessons by their ids, their verses' text and tafsir loaded (empty until they are). */
export function useLessons(ids: readonly number[]): TalibEntry[] {
  const { quran } = useApp();
  const { lang } = useUi();
  const v = useTalib();
  const [, setTick] = useState(0);
  const key = ids.join(',');
  useEffect(() => {
    let live = true;
    const gs = ids.filter((id) => kindOf(id) === 'quran').flatMap((id) => lessonVerses(ayahOf(id)));
    if (gs.length) void loadVerses(quran, gs, lang).then((changed) => live && changed && setTick((n) => n + 1));
    return () => {
      live = false;
    };
  }, [key, quran, lang]); // eslint-disable-line react-hooks/exhaustive-deps
  return ids.map(v.byId).filter((x): x is TalibEntry => !!x);
}

export function useTalib(): TalibView {
  const { settings, updateSettings, now, quran } = useApp();
  const { t, f, lang } = useUi();
  const s = settings.talib;
  const today = dateKey(now);
  const data = hadithData(lang);
  const [, setTick] = useState(0);

  const byId = useCallback(
    (id: number): TalibEntry | null => {
      const kind = kindOf(id);
      if (kind === 'quran') {
        const g = ayahOf(id);
        const gs = lessonVerses(g);
        const { sura, aya } = refOf(gs[0]);
        const name = isRtl(lang) ? SURAS[sura - 1].name : SURAS[sura - 1].tname;
        const lead = gs.length > 1 ? t.talib.versesOf(name, f.num(aya), f.num(aya + gs.length - 1)) : t.talib.verseOf(name, f.num(aya));
        const loaded = gs.every((x) => verseCache.get(x)?.text);
        const verses = loaded ? gs.map((x, k) => ({ g: x, aya: aya + k, text: verseCache.get(x)!.text })) : [];
        return { id, kind, matn: verses.map((v) => v.text).join(' '), verses, tafsir: verseCache.get(g)?.tafsir ?? '', notes: verseCache.get(g)?.notes, lead, source: t.talib.tafsirTitle };
      }
      if (kind === 'riyadh') {
        const r = riyadhSayingsOnce().get(riyadhNumber(id));
        const own = lang === 'ur' ? riyadhUrdu(riyadhNumber(id)) : undefined;
        return r ? { id, kind, matn: r.matn, lead: r.lead, source: r.ref, tr: own ? data.tr?.hadiths[own]?.title : undefined } : null;
      }
      const h = data.index.byId.get(id);
      const matn = h ? matnOf(h) : null;
      if (!h || !matn) return null;
      return { id, kind, matn, lead: h.text.slice(0, h.text.indexOf('«')).trim(), source: `${h.attribution}${h.grade ? ` (${h.grade})` : ''}`, tr: data.tr?.hadiths[id]?.title || undefined };
    },
    [data, lang, t, f],
  );

  // What any programme learned is never offered again (Mohamed, 16 Dec).
  const others = settings.talibPrograms;
  const done = useMemo(() => learnedEverywhere(s, others), [s, others]);
  const pool = useMemo(() => {
    const pools = sourcePools(
      { index: data.index, nawawi: NAWAWI_IDS, hadith: (id) => data.index.byId.get(id), riyadh: riyadhSayingsOnce, books: TALIB_RIYADH_BOOKS, juzVerses: juzLessonVerses },
      s.chapters,
      s.sources,
      done,
      seedOf(s.id),
    );
    // Hadiths only: a verse is one, whatever book it is quoted in.
    const keyOf = (id: number) => {
      if (kindOf(id) === 'quran') return null;
      const e = byId(id);
      return e ? wordsKey(e.matn) : null;
    };
    const taken = new Set([...done].map((id) => keyOf(id)).filter((k): k is string => !!k));
    return mixedPool(pools, keyOf, taken, s.items.map((i) => poolKeyOf(i.id, NAWAWI_IDS)));
  }, [data, s.id, s.chapters, s.sources, s.items, done, byId]); // eslint-disable-line react-hooks/exhaustive-deps
  const stage = currentStage(s);
  const phase = phaseOf(s, today);
  const over = pool.length === 0;
  const left = over ? 0 : newLeft({ ...s, finished: false }, today);
  const list = (ids: readonly number[]) => ids.map(byId).filter((x): x is TalibEntry => !!x);
  const nextIds = useMemo(() => pool.slice(0, left), [pool, left]);
  const aheadId = left === 0 ? pool[0] : undefined;
  const stageIds = useMemo(() => itemsOfStage(s, stage).map((i) => i.id), [s, stage]);
  const shown = shownStage(s);
  const shownIds = useMemo(() => itemsOfStage(s, shown).map((i) => i.id), [s, shown]);
  const dueIds = useMemo(() => dueReviews(s, today).map((i) => i.id), [s, today]);

  // The verses on view: their text and tafsir from the Quran database.
  const verses = [...nextIds, ...stageIds, ...shownIds, ...dueIds, ...(aheadId !== undefined ? [aheadId] : [])].filter((id) => kindOf(id) === 'quran').flatMap((id) => lessonVerses(ayahOf(id)));
  const verseKey = verses.join(',');
  useEffect(() => {
    let live = true;
    if (verses.length)
      void loadVerses(quran, verses, lang).then((changed) => {
        if (live && changed) setTick((n) => n + 1);
      });
    return () => {
      live = false;
    };
  }, [verseKey, quran, lang]); // eslint-disable-line react-hooks/exhaustive-deps

  const nextNew = list(nextIds);
  const ahead = aheadId !== undefined ? byId(aheadId) : null;
  const stageItems = list(stageIds);
  const shownItems = list(shownIds);
  const due = list(dueIds);
  const update = useCallback((change: (x: TalibState) => TalibState) => updateSettings((x) => ({ ...x, ...changeProgram(x.talib, x.talibPrograms, s.id, change) })), [updateSettings, s.id]);

  // Whether anything new is left goes to the reminders too: none waits once all is learned.
  useEffect(() => {
    if (s.on && s.finished !== over) update((x) => ({ ...x, finished: over }));
  }, [s.on, s.finished, over]); // eslint-disable-line react-hooks/exhaustive-deps

  // Today's opening goes to the reminders (planned without the sources loaded).
  // Only a hadith: the reminder says «قال رسول الله ﷺ», never before a verse of the Quran.
  const first = [...nextNew, ...due].find((x) => x.kind !== 'quran');
  // The whole hadith (Mohamed, 16 Dec: «يظهر كامل» on the lock screen and over the screen); only a
  // very long one is cut, at a word, well past what a notification shows expanded.
  const cueText = first?.matn ? opening(first.matn, CUE_MAX) : null;
  useEffect(() => {
    if (!s.on) return;
    const want = cueText ? { day: today, text: cueText } : null;
    if (s.cue?.day === want?.day && s.cue?.text === want?.text) return;
    update((x) => ({ ...x, cue: want }));
  }, [s.on, cueText, today]); // eslint-disable-line react-hooks/exhaustive-deps

  // The widgets' hadith, whole: today's lesson, else the one learned today, else one due for review; and the
  // next of the programme for the days the app stays closed. A verse is not a hadith: it is passed over.
  const learnedToday = s.items.filter((i) => i.learned === today && kindOf(i.id) !== 'quran').pop();
  const isSaying = (id: number) => kindOf(id) !== 'quran';
  const cardIds = [nextIds.find(isSaying) ?? learnedToday?.id ?? dueIds.find(isSaying), pool.find(isSaying)] as const;
  const cardDone = !nextIds.some(isSaying) && !!learnedToday;
  useEffect(() => {
    if (!s.on) return;
    const saying = (id: number | undefined): TalibSaying | null => {
      const e = id === undefined ? null : byId(id);
      return e?.matn ? { id: e.id, lead: e.lead, matn: e.matn, source: e.source } : null;
    };
    const want: TalibCard = { day: today, now: saying(cardIds[0]), done: cardDone, next: saying(cardIds[1]) };
    if (JSON.stringify(want) === JSON.stringify(s.card)) return;
    update((x) => ({ ...x, card: want }));
  }, [s.on, s.id, s.card, cardIds[0], cardIds[1], cardDone, today, byId]); // eslint-disable-line react-hooks/exhaustive-deps

  // The day's notification question, from what this programme learned, never another's (Mohamed, 26
  // Dec); sayings only, made once a day.
  const quizNeeded = s.on && s.quiz && s.quizCue?.day !== today;
  useEffect(() => {
    if (!quizNeeded) return;
    const learned = s.items.map((i) => i.id).filter((id) => kindOf(id) !== 'quran').slice(-30).map((id) => byId(id)).filter((x): x is TalibEntry => !!x && !!x.matn);
    const seed = Number(today.replace(/-/g, '')) + s.items.length;
    const q = quizOf(learned.map((x) => ({ id: x.id, matn: x.matn })), today, seed);
    update((x) => ({ ...x, quizCue: q }));
  }, [quizNeeded, today]); // eslint-disable-line react-hooks/exhaustive-deps

  const stageName = (n: number) => t.talib.stageNames[Math.min(n, t.talib.stageNames.length) - 1];
  const waiting =
    s.on &&
    (nextIds.length > 0 || dueIds.length > 0 || (phase.kind === 'test' && over));
  return {
    s,
    today,
    stage,
    phase,
    stageItems,
    shown,
    shownItems,
    nextNew,
    ahead,
    poolSize: pool.length,
    due,
    byId,
    update,
    stageName,
    stageTitle: (n) => `${t.talib.stage(n)}${lang === 'fr' ? ' : ' : ': '}${stageName(n)}`,
    waiting,
  };
}

/** A lesson's first words for a reminder: up to about 60 letters, cut at a word. */
export function opening(matn: string, max = 60): string {
  if (matn.length <= max) return matn;
  const cut = matn.slice(0, max);
  const sp = cut.lastIndexOf(' ');
  return `${sp > 20 ? cut.slice(0, sp) : cut}…`;
}

export { STAGE_SIZE, quranId };
