/**
 * «التسميع» on the mushaf page (design أ, Mohamed 17 Dec): the reader recites from memory and the
 * page itself follows, word by word. This hook holds the whole flow so the mushaf screen only
 * opens it (the 🎙 button, or «التسميع من هذه الآية» in the ayah menu), passes its `words` to the
 * page, and draws its `ui`:
 *
 * - first use: a short explanation, the microphone (asked only here), the one download;
 * - «ماذا تسمّع؟»: from wherever you start, this page, from this ayah, the sura, today's wird;
 *   hide the ayahs; the experimental pronunciation notes;
 * - while reciting: the bar (listening, paused, finding the place), pause and finish, and the
 *   notice on every screen; a marked word opens its note;
 * - the summary of the passage, and the history kept on the phone.
 *
 * Hafs only: another riwaya shows why, with a way to open Hafs.
 */
import { createAudioPlayer, requestRecordingPermissionsAsync, getRecordingPermissionsAsync, type AudioPlayer } from 'expo-audio';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AppState as RNAppState, Linking, Pressable, ScrollView, StyleSheet, Switch, Text, useWindowDimensions, View } from 'react-native';
import { PAGE_STARTS, SURAS } from '../../data/quranMeta';
import { TASMEE_FIRST_BYTES, TASMEE_MODEL, TASMEE_REFERENCE, TASMEE_VERIFIER } from '../../data/tasmeeModels';
import {
  addDone,
  addedBefore,
  applyEvents,
  ayatThisWeek,
  ayatToday,
  followedAyahs,
  KEEP_DAYS,
  progressOf,
  type TasmeeRecord,
  ayahWords,
  countsOf,
  EMPTY_LIVE,
  lookOf,
  notesAt,
  percentDone,
  placesOf,
  recitedSuras,
  recordTasmee,
  promptHeld,
  promptedAyahs,
  releaseHold,
  repeatedPlaces,
  twoWaysFits,
  TWO_WAYS,
  keyOf,
  mushafWord,
  type LiveState,
  type Note,
  type Scope,
  type SuraSort,
  type TasmeeEvent,
  type WordAt,
} from '../../domain/tasmee';
import { pageOf, refOf, todayOf, TOTAL_AYAHS, type Portion } from '../../domain/wird';
import { advanceFrom, passageOf, startSegment, type Segment } from '../../domain/tasmeeSegments';
import { beginDiag, diagOn, endDiag, liveDiff, logDiag } from '../../services/tasmeeDiag';
import { downloadEngine, haveEngine, haveFile, releaseEngine, startTasmee, TasmeeDownloadError, deleteEngine, type Running } from '../../services/tasmee';
import {
  audioFile,
  EXPORT_FOLDER,
  exportRecording,
  finishRecording,
  hasDiag,
  hasRecording,
  newRecordingId,
  saveDiag,
  shareDiag,
  purgeRecordings,
  readTimeline,
  removeAllRecordings,
  removeRecording,
  shareRecording,
  startRecording,
  timeOfAyah,
  usedSpace,
  lastCompression,
  lastRecording,
  wordAtTime,
  type TimelineStep,
} from '../../services/tasmeeRecordings';
import { buzz } from '../../services/haptics';
import { useApp } from '../../state/AppState';
import { BottomSheet } from '../components/BottomSheet';
import { Icon, type IconName } from '../components/Icon';
import type { MushafColors } from './mushafArt';
import type { WordMarks } from './MushafPage';
import { suraName } from '../quranUi';
import { FONTS, MIN_TOUCH } from '../theme';
import { useUi } from '../useUi';
import { useReducedMotion } from '../useBreath';
import { useTestBuild } from '../useTestBuild';
import Svg, { Circle } from 'react-native-svg';
import { tajweedColoursDrawn } from './QuranWord';

type Choice = 'free' | 'page' | 'from' | 'sura' | 'wird';
type Step =
  | { k: 'closed' }
  | { k: 'hafs' }
  | { k: 'intro' }
  | { k: 'mic'; denied: boolean }
  | { k: 'download'; done: number; total: number; busy: boolean; error: 'network' | 'space' | 'size' | null }
  | { k: 'choose' }
  | { k: 'options' }
  | { k: 'recAsk'; scope?: Scope; byPage?: boolean }
  | { k: 'history' }
  | { k: 'suras'; sort: SuraSort }
  | { k: 'failed' };

interface Options {
  readonly page: number;
  readonly c: MushafColors;
  readonly night: boolean;
  readonly inHafs: boolean;
  readonly portion?: Portion;
  readonly goToPage: (page: number) => void;
  readonly openHafs: () => void;
}

/** Megabytes as people count them on a phone (1,000,000 bytes). */
const MB = (n: number) => Math.round(n / 1e6);
/**
 * The note cards above the bar: their words follow the phone's font size up to 1.3 (19 Dec), and their
 * place is as tall as two lines at 1.3 for the whole tasmee, so the page never changes height.
 */
const CARD_SCALE = 1.3;
const CARD_H = 56;
const pageEnd = (p: number) => (p < PAGE_STARTS.length ? PAGE_STARTS[p] : TOTAL_AYAHS) - 1;

export function useTasmee({ page, c, night, inHafs, portion, goToPage, openHafs }: Options) {
  const { settings, updateSettings, quran, wirdDayNow, now: appNow } = useApp();
  const { t, lang, rtl, f } = useUi();
  const { height: winH } = useWindowDimensions();
  const s = t.tasmee;
  const ts = settings.quran.tasmee;
  const [step, setStep] = useState<Step>({ k: 'closed' });
  const [from, setFrom] = useState<number | null>(null);
  const [choice, setChoice] = useState<Choice>('page');
  const [scope, setScope] = useState<Scope | null>(null);
  const [live, setLive] = useState<LiveState>(EMPTY_LIVE);
  const [status, setStatus] = useState<'off' | 'loading' | 'listening' | 'paused'>('off');
  const testBuild = useTestBuild();
  const [quiet, setQuiet] = useState(false);
  const [note, setNote] = useState<WordAt | null>(null);
  /** A word under a tasmee in the history when sharing it failed. */
  const [rowMsg, setRowMsg] = useState<{ i: number; text: string } | null>(null);
  /** After a tasmee: what was followed (to the furthest word reached), the passage chosen, and where the phone stopped following. */
  const [summary, setSummary] = useState<{ scope: Scope; planned: Scope; notes: Note[]; reached: WordAt | null; early: boolean; rec: TasmeeRecord | null; pages?: [number, number] | null; ms: number; hide: boolean } | null>(null);
  // The pages already finished in a page tasmee carried on: where it began and their notes.
  const chain = useRef<{ from: number | null; plannedFrom: number | null; notes: Note[]; ms: number } | null>(null);
  /** Listening to a kept recording, the words lighting up from the engine's timeline (design أ). */
  const [play, setPlay] = useState<{ rec: TasmeeRecord; timeline: TimelineStep[]; pos: number; dur: number; playing: boolean; rate: number; msg: string | null; more?: boolean } | null>(null);
  const playerRef = useRef<AudioPlayer | null>(null);
  const seekWidth = useRef(0);
  /** The recording being kept for this tasmee, its timeline and its clock (paused time not counted). */
  const recId = useRef<string | null>(null);
  const timeline = useRef<TimelineStep[]>([]);
  const clock = useRef<{ acc: number; since: number | null }>({ acc: 0, since: null });
  const elapsed = () => clock.current.acc + (clock.current.since !== null ? Date.now() - clock.current.since : 0);
  const [words, setWords] = useState<Map<number, string[]>>(new Map());
  const running = useRef<Running | null>(null);
  /**
   * The passage the engine is told now (see domain/tasmeeSegments): the part of the page and sura being
   * read, rolled on as the reader gets to its end. Null: listening freely to find the place («من حيث تبدأ»).
   */
  const steerRef = useRef<{ seg: Segment | null; limit: number; free: boolean; lostSince: number | null }>({ seg: null, limit: TOTAL_AYAHS - 1, free: true, lostSince: null });
  const switchSeg = (seg: Segment | null, why: 'found' | 'page' | 'sura' | 'lost') => {
    const sr = steerRef.current;
    logDiag('switch', { from: sr.seg, to: seg, passage: seg ? passageOf(seg) : null, why });
    sr.seg = seg;
    sr.lostSince = null;
    running.current?.switchTo(seg ? passageOf(seg) : null);
  };
  /** Moves the engine's passage on with the reader (called with each batch of the engine's events). */
  const steer = (events: readonly TasmeeEvent[]) => {
    if (!running.current) return;
    const sr = steerRef.current;
    for (const e of events) {
      if (e.type !== 'position') continue;
      if (e.state !== 'locked') {
        if (sr.free && sr.seg && e.state === 'lost') sr.lostSince ??= Date.now();
        continue;
      }
      sr.lostSince = null;
      const top = e.observed[0];
      if (!top) continue;
      const at = mushafWord(top.word.surah, top.word.ayah, top.word.word);
      if (!sr.seg) {
        // «من حيث تبدأ»: the place is found; from now on the engine is told what to expect from there.
        if (sr.free) switchSeg(startSegment(at.g, sr.limit), 'found');
        continue;
      }
      // While the page waits at a word, the reader may go back to it: the passage stays.
      if (liveRef.current.hold) continue;
      const next = advanceFrom(sr.seg, sr.limit, at, wordsOf);
      if (next) switchSeg(next, next.from === sr.seg.to ? 'page' : 'sura');
    }
    // Lost for a while in a tasmee from anywhere: the reader moved elsewhere; listen freely again.
    if (sr.free && sr.seg && sr.lostSince !== null && Date.now() - sr.lostSince > 6000) switchSeg(null, 'lost');
  };
  const liveRef = useRef(live);
  liveRef.current = live;
  const wordsRef = useRef(words);
  wordsRef.current = words;
  const quietSince = useRef<number | null>(null);
  const pronRef = useRef(ts.pron);
  const active = status !== 'off';
  const still = useReducedMotion();
  /** The microphone's level for the bar's small wave (rounded, so it does not redraw on every frame). */
  const [level, setLevel] = useState(0);
  /** The latest note, shown as a small card above the bar until the reader corrects it or it is hidden. */
  const [card, setCard] = useState<string | null>(null);
  const seenNotes = useRef<Set<string>>(new Set());
  /** Places the phone already buzzed for in this tasmee: one buzz per note, never again while it stands. */
  const buzzed = useRef<Set<string>>(new Set());
  const buzzOn = useRef(ts.buzz);
  buzzOn.current = ts.buzz;

  const set = (patch: Partial<typeof ts>) => updateSettings((x) => ({ ...x, quran: { ...x.quran, tasmee: { ...x.quran.tasmee, ...patch } } }));

  // The words of the ayahs in play (the Complex's text), for counting and for the notes.
  const loadWords = useCallback(
    async (gs: number[]) => {
      const want = gs.filter((g) => g >= 0 && g < TOTAL_AYAHS && !wordsRef.current.has(g));
      if (!want.length) return;
      const rows = await quran.ayahs(want).catch(() => []);
      setWords((m) => {
        const n = new Map(m);
        for (const r of rows) n.set(r.g, ayahWords(r.text));
        return n;
      });
    },
    [quran],
  );
  const wordsOf = useCallback((g: number) => wordsRef.current.get(g)?.length ?? 0, []);
  // The word's text, for telling a word said in another's place from the engine going back (20 Dec).
  const textOfWord = useCallback((at: WordAt) => wordsRef.current.get(at.g)?.[at.w], []);

  /** The 🎙 button and «التسميع من هذه الآية». */
  const open = (at?: number) => {
    // While reciting, the button is the bar's: nothing new opens.
    if (status !== 'off') return;
    purgeRecordings(ts.history, ts.keepDays, Date.now());
    setFrom(at ?? null);
    setChoice(at !== undefined ? 'from' : 'page');
    if (!inHafs) return setStep({ k: 'hafs' });
    if (!ts.ready || !haveEngine()) return setStep({ k: 'intro' });
    setStep({ k: 'choose' });
  };

  const askMic = async (): Promise<boolean> => {
    const now = await getRecordingPermissionsAsync().catch(() => null);
    if (now?.granted) return true;
    const r = await requestRecordingPermissionsAsync().catch(() => null);
    return !!r?.granted;
  };

  const download = async (files = [TASMEE_MODEL, TASMEE_REFERENCE], then: Step = { k: 'choose' }) => {
    const total = files.reduce((n, x) => n + x.bytes, 0);
    setStep({ k: 'download', done: 0, total, busy: true, error: null });
    try {
      await downloadEngine(files, (done, all) => setStep({ k: 'download', done, total: all, busy: true, error: null }));
      if (files.includes(TASMEE_MODEL)) set({ ready: true });
      setStep(then);
    } catch (e) {
      const reason = e instanceof TasmeeDownloadError ? e.reason : 'network';
      setStep({ k: 'download', done: e instanceof TasmeeDownloadError ? e.done : 0, total, busy: false, error: reason });
    }
  };

  const scopeOf = (x: Choice): Scope => {
    const first = PAGE_STARTS[page - 1];
    switch (x) {
      case 'free':
        return { kind: 'free' };
      case 'from':
        return { kind: 'range', from: from ?? first, to: pageEnd(pageOf(from ?? first)) };
      case 'sura': {
        const g = from ?? first;
        const sura = SURAS[refOf(g).sura - 1];
        return { kind: 'range', from: sura.start, to: sura.start + sura.ayas - 1 };
      }
      case 'wird': {
        const p = portion ?? (settings.wird.plan ? todayOf(settings.wird.plan, wirdDayNow()).portion : null);
        return p ? { kind: 'range', from: p.from, to: p.to } : { kind: 'range', from: first, to: pageEnd(page) };
      }
      default:
        return { kind: 'range', from: first, to: pageEnd(page) };
    }
  };

  // A tasmee of a page («هذه الصفحة»، «من هذه الآية») carries on to the next page (Mohamed, 19 Dec: «لما
  // نقلت للصفحه الي بعد كده الصفحه كانت ظاهره»): the engine listens to one passage, so turning the page,
  // or reaching the page's last word, ends this tasmee quietly and starts the next page's in the same mode.
  const pageScoped = useRef(false);
  const begin = async (again?: Scope, keepChoice?: boolean, byPage?: boolean) => {
    // Keeping the recording is asked once, before the first tasmee (design أ).
    if (keepChoice === undefined && ts.record === 'ask') return setStep({ k: 'recAsk', scope: again ?? scopeOf(choice), byPage: byPage ?? (!again && (choice === 'page' || choice === 'from')) });
    const keep = keepChoice ?? ts.record === 'yes';
    const sc = again ?? scopeOf(choice);
    // The pronunciation checker is a small second download, only once its notes are wanted.
    if (ts.pron && !haveFile(TASMEE_VERIFIER)) return download([TASMEE_VERIFIER], { k: 'choose' });
    if (!(await askMic())) return setStep({ k: 'mic', denied: true });
    setStep({ k: 'closed' });
    pageScoped.current = byPage ?? (!again && (choice === 'page' || choice === 'from'));
    // A tasmee the reader starts begins a new chain; one carried on to the next page adds to it.
    if (byPage !== true) {
      chain.current = null;
      seenNotes.current = new Set();
      buzzed.current = new Set();
    }
    setCard(null);
    setScope(sc);
    setLive(EMPTY_LIVE);
    setSummary(null);
    setStatus('loading');
    pronRef.current = ts.pron;
    if (sc.kind === 'range') {
      if (pageOf(sc.from) !== page) goToPage(pageOf(sc.from));
      const gs: number[] = [];
      for (let g = sc.from; g <= Math.min(sc.to, sc.from + 400); g++) gs.push(g);
      await loadWords(gs);
    } else {
      const gs: number[] = [];
      for (let g = Math.max(0, PAGE_STARTS[page - 1] - 20); g <= Math.min(TOTAL_AYAHS - 1, pageEnd(page) + 40); g++) gs.push(g);
      await loadWords(gs);
    }
    // The engine always gets the words to expect (Mohamed, 20 Dec): the passage is cut at the suras and
    // pages and told part by part (steer). «من حيث تبدأ» listens freely only until the place is found.
    const seg = sc.kind === 'range' ? startSegment(sc.from, sc.to) : null;
    steerRef.current = { seg, limit: sc.kind === 'range' ? sc.to : TOTAL_AYAHS - 1, free: sc.kind !== 'range', lostSince: null };
    const passage = seg ? passageOf(seg) : null;
    if (testBuild) beginDiag({ scope: sc, choice, byPage: byPage ?? false, pron: ts.pron, hide: ts.hide, passage, keep });
    try {
      const r = await startTasmee(
        passage,
        ts.pron,
        (events: TasmeeEvent[]) => {
          logDiag('events', events);
          setLive((st) => {
            const next = applyEvents(st, events, wordsOf, pronRef.current, sc, textOfWord);
            if (diagOn()) {
              const d = liveDiff(st, next);
              if (d) logDiag('page', d);
            }
            // The timeline of the recording: when the engine moved to a new word.
            const c = next.current;
            const last = timeline.current[timeline.current.length - 1];
            if (recId.current && c && (!last || last[1] !== c.g || last[2] !== c.w)) timeline.current.push([Math.round(elapsed()), c.g, c.w]);
            return next;
          });
          steer(events);
        },
        (db) => {
          // The wave: from -60 dB (silence) to -10 dB, in five steps.
          const lv = Math.max(0, Math.min(5, Math.round((db + 60) / 10)));
          setLevel((x) => (x === lv ? x : lv));
          // Low sound for five seconds: say so, without stopping.
          const now = Date.now();
          if (db < -50) {
            quietSince.current ??= now;
            if (now - quietSince.current > 5000) setQuiet(true);
          } else {
            quietSince.current = null;
            setQuiet(false);
          }
        },
        () => setStatus('paused'),
      );
      if (!r) {
        setStatus('off');
        return setStep({ k: 'mic', denied: true });
      }
      running.current = r;
      clock.current = { acc: 0, since: Date.now() };
      timeline.current = [];
      recId.current = null;
      if (keep) {
        const id = newRecordingId(Date.now());
        if (startRecording(id)) recId.current = id;
      }
      logDiag('rec', { id: recId.current });
      setStatus('listening');
    } catch {
      setStatus('off');
      setStep({ k: 'failed' });
    }
  };

  // The page follows the reciter, and the words of a new place are loaded as it moves.
  const cur = live.current;
  useEffect(() => {
    if (!cur || !active) return;
    const p = pageOf(cur.g);
    if (p !== page) goToPage(p);
    if (!wordsRef.current.has(cur.g + 30)) {
      const gs: number[] = [];
      for (let g = cur.g; g <= Math.min(TOTAL_AYAHS - 1, cur.g + 60); g++) gs.push(g);
      void loadWords(gs);
    }
  }, [cur?.g]); // eslint-disable-line react-hooks/exhaustive-deps

  // A new note shows as a card above the bar; it goes when the reader corrects it (the engine drops
  // the note), when it is hidden, or after a few seconds: the word stays marked on the page.
  useEffect(() => {
    if (!active) return;
    let last: Note | undefined;
    for (const x of live.notes.values()) last = x;
    if (last && !seenNotes.current.has(last.id)) {
      seenNotes.current.add(last.id);
      // No card on a word Hafs reads in two correct ways (Islamic review, 19 Dec): the word stays marked,
      // and the note, opened or in the summary, says so.
      if (!TWO_WAYS.has(keyOf(last.at))) setCard(last.id);
    } else if (card && !live.notes.has(card)) setCard(null);
  }, [live.notes]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!card) return;
    const id = setTimeout(() => setCard(null), 8000);
    return () => clearTimeout(id);
  }, [card]);

  // One short buzz (Mohamed, 19 Dec: «المفروض يقف ويعمل فيبريشن») when the page stops at a word left out,
  // or a word is read differently: once per place, never repeated while the note stands, and not at all
  // with «اهتزاز عند التنبيه» turned off.
  useEffect(() => {
    if (!active) return;
    const places: WordAt[] = [];
    if (live.hold) places.push(live.hold.at);
    for (const x of live.notes.values()) if (x.kind === 'different' && !TWO_WAYS.has(keyOf(x.at))) places.push(x.at);
    let fresh = false;
    for (const at of places) {
      const k = keyOf(at);
      if (buzzed.current.has(k)) continue;
      buzzed.current.add(k);
      fresh = true;
    }
    if (fresh && buzzOn.current) buzz('tap');
  }, [live.hold, live.notes]); // eslint-disable-line react-hooks/exhaustive-deps

  const pause = () => {
    running.current?.pause();
    logDiag('pause', null);
    if (clock.current.since !== null) clock.current = { acc: elapsed(), since: null };
    setStatus('paused');
  };
  const resume = () => {
    if (running.current?.resume()) {
      logDiag('resume', null);
      clock.current = { acc: clock.current.acc, since: Date.now() };
      setStatus('listening');
    }
  };
  // The app sent to the background pauses the tasmee: the microphone stops and the recording's file stays
  // open, kept with the tasmee when the reader comes back and finishes it.
  const statusRef = useRef(status);
  statusRef.current = status;
  useEffect(() => {
    const sub = RNAppState.addEventListener('change', (st) => {
      if (st !== 'active' && statusRef.current === 'listening') pause();
    });
    return () => sub?.remove();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const finish = async (quietly = false) => {
    const r = running.current;
    running.current = null;
    setStatus('off');
    await r?.stop();
    const st = liveRef.current;
    const notes = placesOf(st.notes.values());
    const sc = scope ?? { kind: 'free' as const };
    // What was recited (Islamic review, 18 Dec): only as far as the phone followed, never the whole
    // passage when the reader stopped early, so nothing unheard reads as recited without notes.
    // Anywhere: from the first word heard to the furthest.
    const reached = st.furthest;
    const readGs = [...st.read].map((k) => Number(k.split(':')[0]));
    const span =
      sc.kind === 'range'
        ? reached
          ? { from: sc.from, to: Math.max(sc.from, Math.min(sc.to, reached.g)) }
          : null
        : readGs.length && reached
          ? { from: Math.min(...readGs), to: reached.g }
          : null;
    const early = sc.kind === 'range' && (!reached || reached.g < sc.to || reached.w < wordsOf(sc.to) - 1);
    // The recording ends with the tasmee; its length counts only listening time.
    const id = recId.current;
    recId.current = null;
    const took = elapsed();
    clock.current = { acc: 0, since: null };
    const recMs = id ? finishRecording(id, timeline.current) : 0;
    if (id && !span) removeRecording(id);
    const kept = !!id && recMs > 0 && !!span;
    // The test builds' log goes beside the recording; with none kept, under an id of its own.
    const diagId = diagOn() && span ? (kept ? id : newRecordingId(Date.now())) : null;
    const diag = endDiag({ endedAt: new Date().toISOString(), took, recMs, kept, reached: st.furthest, span, notes: notes.map((n) => ({ id: n.id, at: keyOf(n.at), kind: n.kind })), heldAt: st.hold ? keyOf(st.hold.at) : null, quietly });
    if (diagId && diag) saveDiag(diagId, diag);
    const recordId = kept ? id : diagId;
    let rec: TasmeeRecord | null = null;
    if (span) {
      // The progress: ayahs whose every word the phone followed (Mohamed, 18 Dec).
      // An ayah with a word shown at the reader's request («أظهر الكلمة») is not counted from memory (19 Dec).
      const shown = promptedAyahs(st);
      const followed = followedAyahs(st.read, span.from, span.to, wordsOf).filter((g) => !shown.has(g));
      const now = Date.now();
      updateSettings((x) => {
        // The mode it was recited in: only «مراجعة الحفظ» counts as recited from memory (progress, the
        // home card, the day's and week's ayahs). Islamic review, 18 Dec: reading with the text shown
        // is not tasmee, and counting it would tell the reader he memorised what he read.
        const fromMemory = x.quran.tasmee.hide;
        const t0 = recordTasmee(x.quran.tasmee, now, span.from, span.to, notes, { id: recordId ?? undefined, ms: kept ? recMs : took, rec: kept, hide: fromMemory, prompted: st.prompted.size });
        rec = t0.history[0] ?? null;
        const counted = fromMemory ? { done: addDone(t0.done, followed), lastSura: refOf(span.to).sura } : {};
        return { ...x, quran: { ...x.quran, tasmee: { ...t0, ...counted } } };
      });
      rec ??= { at: now, from: span.from, to: span.to, memo: 0, pron: 0, hide: ts.hide, ...(kept && id ? { id, rec: true, ms: recMs } : {}) };
    }
    // A page tasmee carried on over several pages ends with one summary of them all (Islamic review,
    // 19 Dec): the pages before keep their own records in the history, the summary adds them up.
    const before = chain.current;
    if (quietly) {
      chain.current = {
        from: before?.from ?? (span ? span.from : sc.kind === 'range' ? sc.from : null),
        plannedFrom: before?.plannedFrom ?? (sc.kind === 'range' ? sc.from : null),
        notes: [...(before?.notes ?? []), ...notes],
        ms: (before?.ms ?? 0) + took,
      };
    } else {
      chain.current = null;
      const from = before?.from ?? null;
      const allNotes = before ? [...before.notes, ...notes] : notes;
      const scopeNow: Scope = span ? { kind: 'range', from: from ?? span.from, to: span.to } : from !== null && reached ? { kind: 'range', from, to: reached.g } : sc;
      const planned: Scope = before?.plannedFrom != null && sc.kind === 'range' ? { kind: 'range', from: before.plannedFrom, to: sc.to } : sc;
      setSummary({ scope: scopeNow, planned, notes: allNotes, reached, early, rec, pages: before && scopeNow.kind === 'range' ? [pageOf(scopeNow.from), pageOf(scopeNow.to)] : null, ms: (before?.ms ?? 0) + took, hide: ts.hide });
    }
    setNote(null);
    setQuiet(false);
    setCard(null);
    setLevel(0);
  };
  const continuing = useRef(false);
  const continueTo = async (p: number) => {
    if (continuing.current || p > PAGE_STARTS.length) return;
    continuing.current = true;
    try {
      await finish(true);
      await begin({ kind: 'range', from: PAGE_STARTS[p - 1], to: pageEnd(p) }, ts.record === 'yes', true);
    } finally {
      continuing.current = false;
    }
  };
  // Turning to the next page while a page tasmee runs (by hand, or by the page following the reciter).
  const scopeEndPage = scope?.kind === 'range' ? pageOf(scope.to) : null;
  useEffect(() => {
    if (!active || status === 'loading' || !pageScoped.current || scopeEndPage === null) return;
    if (page === scopeEndPage + 1) void continueTo(page);
  }, [page]); // eslint-disable-line react-hooks/exhaustive-deps
  // The page's last word reached: on to the next page.
  const lastReached = scope?.kind === 'range' && !!live.furthest && live.furthest.g === scope.to && live.furthest.w >= wordsOf(scope.to) - 1;
  useEffect(() => {
    if (!lastReached || !active || !pageScoped.current || scopeEndPage === null || scopeEndPage >= PAGE_STARTS.length) return;
    goToPage(scopeEndPage + 1);
  }, [lastReached]); // eslint-disable-line react-hooks/exhaustive-deps
  // Leaving the mushaf stops the microphone and frees the engine.
  useEffect(
    () => () => {
      void running.current?.stop();
      running.current = null;
      endDiag({});
      // A tasmee left unfinished keeps no recording.
      if (recId.current) {
        finishRecording(recId.current, []);
        removeRecording(recId.current);
        recId.current = null;
      }
      const pl = playerRef.current;
      playerRef.current = null;
      try {
        pl?.pause();
        pl?.remove();
      } catch {
        // already gone
      }
      void releaseEngine();
    },
    [],
  );

  // ---------- Listening to a recording ----------
  const closePlayer = () => {
    const pl = playerRef.current;
    playerRef.current = null;
    try {
      pl?.pause();
      pl?.remove();
    } catch {
      // already gone
    }
    setPlay(null);
  };
  const openPlayer = (rec: TasmeeRecord) => {
    if (!rec.id || !hasRecording(rec.id)) return;
    closePlayer();
    setStep({ k: 'closed' });
    setSummary(null);
    setScope(null);
    setLive(EMPTY_LIVE);
    const tl = readTimeline(rec.id);
    void loadWords(Array.from({ length: Math.min(rec.to - rec.from + 1, 400) }, (_, i) => rec.from + i));
    if (pageOf(rec.from) !== page) goToPage(pageOf(rec.from));
    try {
      const pl = createAudioPlayer({ uri: audioFile(rec.id).uri }, { updateInterval: 200 });
      playerRef.current = pl;
      pl.addListener('playbackStatusUpdate', (st) => {
        if (playerRef.current !== pl) return;
        setPlay((p) => (p ? { ...p, pos: Math.round((st.currentTime ?? 0) * 1000), dur: st.duration ? Math.round(st.duration * 1000) : p.dur, playing: !!st.playing && !st.didJustFinish } : p));
      });
      setPlay({ rec, timeline: tl, pos: 0, dur: rec.ms ?? 0, playing: true, rate: 1, msg: null });
      pl.play();
    } catch {
      setPlay(null);
    }
  };
  const seek = (ms: number) => {
    const pl = playerRef.current;
    if (!pl || !play) return;
    const to = Math.max(0, Math.min(ms, play.dur || ms));
    void pl.seekTo(to / 1000).catch(() => undefined);
    setPlay((p) => (p ? { ...p, pos: to } : p));
  };
  const togglePlay = () => {
    const pl = playerRef.current;
    if (!pl || !play) return;
    if (play.playing) pl.pause();
    else {
      if (play.dur && play.pos >= play.dur - 200) void pl.seekTo(0).catch(() => undefined);
      pl.play();
    }
    setPlay((p) => (p ? { ...p, playing: !p.playing } : p));
  };
  const RATES = [1, 1.25, 1.5, 0.75];
  const nextRate = () => {
    if (!play) return;
    const r = RATES[(RATES.indexOf(play.rate) + 1) % RATES.length];
    try {
      playerRef.current?.setPlaybackRate(r);
    } catch {
      // unsupported: stays at the old speed
    }
    setPlay((p) => (p ? { ...p, rate: r } : p));
  };
  const playWord = play ? wordAtTime(play.timeline, play.pos) : null;
  const toAyah = (dir: -1 | 1) => {
    if (!play) return;
    const g = (playWord?.g ?? play.rec.from) + dir;
    const t = timeOfAyah(play.timeline, g);
    if (t !== null) seek(t);
    else if (dir < 0) seek(0);
  };
  // The page follows the words being heard.
  useEffect(() => {
    if (!playWord) return;
    const p = pageOf(playWord.g);
    if (p !== page) goToPage(p);
  }, [playWord?.g]); // eslint-disable-line react-hooks/exhaustive-deps
  const exportNow = async () => {
    if (!play?.rec.id) return;
    const r = await exportRecording(play.rec.id, fileTitle(play.rec));
    setPlay((p) => (p ? { ...p, msg: r === 'saved' ? s.savedTo(EXPORT_FOLDER) : r === 'failed' ? s.exportFailed : null } : p));
  };
  const deleteNow = () => {
    const id = play?.rec.id;
    closePlayer();
    if (!id) return;
    removeRecording(id);
    updateSettings((x) => ({ ...x, quran: { ...x.quran, tasmee: { ...x.quran.tasmee, history: x.quran.tasmee.history.map((h) => (h.id === id ? { ...h, rec: false } : h)) } } }));
  };

  const colors = useMemo(
    () => ({
      veil: c.chip,
      // The word being read: amber, a hue of its own (Mohamed, 18 Dec: «لون الكلمة اللي بتتقرا قريب
      // أو شبه اللي بعدها»). It was the ayah highlight (c.hl), a pale green beside the veil's pale
      // green (contrast 1.05 to 1.34 between them); amber stands apart from the veil, the page and the
      // slate-blue notes in every look, by day and by night, and keeps the ink readable (5.8 to 11).
      // Islamic review (18 Dec): approved. Amber means «the place of recitation now» and nothing else, like
      // the gold of the ayah being listened to (c.play): never use it, or red, for a mistake or a warning here.
      current: night ? '#6A531A' : '#F0C75A',
      read: 'transparent',
      mark: night ? '#9DB7D6' : '#3E5C80',
      markBg: night ? 'rgba(157,183,214,0.16)' : 'rgba(62,92,128,0.12)',
    }),
    [c, night],
  );
  const playScope: Scope | null = play ? { kind: 'range', from: play.rec.from, to: play.rec.to } : null;
  const marks: WordMarks | null = useMemo(
    () =>
      play && playScope
        ? {
            look: (g, w) => (playWord && playWord.g === g && playWord.w === w ? 'current' : 'plain'),
            addedBefore: () => false,
            wordsOf,
            onWord: () => undefined,
            colors,
          }
        : active && scope
        ? {
            look: (g, w) => lookOf(live, { g, w }, scope, ts.hide),
            addedBefore: (g, w) => addedBefore(live, { g, w }),
            wordsOf,
            onWord: (g, w) => {
              setCard(null);
              setNote({ g, w });
            },
            colors,
          }
        : summary && scope
          ? {
              // After the end: the notes stay on the page until the summary is closed.
              look: (g, w) => lookOf(live, { g, w }, scope, false),
              addedBefore: (g, w) => addedBefore(live, { g, w }),
              wordsOf,
              onWord: (g, w) => {
              setCard(null);
              setNote({ g, w });
            },
              colors,
            }
          : null,
    [active, scope, live, ts.hide, wordsOf, colors, summary, play?.rec.id, playWord?.g, playWord?.w], // eslint-disable-line react-hooks/exhaustive-deps
  );

  const shortRef = (g: number) => s.ayahRef(suraName(refOf(g).sura, lang), refOf(g).aya);
  const rangeLabel = (sc: Scope | null) => {
    if (!sc || sc.kind === 'free') return s.anywhere;
    const a = refOf(sc.from);
    const b = refOf(sc.to);
    return a.sura === b.sura ? s.range(suraName(a.sura, lang), a.aya, b.aya) : `${s.range(suraName(a.sura, lang), a.aya, a.aya)} – ${s.range(suraName(b.sura, lang), b.aya, b.aya)}`;
  };
  /**
   * A recording's file name (Mohamed, 20 Dec): «تسميع - سورة X - الآيات a–b - التاريخ», in Arabic whatever
   * the app's language, with Latin digits so the files sort by date.
   */
  const fileTitle = (r: TasmeeRecord) => {
    const a = refOf(r.from);
    const b = refOf(r.to);
    const d = new Date(r.at);
    const two = (n: number) => String(n).padStart(2, '0');
    const when = `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())} ${two(d.getHours())}-${two(d.getMinutes())}`;
    const ayat = (x: number, y: number) => (x === y ? `الآية ${x}` : `الآيات ${x}–${y}`);
    const where =
      a.sura === b.sura
        ? `سورة ${suraName(a.sura, 'ar')} - ${ayat(a.aya, b.aya)}`
        : `سورة ${suraName(a.sura, 'ar')} الآية ${a.aya} - سورة ${suraName(b.sura, 'ar')} الآية ${b.aya}`;
    return `تسميع - ${where} - ${when}`.replace(/[\\/:*?"<>|]/g, '-');
  };
  const duration = (ms: number) => {
    const secs = Math.max(0, Math.round(ms / 1000));
    return s.minutes(Math.floor(secs / 60), secs % 60);
  };
  const rateText = play ? f.num(String(play.rate)).replace('.', lang === 'ar' ? '٫' : '.') : '';
  const clockOf = (ms: number) => {
    const secs = Math.max(0, Math.floor(ms / 1000));
    return f.num(`${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`);
  };
  const wordText = (at: WordAt) => wordsRef.current.get(at.g)?.[at.w] ?? '';
  // «ارجع إلى الآية N», with the sura named when the passage spans two suras or the tasmee is from anywhere.
  const heldWhere = (g: number) => {
    const r = refOf(g);
    const two = !scope || scope.kind === 'free' || refOf(scope.from).sura !== refOf(scope.to).sura;
    return two ? s.heldWhereIn(r.aya, suraName(r.sura, lang)) : s.heldWhere(r.aya);
  };
  const ignore = (at: WordAt) =>
    setLive((st) => {
      const n = new Map(st.notes);
      for (const x of notesAt(st, at)) n.delete(x.id);
      for (const x of st.notes.values()) if (x.kind === 'added' && x.at.g === at.g && x.at.w === at.w) n.delete(x.id);
      return { ...st, notes: n };
    });

  const Notice = () => (
    <View style={[styles.notice, { borderColor: c.line }]}>
      <Icon name="contents" size={15} color={c.muted} />
      <Text testID="tasmee-notice" style={[styles.noticeText, { color: c.ink }]}>
        {s.notice}
      </Text>
    </View>
  );
  const Btn = ({ label, onPress, testID, primary = true, disabled = false }: { label: string; onPress: () => void; testID: string; primary?: boolean; disabled?: boolean }) => (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={[styles.btn, { backgroundColor: primary ? c.green : c.chip, opacity: disabled ? 0.5 : 1 }]}
    >
      <Text style={[styles.btnText, { color: primary ? c.onGreen : c.ink }]}>{label}</Text>
    </Pressable>
  );
  /** A small action of the player: an icon and a short word, a full touch target. */
  const Chip = ({ testID, icon, label, onPress, after }: { testID: string; icon: IconName; label: string; onPress: () => void; after?: boolean }) => {
    const glyph = <Icon name={icon} size={16} color={c.ink} />;
    return (
      <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={[styles.actChip, { backgroundColor: c.chip }]}>
        {after ? null : glyph}
        <Text style={[styles.small, { color: c.ink }]}>{label}</Text>
        {after ? glyph : null}
      </Pressable>
    );
  };
  const Head = ({ icon, title, body }: { icon: 'mic' | 'down' | 'quran' | 'close'; title: string; body?: string }) => (
    <View style={styles.head}>
      <View style={[styles.headIcon, { backgroundColor: c.chip }]}>
        <Icon name={icon} size={24} color={c.green} />
      </View>
      <Text style={[styles.title, { color: c.ink }]}>{title}</Text>
      {body ? <Text style={[styles.body, { color: c.ink }]}>{body}</Text> : null}
    </View>
  );
  // A sura's share recited, as a ring (its track the chip colour, so it reads in both themes).
  const Ring = ({ value, color, track }: { value: number; color: string; track: string }) => {
    const size = 44;
    const r = (size - 6) / 2;
    const len = 2 * Math.PI * r;
    return (
      <Svg width={size} height={size}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={track} strokeWidth={5} fill="none" />
        {value > 0 ? (
          <Circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            stroke={color}
            strokeWidth={5}
            fill="none"
            strokeLinecap="round"
            strokeDasharray={`${Math.max(0.02, Math.min(1, value)) * len} ${len}`}
            transform={`rotate(-90 ${size / 2} ${size / 2})`}
          />
        ) : null}
      </Svg>
    );
  };
  const Toggle = ({ label, hint, value, onChange, testID }: { label: string; hint: string; value: boolean; onChange: (v: boolean) => void; testID: string }) => (
    <View style={styles.toggle}>
      <View style={styles.flex}>
        <Text style={[styles.rowLabel, { color: c.ink }]}>{label}</Text>
        <Text style={[styles.hint, { color: c.muted }]}>{hint}</Text>
      </View>
      <Switch testID={testID} value={value} onValueChange={onChange} trackColor={{ true: c.green, false: c.line }} thumbColor={c.card} />
    </View>
  );

  const portionAvailable = !!portion || !!settings.wird.plan;
  const choices: { k: Choice; chip: string; hint?: string }[] = [
    { k: 'page', chip: s.page, hint: rangeLabel(scopeOf('page')) },
    ...(portionAvailable ? [{ k: 'wird' as const, chip: s.wird, hint: rangeLabel(scopeOf('wird')) }] : []),
    { k: 'sura', chip: s.sura, hint: suraName(refOf(from ?? PAGE_STARTS[page - 1]).sura, lang) },
    ...(from !== null ? [{ k: 'from' as const, chip: s.chipFrom, hint: shortRef(from) }] : []),
    { k: 'free', chip: s.free, hint: s.freeHint },
  ];

  const sheet = (() => {
    switch (step.k) {
      case 'hafs':
        return (
          <>
            <Head icon="quran" title={s.hafsOnlyTitle} body={s.hafsOnly} />
            <Btn
              testID="tasmee-open-hafs"
              label={s.openHafs}
              onPress={() => {
                setStep({ k: 'closed' });
                openHafs();
              }}
            />
          </>
        );
      case 'intro':
        return (
          <>
            <Head icon="mic" title={s.introTitle} body={s.introBody} />
            <Text style={[styles.body, { color: c.ink }]}>{s.hafsBased}</Text>
            <Text style={[styles.small, { color: c.muted }]}>{s.privacy}</Text>
            <Notice />
            <Btn testID="tasmee-intro-next" label={s.next} onPress={() => setStep({ k: 'mic', denied: false })} />
          </>
        );
      case 'mic':
        return step.denied ? (
          <>
            <Head icon="mic" title={s.micDeniedTitle} body={s.micDenied} />
            <Btn testID="tasmee-open-settings" label={s.openSettings} onPress={() => Linking.openSettings().catch(() => undefined)} />
          </>
        ) : (
          <>
            <Head icon="mic" title={s.micTitle} body={s.micBody} />
            <Btn
              testID="tasmee-mic-allow"
              label={s.micAllow}
              onPress={() => {
                void askMic().then((ok) => (ok ? setStep(haveEngine() ? { k: 'choose' } : { k: 'download', done: 0, total: TASMEE_FIRST_BYTES, busy: false, error: null }) : setStep({ k: 'mic', denied: true })));
              }}
            />
          </>
        );
      case 'download': {
        const total = MB(step.total);
        return (
          <>
            {step.error === 'space' ? (
              <Head icon="down" title={s.spaceTitle} body={s.space(f.num(total + 20))} />
            ) : step.error ? (
              <Head icon="down" title={s.failedTitle} body={s.failed} />
            ) : (
              <Head icon="down" title={s.downloadTitle} body={s.downloadSize(f.num(total))} />
            )}
            {step.busy || step.done > 0 ? (
              <View style={styles.progressWrap}>
                <View style={[styles.track, { backgroundColor: c.chip }]}>
                  <View style={[styles.fill, { backgroundColor: c.green, width: `${Math.round((100 * step.done) / Math.max(1, step.total))}%` }]} />
                </View>
                <Text testID="tasmee-progress" style={[styles.small, { color: c.muted }]}>
                  {s.downloading(f.num(Math.floor(step.done / 1e6)), f.num(total))}
                </Text>
              </View>
            ) : null}
            <Text style={[styles.small, { color: c.muted }]}>{s.downloadHint}</Text>
            <Text style={[styles.small, { color: c.muted }]}>{s.downloadFrom}</Text>
            {step.total === TASMEE_FIRST_BYTES ? <Text style={[styles.small, { color: c.muted }]}>{s.pronExtra(f.num(String(Math.round(TASMEE_VERIFIER.bytes / 1e5) / 10)).replace('.', lang === 'ar' ? '٫' : '.'))}</Text> : null}
            <Btn
              testID="tasmee-download"
              label={step.error ? s.retry : s.download}
              disabled={step.busy}
              onPress={() => void (step.total === TASMEE_VERIFIER.bytes ? download([TASMEE_VERIFIER]) : download())}
            />
          </>
        );
      }
      case 'choose': {
        const picked = choices.find((x) => x.k === choice) ?? choices[0];
        return (
          <>
            <Text style={[styles.title, { color: c.ink }]}>{s.what}</Text>
            {/* Design أ (Mohamed, 19 Dec): what to recite as chips, then the two ways as two large cards. */}
            <View accessibilityRole="radiogroup" style={[styles.chips, styles.centerRow]}>
              {choices.map((x) => {
                const on = x.k === choice;
                return (
                  <Pressable
                    key={x.k}
                    testID={`tasmee-choice-${x.k}`}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: on }}
                    accessibilityHint={x.hint}
                    onPress={() => setChoice(x.k)}
                    style={[styles.keepChip, { borderColor: on ? c.green : c.line, backgroundColor: on ? c.hl : 'transparent' }]}
                  >
                    <Text style={[styles.chipLabel, { color: c.ink }]}>{x.chip}</Text>
                  </Pressable>
                );
              })}
            </View>
            {picked.hint ? (
              <Text testID="tasmee-choice-hint" style={[styles.hint, styles.center, { color: c.muted }]}>
                {picked.k === 'from' ? `${s.fromAyah}: ${picked.hint}` : picked.hint}
              </Text>
            ) : null}
            <View accessibilityRole="radiogroup" style={styles.modeRow}>
              {(
                [
                  { hide: true, label: s.modeReview, hint: s.modeReviewHint, id: 'review', icon: 'scroll' },
                  { hide: false, label: s.modeFollow, hint: s.modeFollowHint, id: 'follow', icon: 'quran' },
                ] as const
              ).map((m) => {
                const on = ts.hide === m.hide;
                return (
                  <Pressable
                    key={m.id}
                    testID={`tasmee-mode-${m.id}`}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: on }}
                    accessibilityLabel={`${m.label}، ${m.hint}`.replace('،', lang === 'ar' ? '،' : ',')}
                    onPress={() => set({ hide: m.hide })}
                    style={[styles.modeCard, { borderColor: on ? c.green : c.line, backgroundColor: on ? c.hl : c.card }]}
                  >
                    <View style={[styles.modeIcon, { backgroundColor: on ? c.green : c.chip }]}>
                      <Icon name={m.icon} size={20} color={on ? c.onGreen : c.green} />
                    </View>
                    <Text style={[styles.rowLabel, styles.center, { color: c.ink }]}>{m.label}</Text>
                    {/* On the chosen card's tint the muted grey falls under 4.5:1: ink there. */}
                    <Text style={[styles.hint, styles.center, { color: on ? c.ink : c.muted }]}>{m.hint}</Text>
                  </Pressable>
                );
              })}
            </View>
            <View style={styles.barRow}>
              <Btn testID="tasmee-begin" label={s.begin} onPress={() => void begin()} />
            </View>
            <Notice />
            {settings.quran.tajweed && tajweedColoursDrawn ? <Text testID="tasmee-tajweed-line" style={[styles.small, styles.center, { color: c.ink }]}>{s.tajweedLine}</Text> : null}
            <Text testID="tasmee-stops-line" style={[styles.small, styles.center, { color: c.ink }]}>{s.stopsLine}</Text>
            <View style={[styles.chips, styles.centerRow]}>
              <Chip testID="tasmee-options-open" icon="sliders" label={s.options} onPress={() => setStep({ k: 'options' })} />
              <Chip testID="tasmee-history-open" icon="history" label={s.history} onPress={() => setStep({ k: 'history' })} />
            </View>
            <Text style={[styles.small, styles.center, { color: c.muted }]}>{s.offline}</Text>
          </>
        );
      }
      case 'options':
        return (
          <>
            <Text style={[styles.title, { color: c.ink }]}>{s.optionsTitle}</Text>
            <View style={[styles.card, { borderColor: c.line, backgroundColor: c.card }]}>
              <Toggle label={s.pron} hint={s.pronHint} value={ts.pron} onChange={(v) => set({ pron: v })} testID="tasmee-pron" />
            </View>
            <View style={[styles.card, { borderColor: c.line, backgroundColor: c.card }]}>
              <Toggle label={s.buzzOpt} hint={s.buzzHint} value={ts.buzz} onChange={(v) => set({ buzz: v })} testID="tasmee-buzz" />
            </View>
            <View style={[styles.card, { borderColor: c.line, backgroundColor: c.card }]}>
              <Toggle label={s.recKeep} hint={s.recKeepHint} value={ts.record === 'yes'} onChange={(v) => set({ record: v ? 'yes' : 'no' })} testID="tasmee-opt-rec-keep" />
              <Text style={[styles.small, { color: c.muted }]}>{s.recLater}</Text>
            </View>
            <Btn testID="tasmee-options-back" label={s.back} primary={false} onPress={() => setStep({ k: 'choose' })} />
          </>
        );
      case 'recAsk':
        return (
          <>
            <Head icon="mic" title={s.recAskTitle} body={s.recAskBody} />
            <View style={styles.barRow}>
              <Btn
                testID="tasmee-rec-no"
                label={s.recDont}
                primary={false}
                onPress={() => {
                  set({ record: 'no' });
                  void begin(step.scope, false, step.byPage);
                }}
              />
              {/* Both choices of equal weight (Islamic review, 18 Dec): the reader's privacy is not nudged. */}
              <Btn
                testID="tasmee-rec-yes"
                label={s.recSave}
                primary={false}
                onPress={() => {
                  set({ record: 'yes' });
                  void begin(step.scope, true, step.byPage);
                }}
              />
            </View>
            <Text style={[styles.small, styles.center, { color: c.muted }]}>{s.recLater}</Text>
          </>
        );
      case 'history': {
        const rep = repeatedPlaces(ts);
        const prog = progressOf(ts.done);
        const week = ayatThisWeek(ts, appNow.getTime());
        // Read with the text shown: apart, never counted as recited from memory (Islamic review, 18 Dec).
        const weekFollow = ayatThisWeek(ts, appNow.getTime(), false);
        const space = usedSpace();
        return (
          <>
            <Text style={[styles.title, { color: c.ink }]}>{s.historyTitle}</Text>
            <View style={styles.statRow}>
              <View testID="tasmee-stat-week" style={[styles.stat, { backgroundColor: c.chip }]}>
                <Text style={[styles.statNum, { color: c.green }]}>{f.num(week)}</Text>
                <Text style={[styles.hint, styles.center, { color: c.ink }]}>{s.weekAyat}</Text>
              </View>
              {/* No counter of places with notes beside it (Islamic review, 18 Dec: it read as a tally of
                  mistakes); the places are listed below as «مواضع للمراجعة». */}
              {weekFollow > 0 ? (
                <View testID="tasmee-stat-follow" style={[styles.stat, { backgroundColor: c.chip }]}>
                  <Text style={[styles.statNum, { color: c.muted }]}>{f.num(weekFollow)}</Text>
                  <Text style={[styles.hint, styles.center, { color: c.ink }]}>{s.weekFollow}</Text>
                </View>
              ) : null}
            </View>

            <View testID="tasmee-progress-card" style={[styles.card, { borderColor: c.line, backgroundColor: c.card }]}>
              <Text style={[styles.rowLabel, { color: c.ink }]}>{s.progressTitle}</Text>
              <View style={styles.statRow}>
                <View style={styles.flex}>
                  {prog.underOne ? (
                    <Text testID="tasmee-progress-percent" style={[styles.statSmall, styles.center, { color: c.green }]}>
                      {s.underOne}
                    </Text>
                  ) : (
                    <Text testID="tasmee-progress-percent" style={[styles.statNum, styles.center, { color: c.green }]}>
                      {`${f.num(prog.percent)}٪`.replace('٪', lang === 'ar' ? '٪' : '%')}
                    </Text>
                  )}
                  <Text style={[styles.hint, styles.center, { color: c.muted }]}>{s.quranPercent}</Text>
                </View>
                <View style={styles.flex}>
                  <Text testID="tasmee-progress-suras" style={[styles.statNum, styles.center, { color: c.green }]}>{f.num(prog.suras)}</Text>
                  <Text style={[styles.hint, styles.center, { color: c.muted }]}>{s.surasDone}</Text>
                </View>
              </View>
              <View style={[styles.track, { backgroundColor: c.chip }]}>
                <View style={[styles.fill, { backgroundColor: c.green, width: `${prog.underOne ? 0.6 : Math.min(100, prog.percent)}%` }]} />
              </View>
              {prog.bySura.slice(0, 40).map((x) => (
                <View key={x.sura} testID={`tasmee-sura-${x.sura}`} style={styles.suraRow}>
                  <Text numberOfLines={1} style={[styles.hint, styles.suraName, { color: c.ink }]}>
                    {suraName(x.sura, lang)}
                  </Text>
                  <View style={[styles.track, styles.flex, { backgroundColor: c.chip }]}>
                    <View style={[styles.fill, { backgroundColor: x.done === x.of ? c.green : c.gold ?? c.green, width: `${Math.round((100 * x.done) / x.of)}%` }]} />
                  </View>
                  <Text style={[styles.hint, { color: c.muted }]}>{s.ofAyat(x.done, x.of)}</Text>
                </View>
              ))}
              <Text style={[styles.small, { color: c.muted }]}>{s.progressHint}</Text>
              <Chip testID="tasmee-suras-open" icon="quran" label={s.surasOpen} onPress={() => setStep({ k: 'suras', sort: 'mushaf' })} after />
            </View>

            {rep.length ? <Text style={[styles.rowLabel, { color: c.ink }]}>{s.repeated}</Text> : null}
            {rep.map((r) => (
              <Pressable
                key={`${r.at.g}:${r.at.w}`}
                accessibilityRole="button"
                testID={`tasmee-repeated-${r.at.g}-${r.at.w}`}
                onPress={() => {
                  setStep({ k: 'closed' });
                  goToPage(pageOf(r.at.g));
                }}
                style={({ pressed }) => [styles.placeCard, { borderColor: c.line, backgroundColor: pressed ? c.hl : c.card }]}
              >
                <Text accessibilityLanguage="ar" style={[styles.word, { color: c.ink }]}>
                  {wordText(r.at)}
                </Text>
                <View style={styles.flex}>
                  <Text style={[styles.hint, { color: c.ink }]}>{shortRef(r.at.g)}</Text>
                  <Text style={[styles.hint, { color: c.muted }]}>{f.times(r.times)}</Text>
                </View>
                <Text style={[styles.hint, { color: c.green }]}>{`${s.review} ›`}</Text>
              </Pressable>
            ))}

            <Text style={[styles.rowLabel, { color: c.ink }]}>{s.sessions}</Text>
            {ts.history.length === 0 ? <Text style={[styles.body, { color: c.muted }]}>{s.historyEmpty}</Text> : null}
            {ts.history.map((h, i) => {
              const can = !!h.id && !!h.rec && hasRecording(h.id);
              // Older tasmees kept only the two totals: shown as they were counted.
              const chips = h.counts
                ? (['different', 'notHeard', 'added', 'pron'] as const).map((x) => `${s.countsShort[x]} ${f.num(h.counts![x])}`)
                : [s.memoNotes(h.memo), s.pronNotes(h.pron)];
              return (
                <View key={i} testID={`tasmee-record-${i}`} style={[styles.card, { borderColor: c.line, backgroundColor: c.card }]}>
                  <View style={styles.barRow}>
                    <View style={styles.flex}>
                      <Text style={[styles.rowLabel, { color: c.ink }]}>{rangeLabel({ kind: 'range', from: h.from, to: h.to })}</Text>
                      <Text style={[styles.hint, { color: c.muted }]}>
                        {[`${f.gregorian(new Date(h.at))} ${f.clock(new Date(h.at))}`, ...(h.ms ? [duration(h.ms)] : [])].join(lang === 'ar' ? '، ' : ', ')}
                      </Text>
                    </View>
                    {can ? (
                      <Pressable
                        testID={`tasmee-play-${i}`}
                        accessibilityRole="button"
                        accessibilityLabel={s.listen}
                        onPress={() => openPlayer(h)}
                        style={[styles.playBtn, { backgroundColor: c.green }]}
                      >
                        <Icon name="play" size={18} color={c.onGreen} />
                      </Pressable>
                    ) : (
                      <Text style={[styles.small, { color: c.muted }]}>{s.noRec}</Text>
                    )}
                  </View>
                  <View style={styles.chips}>
                    {chips.map((x) => (
                      <View key={x} style={[styles.chip, { backgroundColor: c.chip }]}>
                        <Text style={[styles.small, { color: c.ink }]}>{x}</Text>
                      </View>
                    ))}
                  </View>
                  {can || (testBuild && h.id && hasDiag(h.id)) ? (
                    <View style={styles.chips}>
                      {can ? (
                        <Chip
                          testID={`tasmee-record-share-${i}`}
                          icon="share"
                          label={s.share}
                          onPress={() => {
                            setRowMsg(null);
                            void shareRecording(h.id!, fileTitle(h)).then((x) => x === 'failed' && setRowMsg({ i, text: s.shareFailed }));
                          }}
                        />
                      ) : null}
                      {testBuild && h.id && hasDiag(h.id) ? (
                        <Chip
                          testID={`tasmee-record-diag-${i}`}
                          icon="share"
                          label={s.exportDiag}
                          onPress={() => {
                            setRowMsg(null);
                            void shareDiag(h.id!, `${fileTitle(h)} - تشخيص`).then((x) => x === 'failed' && setRowMsg({ i, text: s.shareFailed }));
                          }}
                        />
                      ) : null}
                    </View>
                  ) : null}
                  {testBuild && h.id && hasDiag(h.id) ? <Text style={[styles.small, { color: c.muted }]}>{s.exportDiagNote}</Text> : null}
                  {rowMsg?.i === i ? <Text style={[styles.small, { color: c.muted }]}>{rowMsg.text}</Text> : null}
                </View>
              );
            })}

            <View testID="tasmee-rec-settings" style={[styles.card, { borderColor: c.line, backgroundColor: c.card }]}>
              <Text style={[styles.rowLabel, { color: c.ink }]}>{s.recSettings}</Text>
              <Toggle label={s.recKeep} hint={s.recKeepHint} value={ts.record === 'yes'} onChange={(v) => set({ record: v ? 'yes' : 'no' })} testID="tasmee-rec-keep" />
              <Text style={[styles.hint, { color: c.ink }]}>{s.keepFor}</Text>
              <View accessibilityRole="radiogroup" style={styles.chips}>
                {KEEP_DAYS.map((d) => {
                  const on = ts.keepDays === d;
                  return (
                    <Pressable
                      key={d}
                      testID={`tasmee-keep-${d}`}
                      accessibilityRole="radio"
                      accessibilityState={{ selected: on }}
                      onPress={() => set({ keepDays: d })}
                      style={[styles.keepChip, { borderColor: on ? c.green : c.line, backgroundColor: on ? c.hl : 'transparent' }]}
                    >
                      <Text style={[styles.small, { color: c.ink }]}>{s.keepDays[d]}</Text>
                    </Pressable>
                  );
                })}
              </View>
              {space.count ? <Text testID="tasmee-rec-used" style={[styles.hint, { color: c.muted }]}>{s.used(space.count, f.num(String(Math.round(space.bytes / 1e5) / 10)).replace('.', lang === 'ar' ? '٫' : '.'))}</Text> : null}
              {testBuild ? (
                <Text testID="tasmee-rec-diag" style={[styles.small, { color: c.muted }]}>
                  {s.recDiag(space.count, Math.round(space.bytes / 1024), lastRecording().started, lastRecording().ms === null ? null : Math.round((lastRecording().ms ?? 0) / 1000), lastRecording().error)}
                  {lastCompression() ? ` ${s.recSize(Math.round(lastCompression()!.wav / 1024), Math.round(lastCompression()!.m4a / 1024))}` : ''}
                </Text>
              ) : null}
              {space.count ? (
                <Btn
                  testID="tasmee-rec-delete-all"
                  label={s.deleteAllRec}
                  primary={false}
                  onPress={() => {
                    removeAllRecordings();
                    set({ history: ts.history.map((h) => (h.rec ? { ...h, rec: false } : h)) });
                    setStep({ k: 'history' });
                  }}
                />
              ) : null}
              <Text style={[styles.small, { color: c.muted }]}>{s.lightHint}</Text>
              <Text style={[styles.small, { color: c.muted }]}>{s.exportHint(EXPORT_FOLDER)}</Text>
            </View>

            {/* The way back for the home card hidden by a long press (Islamic review, 18 Dec). */}
            <View style={[styles.card, { borderColor: c.line, backgroundColor: c.card }]}>
              <Toggle label={s.homeCardShow} hint={s.homeCardHint} value={ts.homeCard} onChange={(v) => set({ homeCard: v })} testID="tasmee-home-card" />
            </View>
            <Text style={[styles.small, { color: c.muted }]}>{s.historyPrivacy}</Text>
            {ts.history.length ? (
              <Btn
                testID="tasmee-clear"
                label={s.clearHistory}
                primary={false}
                onPress={() => {
                  removeAllRecordings();
                  set({ history: [], weak: {} });
                }}
              />
            ) : null}
            <Btn
              testID="tasmee-remove-files"
              label={s.removeFiles}
              primary={false}
              onPress={() => {
                deleteEngine();
                set({ ready: false });
                setStep({ k: 'closed' });
              }}
            />
          </>
        );
      }
      case 'suras': {
        // «السور المسمَّعة» (Mohamed, 19 Dec): one row per sura recited in, from «مراجعة الحفظ».
        const list = recitedSuras(ts, step.sort);
        return (
          <>
            <Text style={[styles.title, { color: c.ink }]}>{s.surasTitle}</Text>
            <Text style={[styles.small, styles.center, { color: c.muted }]}>{s.surasHint}</Text>
            {list.length ? (
              <View style={[styles.chips, styles.centerRow]} accessibilityRole="radiogroup">
                {(['mushaf', 'recent'] as const).map((k) => {
                  const on = step.sort === k;
                  return (
                    <Pressable
                      key={k}
                      testID={`tasmee-suras-sort-${k}`}
                      accessibilityRole="radio"
                      accessibilityState={{ selected: on }}
                      onPress={() => setStep({ k: 'suras', sort: k })}
                      style={[styles.keepChip, { borderColor: on ? c.green : c.line, backgroundColor: on ? c.hl : 'transparent' }]}
                    >
                      <Text style={[styles.small, { color: c.ink }]}>{k === 'mushaf' ? s.sortMushaf : s.sortRecent}</Text>
                    </Pressable>
                  );
                })}
              </View>
            ) : (
              <View testID="tasmee-suras-empty" style={styles.head}>
                <View style={[styles.headIcon, { backgroundColor: c.chip }]}>
                  <Icon name="quran" size={24} color={c.green} />
                </View>
                <Text style={[styles.body, styles.center, { color: c.muted }]}>{s.surasEmpty}</Text>
              </View>
            )}
            {list.map((x) => {
              const complete = x.next === null;
              const go = x.next ?? SURAS[x.sura - 1].start;
              const name = suraName(x.sura, lang);
              // Under one percent: «أقل من ١٪», never 0 (19 Dec, as on the home card).
              const pct = percentDone(x.done, x.of);
              return (
                <Pressable
                  key={x.sura}
                  testID={`tasmee-suras-row-${x.sura}`}
                  accessibilityRole="button"
                  accessibilityLabel={[s.surasA11y(name, x.done, x.of), ...(complete ? [s.suraDone, s.fromStart] : [s.goOn(refOf(go).aya)])].join(lang === 'ar' ? '، ' : ', ')}
                  onPress={() => {
                    goToPage(pageOf(go));
                    setFrom(go);
                    setChoice('from');
                    setStep({ k: 'choose' });
                  }}
                  style={({ pressed }) => [styles.suraCard, { borderColor: c.line, backgroundColor: pressed ? c.hl : c.card }]}
                >
                  <View style={styles.ring}>
                    <Ring value={x.done / x.of} color={complete ? c.green : (c.gold ?? c.green)} track={c.chip} />
                    {/* «سُمِّعت آياتها كلها» is the check's (and the row's) spoken label: as a badge beside the
                        name it did not fit at 320 px and font scale 1.3 in every language (19 Dec). */}
                    {complete ? (
                      <View testID={`tasmee-suras-done-${x.sura}`} accessible accessibilityLabel={s.suraDone} style={styles.ringMark}>
                        <Icon name="check" size={18} color={c.green} />
                      </View>
                    ) : null}
                  </View>
                  <View style={styles.flex}>
                    <View style={styles.barRow}>
                      <Text numberOfLines={1} style={[styles.rowLabel, styles.flexShrink, { color: c.ink }]}>
                        {name}
                      </Text>
                    </View>
                    <Text style={[styles.hint, { color: c.muted }]}>
                      {[`${s.ofAyat(x.done, x.of)} (${pct === null ? s.underOne : `${f.num(pct)}${lang === 'ar' ? '٪' : '%'}`})`, ...(x.last ? [s.lastOn(f.gregorian(new Date(x.last)))] : [])].join(lang === 'ar' ? '، ' : ', ')}
                    </Text>
                    <Text style={[styles.small, { color: c.green }]}>{`${complete ? s.fromStart : s.goOn(refOf(go).aya)} ›`}</Text>
                  </View>
                </Pressable>
              );
            })}
            <Btn testID="tasmee-suras-back" label={s.back} primary={false} onPress={() => setStep({ k: 'history' })} />
          </>
        );
      }
      case 'failed':
        return (
          <>
            <Head icon="close" title={s.engineFailedTitle} body={s.engineFailed} />
            <Btn testID="tasmee-failed-close" label={s.close} onPress={() => setStep({ k: 'closed' })} />
          </>
        );
      default:
        return null;
    }
  })();

  const noteFor = note ? notesAt(live, note) : [];
  const addedHere = note ? [...live.notes.values()].filter((x) => x.kind === 'added' && x.at.g === note.g && x.at.w === note.w) : [];
  const shownNotes = [...noteFor.filter((x) => x.kind !== 'added'), ...addedHere];
  const counts = summary ? countsOf(summary.notes) : null;
  // The ayahs the summary covers (only as far as the phone followed).
  const heard = summary && summary.scope.kind === 'range' && (summary.reached || summary.pages) ? summary.scope.to - summary.scope.from + 1 : 0;
  // The ayahs recited today, from the history on the phone (no streaks, no comparison).
  const todayAyat = ayatToday(ts, Date.now());

  const cardNote = card ? live.notes.get(card) ?? null : null;
  // «الآية x من y» on the bar: where the reader is in the passage chosen.
  const ayahOf: [number, number, number] | null = (() => {
    if (!scope || scope.kind !== 'range') return null;
    const g = Math.max(scope.from, Math.min(scope.to, live.current?.g ?? live.furthest?.g ?? scope.from));
    return [g - scope.from + 1, scope.to - scope.from + 1, g];
  })();

  const ui: ReactNode = (
    <>
      <BottomSheet visible={step.k !== 'closed'} onClose={() => step.k !== 'download' || !step.busy ? setStep({ k: 'closed' }) : undefined} background={c.card} rtl={rtl} testID="tasmee-sheet">
        <ScrollView style={styles.scroll} contentContainerStyle={styles.sheetBody}>
          {sheet}
        </ScrollView>
      </BottomSheet>

      {active ? (
        <View pointerEvents="box-none" style={styles.floatWrap}>
          {/* The note as a small dark card above the bar (design أ): the kind and the word; touching it opens
              the note. Its place is kept for the whole tasmee, empty when there is no note, so the page never
              changes height while the reader recites (Islamic review, 19 Dec). */}
          <View testID="tasmee-note-slot" pointerEvents="box-none" style={styles.noteSlot}>
          {live.hold ? (
            // Stopped at a word left out (19 Dec): it stays until the reader goes back to it or carries on. With
            // the text hidden the word is not written here either: only the ayah it is in (and the sura, when the
            // passage spans two or the tasmee is from anywhere), unless the reader asks to see it.
            <View testID="tasmee-held-card" accessibilityLiveRegion="polite" style={[styles.noteCard, styles.cardWide, { backgroundColor: night ? '#2B3A32' : '#1F2B25' }]}>
              <View style={[styles.noteCardBody, styles.flex]}>
                {ts.hide && !live.prompted.has(keyOf(live.hold.at)) ? (
                  <Text testID="tasmee-held-text" numberOfLines={2} maxFontSizeMultiplier={CARD_SCALE} style={[styles.hint, styles.flexShrink, { color: '#F2F4EF' }]}>
                    {heldWhere(live.hold.at.g)}
                  </Text>
                ) : (
                  // With the word shown, touching it opens its note (a different word: what the phone heard).
                  <Pressable
                    testID="tasmee-held-open"
                    accessibilityRole="button"
                    accessibilityHint={s.noteCardHint}
                    disabled={!notesAt(live, live.hold.at).length}
                    onPress={() => live.hold && setNote(live.hold.at)}
                    style={[styles.noteCardBody, styles.flexShrink]}
                  >
                    <Text numberOfLines={2} maxFontSizeMultiplier={CARD_SCALE} style={[styles.hint, styles.flexShrink, { color: '#F2F4EF' }]}>{live.hold.kind === 'different' ? s.kinds.different : s.kinds.notHeard}</Text>
                    <Text testID="tasmee-held-text" numberOfLines={1} accessibilityLanguage="ar" maxFontSizeMultiplier={CARD_SCALE} style={[styles.cardWord, { color: '#FFFFFF' }]}>
                      {wordText(live.hold.at)}
                    </Text>
                  </Pressable>
                )}
              </View>
              {ts.hide && !live.prompted.has(keyOf(live.hold.at)) ? (
                <Pressable testID="tasmee-held-show" accessibilityRole="button" accessibilityLabel={s.prompt} accessibilityHint={s.promptHint} onPress={() => setLive((st) => promptHeld(st))} style={styles.cardBtn}>
                  <View style={styles.cardPill}>
                    <Text numberOfLines={1} maxFontSizeMultiplier={CARD_SCALE} style={[styles.cardPillText, { color: '#FFFFFF' }]}>{s.promptShort}</Text>
                  </View>
                </Pressable>
              ) : null}
              <Pressable testID="tasmee-held-go" accessibilityRole="button" accessibilityLabel={s.heldGo} onPress={() => setLive((st) => releaseHold(st))} style={styles.cardBtn}>
                <View style={styles.cardPill}>
                  <Text numberOfLines={1} maxFontSizeMultiplier={CARD_SCALE} style={[styles.cardPillText, { color: '#FFFFFF' }]}>{s.heldGoShort}</Text>
                </View>
              </Pressable>
            </View>
          ) : cardNote ? (
            <View testID="tasmee-note-card" style={[styles.noteCard, { backgroundColor: night ? '#2B3A32' : '#1F2B25' }]}>
              <Pressable
                testID="tasmee-note-card-open"
                accessibilityRole="button"
                accessibilityHint={s.noteCardHint}
                onPress={() => {
                  setNote(cardNote.at);
                  setCard(null);
                }}
                style={styles.noteCardBody}
              >
                <Icon name="contents" size={16} color="#9DB7D6" />
                <Text numberOfLines={2} maxFontSizeMultiplier={CARD_SCALE} style={[styles.hint, styles.flexShrink, { color: '#F2F4EF' }]}>{cardNote.kind === 'added' ? s.addedBefore : s.kinds[cardNote.kind]}</Text>
                {cardNote.kind !== 'added' || wordText(cardNote.at) ? (
                  <Text numberOfLines={1} accessibilityLanguage="ar" maxFontSizeMultiplier={CARD_SCALE} style={[styles.cardWord, { color: '#FFFFFF' }]}>
                    {wordText(cardNote.at)}
                  </Text>
                ) : null}
              </Pressable>
              <Pressable testID="tasmee-note-card-hide" accessibilityRole="button" accessibilityLabel={s.dismiss} onPress={() => setCard(null)} style={styles.noteCardClose}>
                <Icon name="close" size={16} color="#C9D2CC" />
              </Pressable>
            </View>
          ) : null}
          </View>
          <View testID="tasmee-bar" style={[styles.float, { backgroundColor: c.panel, borderColor: c.line }]}>
            <View style={styles.floatRow}>
              {/* The small wave of the voice; a still dot where motion is reduced. */}
              <View accessible={false} importantForAccessibility="no-hide-descendants" style={styles.wave}>
                {still || status !== 'listening' ? (
                  <View style={[styles.dot, { backgroundColor: status === 'listening' ? c.green : c.line }]} />
                ) : (
                  [0.6, 1, 0.8, 1, 0.6].map((k, i) => <View key={i} style={[styles.waveBar, { backgroundColor: c.green, height: 4 + Math.round(k * level * 3.2) }]} />)
                )}
              </View>
              <View style={styles.floatText}>
                <Text testID="tasmee-status" numberOfLines={1} style={[styles.barTitle, { color: c.ink }]}>
                  {status === 'loading' ? s.loading : status === 'paused' ? s.paused : live.hold ? (live.hold.kind === 'different' ? s.kinds.different : s.held) : live.tracking === 'locked' ? s.listening : s.finding}
                </Text>
                {/* «الصوت منخفض» takes the ayah line's place, so the bar keeps its height. */}
                <Text testID="tasmee-bar-title" numberOfLines={1} style={[styles.hint, { color: quiet && status === 'listening' ? c.ink : c.muted }]}>
                  {quiet && status === 'listening' ? s.quietShort : ayahOf ? s.listeningAyah(refOf(ayahOf[2]).aya, ayahOf[0], ayahOf[1]) : rangeLabel(scope)}
                </Text>
              </View>
              <View style={styles.floatBtns}>
                {status === 'paused' ? (
                  <Pressable testID="tasmee-resume" accessibilityRole="button" accessibilityLabel={s.resume} onPress={resume} style={[styles.iconBtn, { backgroundColor: c.chip }]}>
                    <Icon name="play" size={18} color={c.ink} />
                  </Pressable>
                ) : (
                  <Pressable
                    testID="tasmee-pause"
                    accessibilityRole="button"
                    accessibilityLabel={s.pause}
                    accessibilityState={{ disabled: status !== 'listening' }}
                    disabled={status !== 'listening'}
                    onPress={pause}
                    style={[styles.iconBtn, { backgroundColor: c.chip, opacity: status !== 'listening' ? 0.5 : 1 }]}
                  >
                    <Icon name="pause" size={18} color={c.ink} />
                  </Pressable>
                )}
                <Pressable
                  testID="tasmee-finish"
                  accessibilityRole="button"
                  accessibilityState={{ disabled: status === 'loading' }}
                  disabled={status === 'loading'}
                  onPress={() => void finish()}
                  style={[styles.finishBtn, { backgroundColor: c.green, opacity: status === 'loading' ? 0.5 : 1 }]}
                >
                  <Text style={[styles.btnText, { color: c.onGreen }]}>{s.finish}</Text>
                </Pressable>
              </View>
            </View>
            <Text testID="tasmee-bar-notice" style={[styles.barNotice, { color: c.ink }]}>
              {s.noticeShort}
            </Text>
          </View>
        </View>
      ) : null}

      {play ? (
        <ScrollView
          testID="tasmee-player"
          style={[styles.playerWrap, { maxHeight: Math.round(winH * 0.45), backgroundColor: c.panel, borderColor: c.line }]}
          contentContainerStyle={[styles.bar, styles.noBorder]}
        >
          <View style={styles.barRow}>
            <View style={styles.flex}>
              <Text testID="tasmee-player-title" numberOfLines={1} style={[styles.barTitle, { color: c.ink }]}>
                {s.listenTitle}
              </Text>
              <Text numberOfLines={2} style={[styles.hint, { color: c.muted }]}>
                {`${rangeLabel({ kind: 'range', from: play.rec.from, to: play.rec.to })}، ${f.gregorian(new Date(play.rec.at))}`.replace('،', lang === 'ar' ? '،' : ',')}
              </Text>
            </View>
            <Pressable testID="tasmee-player-close" accessibilityRole="button" accessibilityLabel={s.close} onPress={closePlayer} style={[styles.iconBtn, { backgroundColor: c.chip }]}>
              <Icon name="close" size={18} color={c.ink} />
            </Pressable>
          </View>
          <Pressable
            testID="tasmee-seek"
            accessibilityRole="adjustable"
            accessibilityLabel={`${clockOf(play.pos)} / ${clockOf(play.dur)}`}
            accessibilityHint={s.lightHint}
            onLayout={(e) => (seekWidth.current = e.nativeEvent.layout.width)}
            onPress={(e) => {
              const w = seekWidth.current || 1;
              const x = Math.max(0, Math.min(1, e.nativeEvent.locationX / w));
              seek((rtl ? 1 - x : x) * play.dur);
            }}
            style={styles.seek}
          >
            <View style={[styles.track, { backgroundColor: c.chip }]}>
              <View style={[styles.fill, { backgroundColor: c.green, width: `${play.dur ? Math.min(100, (100 * play.pos) / play.dur) : 0}%` }]} />
            </View>
          </Pressable>
          <View style={styles.times}>
            <Text testID="tasmee-player-pos" style={[styles.small, { color: c.muted }]}>{clockOf(play.pos)}</Text>
            {/* The ayahs: before, «آية», after. */}
            <View style={styles.ayahNav}>
              <Pressable testID="tasmee-prev-ayah" accessibilityRole="button" accessibilityLabel={s.prevAyah} onPress={() => toAyah(-1)} style={[styles.chipBtn, { backgroundColor: c.chip }]}>
                <Icon name={rtl ? 'chevronRight' : 'chevronLeft'} size={18} color={c.ink} />
              </Pressable>
              <Text style={[styles.small, { color: c.ink }]}>{s.ayahWord}</Text>
              <Pressable testID="tasmee-next-ayah" accessibilityRole="button" accessibilityLabel={s.nextAyah} onPress={() => toAyah(1)} style={[styles.chipBtn, { backgroundColor: c.chip }]}>
                <Icon name={rtl ? 'chevronLeft' : 'chevronRight'} size={18} color={c.ink} />
              </Pressable>
            </View>
            <Text style={[styles.small, { color: c.muted }]}>{clockOf(play.dur)}</Text>
          </View>
          <View style={styles.barRow}>
            <Pressable testID="tasmee-back5" accessibilityRole="button" accessibilityLabel={s.back5} onPress={() => seek(play.pos - 5000)} style={[styles.iconBtn, { backgroundColor: c.chip }]}>
              <Text style={[styles.btnText, { color: c.ink }]}>{f.num('−5')}</Text>
            </Pressable>
            <Pressable testID="tasmee-toggle" accessibilityRole="button" accessibilityLabel={play.playing ? s.stop : s.play} onPress={togglePlay} style={[styles.iconBtn, styles.flex, { backgroundColor: c.green }]}>
              <Icon name={play.playing ? 'pause' : 'play'} size={20} color={c.onGreen} />
            </Pressable>
            <Pressable testID="tasmee-fwd5" accessibilityRole="button" accessibilityLabel={s.fwd5} onPress={() => seek(play.pos + 5000)} style={[styles.iconBtn, { backgroundColor: c.chip }]}>
              <Text style={[styles.btnText, { color: c.ink }]}>{f.num('+5')}</Text>
            </Pressable>
            <Pressable testID="tasmee-speed" accessibilityRole="button" accessibilityLabel={s.speed(rateText)} onPress={nextRate} style={[styles.iconBtn, { backgroundColor: c.chip }]}>
              <Text style={[styles.btnText, { color: c.ink }]}>{`${rateText}×`}</Text>
            </Pressable>
            <Pressable
              testID="tasmee-more"
              accessibilityRole="button"
              accessibilityLabel={s.moreActions}
              accessibilityState={{ expanded: !!play.more }}
              onPress={() => setPlay((p) => (p ? { ...p, more: !p.more } : p))}
              style={[styles.iconBtn, { backgroundColor: play.more ? c.hl : c.chip }]}
            >
              <Icon name="more" size={18} color={c.ink} />
            </Pressable>
          </View>
          {play.more ? (
            <View style={[styles.chips, styles.centerRow]}>
              <Chip testID="tasmee-export" icon="file" label={s.saveToPhone} onPress={() => void exportNow()} />
              <Chip
                testID="tasmee-share"
                icon="share"
                label={s.share}
                onPress={() => {
                  const r = play.rec;
                  if (r.id) void shareRecording(r.id, fileTitle(r)).then((x) => x === 'failed' && setPlay((p) => (p ? { ...p, msg: s.shareFailed } : p)));
                }}
              />
              <Chip testID="tasmee-delete" icon="close" label={s.deleteRec} onPress={deleteNow} />
            </View>
          ) : null}
          {play.msg ? (
            <Text testID="tasmee-player-msg" style={[styles.hint, { color: c.ink }]}>
              {play.msg}
            </Text>
          ) : null}
        </ScrollView>
      ) : null}

      <BottomSheet visible={!!note && shownNotes.length > 0} onClose={() => setNote(null)} background={c.card} rtl={rtl} testID="tasmee-note">
        {note ? (
          <ScrollView style={styles.scroll} contentContainerStyle={styles.sheetBody}>
            {shownNotes.map((x) => (
              <View key={x.id} style={styles.noteBlock}>
                <Text style={[styles.title, { color: c.ink }]}>
                  {s.kinds[x.kind]}
                  {x.kind === 'pron' ? ` (${s.experimental})` : ''}
                </Text>
                {x.kind === 'pron' && x.pron ? <Text style={[styles.rowLabel, { color: c.ink }]}>{s.pronKinds[x.pron]}</Text> : null}
                {x.kind !== 'added' ? (
                  <View style={styles.repRow}>
                    <Text style={[styles.hint, { color: c.muted }]}>{s.inMushaf}</Text>
                    <Text testID="tasmee-quran-word" accessibilityLanguage="ar" style={[styles.word, { color: c.ink }]}>
                      {wordText(x.at)}
                    </Text>
                  </View>
                ) : null}
                <Text style={[styles.body, { color: c.ink }]}>
                  {x.kind === 'added' ? s.addedText : x.kind === 'different' ? s.differentText : x.kind === 'notHeard' ? s.notHeardText : x.pron ? s.pronText[x.pron] : ''}
                </Text>
                {x.kind === 'pron' && x.pron === 'madd' ? <Text style={[styles.small, { color: c.ink }]}>{s.hafsWays}</Text> : null}
                {twoWaysFits(x, x.at) ? (
                  <Text testID="tasmee-two-ways" style={[styles.small, { color: c.ink }]}>
                    {s.twoWays}
                  </Text>
                ) : null}
              </View>
            ))}
            <Btn
              testID="tasmee-ignore"
              label={s.ignore}
              primary={false}
              onPress={() => {
                ignore(note);
                setNote(null);
              }}
            />
            <Notice />
          </ScrollView>
        ) : null}
      </BottomSheet>

      <BottomSheet
        visible={!!summary && !note}
        onClose={() => {
          setSummary(null);
          setScope(null);
          setLive(EMPTY_LIVE);
        }}
        background={c.card}
        rtl={rtl}
        maxHeight="70%"
        testID="tasmee-summary"
      >
        {summary && counts ? (
          <ScrollView style={styles.scroll} contentContainerStyle={styles.sheetBody}>
            <Text style={[styles.title, { color: c.ink }]}>{s.done}</Text>
            {/* Design أ (Mohamed, 19 Dec): the summary as cards — what was recited, the places to review,
                the recording. */}
            <View testID="tasmee-summary-head" style={[styles.card, styles.headCard, { borderColor: c.line, backgroundColor: c.card }]}>
              {heard > 0 ? <Text testID="tasmee-summary-count" style={[styles.title, { color: c.ink }]}>{s.ayatCount(heard)}</Text> : null}
              {summary.pages && summary.pages[1] > summary.pages[0] ? (
                <Text testID="tasmee-summary-pages" style={[styles.rowLabel, styles.center, { color: c.ink }]}>
                  {s.pagesSpan(summary.pages[0], summary.pages[1])}
                </Text>
              ) : null}
              <Text style={[styles.rowLabel, styles.center, { color: c.ink }]}>{summary.reached || summary.scope.kind === 'free' ? rangeLabel(summary.scope) : rangeLabel(summary.planned)}</Text>
              <Text style={[styles.hint, styles.center, { color: c.muted }]}>
                {summary.hide ? s.modeReview : s.modeFollow}
              </Text>
              {summary.early ? (
                <Text testID="tasmee-followed" style={[styles.hint, styles.center, { color: c.ink }]}>
                  {summary.reached ? s.followedTo(shortRef(summary.reached.g)) : s.followedNone}
                </Text>
              ) : null}
              {todayAyat > 0 ? <Text style={[styles.hint, styles.center, { color: c.muted }]}>{s.today(todayAyat)}</Text> : null}
            </View>

            <View style={[styles.card, { borderColor: c.line, backgroundColor: c.card }]}>
              <Text style={[styles.rowLabel, { color: c.ink }]}>{s.notesTitle}</Text>
              <View style={styles.chips}>
                {(['different', 'notHeard', 'added', 'pron'] as const).map((k) => (
                  <View key={k} style={[styles.countChip, { backgroundColor: c.chip }]}>
                    <Text style={[styles.small, { color: c.ink }]}>
                      {s.counts[k]}
                      {k === 'pron' ? ` (${s.experimental})` : ''}
                    </Text>
                    <Text testID={`tasmee-count-${k}`} style={[styles.rowLabel, { color: c.ink }]}>
                      {f.num(counts[k])}
                    </Text>
                  </View>
                ))}
              </View>
              {summary.notes.length === 0 ? <Text style={[styles.body, { color: c.ink }]}>{s.none}</Text> : <Text style={[styles.rowLabel, { color: c.ink }]}>{s.placesCount(summary.notes.length)}</Text>}
              {summary.notes.slice(0, 30).map((x, i) => (
                <Pressable
                  key={x.id}
                  accessibilityRole="button"
                  accessibilityLabel={`${shortRef(x.at.g)}، ${x.kind === 'added' ? s.addedBefore : s.kinds[x.kind]}، ${s.review}`.replace(/،/g, lang === 'ar' ? '،' : ',')}
                  onPress={() => {
                    goToPage(pageOf(x.at.g));
                    setNote(x.at);
                  }}
                  style={({ pressed }) => [styles.placeCard, { borderColor: c.line, backgroundColor: pressed ? c.hl : 'transparent' }]}
                >
                  <View style={[styles.num, { backgroundColor: c.chip }]}>
                    <Text style={[styles.small, { color: c.ink }]}>{f.num(i + 1)}</Text>
                  </View>
                  <Text testID="tasmee-quran-place" accessibilityLanguage="ar" style={[styles.word, { color: c.ink }]}>
                    {wordText(x.at)}
                  </Text>
                  <View style={styles.flex}>
                    <Text style={[styles.hint, { color: c.ink }]}>{shortRef(x.at.g)}</Text>
                    <Text style={[styles.hint, { color: c.muted }]}>{x.kind === 'added' ? s.addedBefore : s.kinds[x.kind]}</Text>
                    {twoWaysFits(x, x.at) ? (
                      <Text testID="tasmee-summary-two-ways" style={[styles.small, { color: c.ink }]}>
                        {s.twoWays}
                      </Text>
                    ) : null}
                  </View>
                  <Text style={[styles.hint, { color: c.green }]}>{`${s.review} ›`}</Text>
                </Pressable>
              ))}
            </View>

            {summary.rec?.id && summary.rec.rec && hasRecording(summary.rec.id) ? (
              <Pressable
                testID="tasmee-listen"
                accessibilityRole="button"
                accessibilityLabel={s.listen}
                onPress={() => openPlayer(summary.rec!)}
                style={({ pressed }) => [styles.card, styles.recCard, { borderColor: c.line, backgroundColor: pressed ? c.hl : c.card }]}
              >
                <View style={[styles.playBtn, { backgroundColor: c.green }]}>
                  <Icon name="play" size={18} color={c.onGreen} />
                </View>
                <View style={styles.flex}>
                  <Text style={[styles.rowLabel, { color: c.ink }]}>{s.listen}</Text>
                  <Text style={[styles.hint, { color: c.muted }]}>{s.recCard}</Text>
                </View>
              </Pressable>
            ) : null}
            {summary.planned.kind === 'range' ? (
              <View style={styles.barRow}>
                <Btn
                  testID="tasmee-again"
                  label={s.again}
                  primary={false}
                  onPress={() => {
                    // The same passage again, as it was chosen (a sura or a wird stays a sura or a wird).
                    const again = summary.planned;
                    setSummary(null);
                    void begin(again);
                  }}
                />
              </View>
            ) : null}
            <Text testID="tasmee-not-judgment" style={[styles.small, styles.center, { color: c.muted }]}>
              {s.notJudgment}
            </Text>
            <Notice />
          </ScrollView>
        ) : null}
      </BottomSheet>
    </>
  );

  return { open, ui, words: marks, active: active || !!play };
}

const styles = StyleSheet.create({
  scroll: { flexGrow: 0 },
  sheetBody: { gap: 12, paddingBottom: 4, paddingHorizontal: 4 },
  flex: { flex: 1 },
  center: { textAlign: 'center' },
  head: { alignItems: 'center', gap: 8 },
  headIcon: { width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center' },
  title: { fontFamily: FONTS.bold, fontSize: 17, lineHeight: 26, textAlign: 'center', paddingHorizontal: 4 },
  body: { fontFamily: FONTS.regular, fontSize: 14.5, lineHeight: 23, paddingHorizontal: 4 },
  small: { fontFamily: FONTS.regular, fontSize: 12.5, lineHeight: 19 },
  hint: { fontFamily: FONTS.regular, fontSize: 12.5, lineHeight: 19 },
  rowLabel: { fontFamily: FONTS.semibold, fontSize: 14.5, lineHeight: 22 },
  word: { fontFamily: FONTS.mushaf, fontSize: 22, lineHeight: 40 },
  notice: { flexDirection: 'row', gap: 6, alignItems: 'flex-start', borderTopWidth: 1, paddingTop: 8, paddingEnd: 3 },
  noticeText: { flex: 1, fontFamily: FONTS.regular, fontSize: 14, lineHeight: 21 },
  btn: { flex: 1, minHeight: MIN_TOUCH, borderRadius: 12, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12, paddingVertical: 8 },
  btnText: { fontFamily: FONTS.bold, fontSize: 14, textAlign: 'center' },
  toggle: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: MIN_TOUCH },
  choices: { gap: 8 },
  choice: { borderWidth: 1.5, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 8, minHeight: MIN_TOUCH, justifyContent: 'center' },
  progressWrap: { gap: 6 },
  track: { height: 8, borderRadius: 4, overflow: 'hidden' },
  fill: { height: 8, borderRadius: 4 },
  record: { borderBottomWidth: 1, paddingBottom: 8, gap: 2 },
  repRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  place: { flexDirection: 'row', alignItems: 'center', gap: 10, borderBottomWidth: 1, paddingVertical: 6, minHeight: MIN_TOUCH },
  noteBlock: { gap: 6 },
  bar: { borderTopWidth: 1, paddingHorizontal: 12, paddingTop: 6, paddingBottom: 6, gap: 6 },
  barRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  barTitle: { fontFamily: FONTS.bold, fontSize: 14.5 },
  dot: { width: 12, height: 12, borderRadius: 6 },
  statRow: { flexDirection: 'row', gap: 8 },
  stat: { flex: 1, borderRadius: 12, paddingVertical: 8, paddingHorizontal: 6, alignItems: 'center', gap: 2 },
  statNum: { fontFamily: FONTS.bold, fontSize: 22, lineHeight: 30 },
  // «أقل من ١٪»: words, not a number, in the number's place.
  statSmall: { fontFamily: FONTS.bold, fontSize: 15, lineHeight: 30 },
  card: { borderWidth: 1, borderRadius: 14, padding: 10, gap: 8 },
  suraRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  suraCard: { flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1, borderRadius: 14, padding: 12, minHeight: MIN_TOUCH },
  ring: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  ringMark: { position: 'absolute', top: 0, bottom: 0, start: 0, end: 0, alignItems: 'center', justifyContent: 'center' },
  flexShrink: { flexShrink: 1 },
  suraName: { width: 88 },
  playBtn: { width: MIN_TOUCH, height: MIN_TOUCH, borderRadius: MIN_TOUCH / 2, alignItems: 'center', justifyContent: 'center' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  centerRow: { justifyContent: 'center', alignItems: 'center' },
  actChip: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: MIN_TOUCH, borderRadius: 999, paddingHorizontal: 12 },
  chipBtn: { minWidth: MIN_TOUCH, minHeight: MIN_TOUCH, borderRadius: 999, alignItems: 'center', justifyContent: 'center' },
  chip: { borderRadius: 999, paddingHorizontal: 10, paddingVertical: 3 },
  keepChip: { borderWidth: 1.5, borderRadius: 999, paddingHorizontal: 12, minHeight: MIN_TOUCH, justifyContent: 'center' },
  seek: { height: MIN_TOUCH, justifyContent: 'center' },
  times: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 6 },
  ayahNav: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  playerWrap: { borderTopWidth: 1, flexGrow: 0 },
  noBorder: { borderTopWidth: 0 },
  chipLabel: { fontFamily: FONTS.semibold, fontSize: 13.5, lineHeight: 20 },
  modeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  modeCard: { flexGrow: 1, flexBasis: 140, borderWidth: 1.5, borderRadius: 16, padding: 12, gap: 6, alignItems: 'center', minHeight: MIN_TOUCH },
  modeIcon: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  floatWrap: { paddingHorizontal: 10, paddingBottom: 8, paddingTop: 4 },
  // The full notice's size and ink (Islamic review, 19 Dec), without its flex.
  barNotice: { fontFamily: FONTS.regular, fontSize: 14, lineHeight: 21 },
  noteSlot: { height: CARD_H + 6, alignItems: 'center', justifyContent: 'flex-start' },
  floatRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 8, rowGap: 4 },
  floatText: { flexGrow: 1, flexShrink: 1, flexBasis: 150, minWidth: 150 },
  // The buttons take only their own width (the text gets the rest), and go to the end when they wrap.
  floatBtns: { flexDirection: 'row', alignItems: 'center', gap: 8, marginStart: 'auto' },
  float: {
    borderWidth: 1,
    borderRadius: 18,
    paddingHorizontal: 10,
    paddingVertical: 8,
    gap: 4,
    shadowColor: '#000',
    shadowOpacity: 0.12,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
    elevation: 4,
  },
  wave: { width: 34, height: 28, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 2 },
  waveBar: { width: 4, borderRadius: 2 },
  finishBtn: { minHeight: MIN_TOUCH, borderRadius: 12, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 14 },
  noteCard: { flexDirection: 'row', alignItems: 'center', borderRadius: 14, paddingStart: 12, gap: 4, maxWidth: '100%', height: CARD_H, overflow: 'hidden' },
  noteCardBody: { flexDirection: 'row', alignItems: 'center', gap: 8, height: CARD_H, flexShrink: 1 },
  cardWide: { alignSelf: 'stretch' },
  cardBtn: { minHeight: MIN_TOUCH, minWidth: MIN_TOUCH, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 2 },
  cardPill: { borderRadius: 999, paddingHorizontal: 8, paddingVertical: 4, backgroundColor: 'rgba(255,255,255,0.14)' },
  cardPillText: { fontFamily: FONTS.bold, fontSize: 12.5, lineHeight: 19 },
  noteCardClose: { minWidth: MIN_TOUCH, minHeight: MIN_TOUCH, alignItems: 'center', justifyContent: 'center' },
  cardWord: { fontFamily: FONTS.mushaf, fontSize: 20, lineHeight: 34, flexShrink: 0 },
  headCard: { alignItems: 'center', gap: 4 },
  countChip: { flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 2 },
  placeCard: { flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1, borderRadius: 12, paddingHorizontal: 10, paddingVertical: 4, minHeight: MIN_TOUCH },
  num: { width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  recCard: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  iconBtn: { minWidth: MIN_TOUCH, minHeight: MIN_TOUCH, borderRadius: 12, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8 },
});
