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
  placesOf,
  recitedSuras,
  recordTasmee,
  repeatedPlaces,
  twoWaysFits,
  type LiveState,
  type Note,
  type Scope,
  type SuraSort,
  type TasmeeEvent,
  type WordAt,
} from '../../domain/tasmee';
import { pageOf, refOf, todayOf, TOTAL_AYAHS, type Portion } from '../../domain/wird';
import { downloadEngine, haveEngine, haveFile, releaseEngine, startTasmee, TasmeeDownloadError, deleteEngine, type Running } from '../../services/tasmee';
import {
  audioFile,
  EXPORT_FOLDER,
  exportRecording,
  finishRecording,
  hasRecording,
  newRecordingId,
  purgeRecordings,
  readTimeline,
  removeAllRecordings,
  removeRecording,
  shareRecording,
  startRecording,
  timeOfAyah,
  usedSpace,
  lastRecording,
  wordAtTime,
  type TimelineStep,
} from '../../services/tasmeeRecordings';
import { useApp } from '../../state/AppState';
import { BottomSheet } from '../components/BottomSheet';
import { Icon, type IconName } from '../components/Icon';
import type { MushafColors } from './mushafArt';
import type { WordMarks } from './MushafPage';
import { suraName } from '../quranUi';
import { FONTS, MIN_TOUCH } from '../theme';
import { useUi } from '../useUi';
import { useTestBuild } from '../useTestBuild';
import Svg, { Circle } from 'react-native-svg';

type Choice = 'free' | 'page' | 'from' | 'sura' | 'wird';
type Step =
  | { k: 'closed' }
  | { k: 'hafs' }
  | { k: 'intro' }
  | { k: 'mic'; denied: boolean }
  | { k: 'download'; done: number; total: number; busy: boolean; error: 'network' | 'space' | 'size' | null }
  | { k: 'choose' }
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
  /** After a tasmee: what was followed (to the furthest word reached), the passage chosen, and where the phone stopped following. */
  const [summary, setSummary] = useState<{ scope: Scope; planned: Scope; notes: Note[]; reached: WordAt | null; early: boolean; rec: TasmeeRecord | null; pages?: [number, number] | null } | null>(null);
  // The pages already finished in a page tasmee carried on: where it began and their notes.
  const chain = useRef<{ from: number | null; plannedFrom: number | null; notes: Note[] } | null>(null);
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
  const liveRef = useRef(live);
  liveRef.current = live;
  const wordsRef = useRef(words);
  wordsRef.current = words;
  const quietSince = useRef<number | null>(null);
  const pronRef = useRef(ts.pron);
  const active = status !== 'off';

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
    if (byPage !== true) chain.current = null;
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
    // One sura's ayahs: the engine knows the words to expect; anything else it finds by listening.
    const a = sc.kind === 'range' ? refOf(sc.from) : null;
    const b = sc.kind === 'range' ? refOf(sc.to) : null;
    const passage = a && b && a.sura === b.sura ? { surah: a.sura, fromAyah: a.aya, toAyah: b.aya } : null;
    try {
      const r = await startTasmee(
        passage,
        ts.pron,
        (events: TasmeeEvent[]) => {
          setLive((st) => {
            const next = applyEvents(st, events, wordsOf, pronRef.current, sc);
            // The timeline of the recording: when the engine moved to a new word.
            const c = next.current;
            const last = timeline.current[timeline.current.length - 1];
            if (recId.current && c && (!last || last[1] !== c.g || last[2] !== c.w)) timeline.current.push([Math.round(elapsed()), c.g, c.w]);
            return next;
          });
        },
        (db) => {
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

  const pause = () => {
    running.current?.pause();
    if (clock.current.since !== null) clock.current = { acc: elapsed(), since: null };
    setStatus('paused');
  };
  const resume = () => {
    if (running.current?.resume()) {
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
    let rec: TasmeeRecord | null = null;
    if (span) {
      // The progress: ayahs whose every word the phone followed (Mohamed, 18 Dec).
      const followed = followedAyahs(st.read, span.from, span.to, wordsOf);
      const now = Date.now();
      updateSettings((x) => {
        // The mode it was recited in: only «مراجعة الحفظ» counts as recited from memory (progress, the
        // home card, the day's and week's ayahs). Islamic review, 18 Dec: reading with the text shown
        // is not tasmee, and counting it would tell the reader he memorised what he read.
        const fromMemory = x.quran.tasmee.hide;
        const t0 = recordTasmee(x.quran.tasmee, now, span.from, span.to, notes, { id: id ?? undefined, ms: kept ? recMs : took, rec: kept, hide: fromMemory });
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
      };
    } else {
      chain.current = null;
      const from = before?.from ?? null;
      const allNotes = before ? [...before.notes, ...notes] : notes;
      const scopeNow: Scope = span ? { kind: 'range', from: from ?? span.from, to: span.to } : from !== null && reached ? { kind: 'range', from, to: reached.g } : sc;
      const planned: Scope = before?.plannedFrom != null && sc.kind === 'range' ? { kind: 'range', from: before.plannedFrom, to: sc.to } : sc;
      setSummary({ scope: scopeNow, planned, notes: allNotes, reached, early, rec, pages: before && scopeNow.kind === 'range' ? [pageOf(scopeNow.from), pageOf(scopeNow.to)] : null });
    }
    setNote(null);
    setQuiet(false);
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
            onWord: (g, w) => setNote({ g, w }),
            colors,
          }
        : summary && scope
          ? {
              // After the end: the notes stay on the page until the summary is closed.
              look: (g, w) => lookOf(live, { g, w }, scope, false),
              addedBefore: (g, w) => addedBefore(live, { g, w }),
              wordsOf,
              onWord: (g, w) => setNote({ g, w }),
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
  /** A recording's file name: the passage and when (Latin digits, so the files sort by date). */
  const fileTitle = (r: TasmeeRecord) => {
    const a = refOf(r.from);
    const b = refOf(r.to);
    const d = new Date(r.at);
    const two = (n: number) => String(n).padStart(2, '0');
    const when = `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())} ${two(d.getHours())}-${two(d.getMinutes())}`;
    const where = a.sura === b.sura ? `${suraName(a.sura, 'ar')} ${a.aya}-${b.aya}` : `${suraName(a.sura, 'ar')} ${a.aya} - ${suraName(b.sura, 'ar')} ${b.aya}`;
    return `${s.title} ${where} ${when}`.replace(/[\\/:*?"<>|]/g, '-');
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
  const choices: { k: Choice; label: string; hint?: string }[] = [
    { k: 'free', label: s.free, hint: s.freeHint },
    ...(from !== null ? [{ k: 'from' as const, label: s.fromAyah, hint: shortRef(from) }] : []),
    { k: 'page', label: s.page, hint: rangeLabel(scopeOf('page')) },
    { k: 'sura', label: s.sura, hint: suraName(refOf(from ?? PAGE_STARTS[page - 1]).sura, lang) },
    ...(portionAvailable ? [{ k: 'wird' as const, label: s.wird, hint: rangeLabel(scopeOf('wird')) }] : []),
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
      case 'choose':
        return (
          <>
            <Text style={[styles.title, { color: c.ink }]}>{s.what}</Text>
            <View accessibilityRole="radiogroup" style={styles.choices}>
              {choices.map((x) => {
                const on = x.k === choice;
                return (
                  <Pressable
                    key={x.k}
                    testID={`tasmee-choice-${x.k}`}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: on }}
                    onPress={() => setChoice(x.k)}
                    style={[styles.choice, { borderColor: on ? c.green : c.line, backgroundColor: on ? c.hl : 'transparent' }]}
                  >
                    <Text style={[styles.rowLabel, { color: c.ink }]}>{x.label}</Text>
                    {x.hint ? <Text style={[styles.hint, { color: on ? c.ink : c.muted }]}>{x.hint}</Text> : null}
                  </Pressable>
                );
              })}
            </View>
            <Text style={[styles.rowLabel, { color: c.ink }]}>{s.mode}</Text>
            <View accessibilityRole="radiogroup" style={styles.choices}>
              {(
                [
                  { hide: true, label: s.modeReview, hint: s.modeReviewHint, id: 'review' },
                  { hide: false, label: s.modeFollow, hint: s.modeFollowHint, id: 'follow' },
                ] as const
              ).map((m) => {
                const on = ts.hide === m.hide;
                return (
                  <Pressable
                    key={m.id}
                    testID={`tasmee-mode-${m.id}`}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: on }}
                    onPress={() => set({ hide: m.hide })}
                    style={[styles.choice, { borderColor: on ? c.green : c.line, backgroundColor: on ? c.hl : 'transparent' }]}
                  >
                    <Text style={[styles.rowLabel, { color: c.ink }]}>{m.label}</Text>
                    {/* On the chosen card's tint the muted grey falls under 4.5:1: ink there. */}
                    <Text style={[styles.hint, { color: on ? c.ink : c.muted }]}>{m.hint}</Text>
                  </Pressable>
                );
              })}
            </View>
            <Toggle label={s.pron} hint={s.pronHint} value={ts.pron} onChange={(v) => set({ pron: v })} testID="tasmee-pron" />
            <Btn testID="tasmee-begin" label={s.begin} onPress={() => void begin()} />
            <Text style={[styles.small, styles.center, { color: c.muted }]}>{s.offline}</Text>
            <Btn testID="tasmee-history-open" label={s.history} primary={false} onPress={() => setStep({ k: 'history' })} />
            <Notice />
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
                style={[styles.place, { borderColor: c.line }]}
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
              const pct = Math.floor((100 * x.done) / x.of);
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
                      {[`${s.ofAyat(x.done, x.of)} (${f.num(pct)}${lang === 'ar' ? '٪' : '%'})`, ...(x.last ? [s.lastOn(f.gregorian(new Date(x.last)))] : [])].join(lang === 'ar' ? '، ' : ', ')}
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
  // The ayahs recited today, from the history on the phone (no streaks, no comparison).
  const todayAyat = ayatToday(ts, Date.now());

  const ui: ReactNode = (
    <>
      <BottomSheet visible={step.k !== 'closed'} onClose={() => step.k !== 'download' || !step.busy ? setStep({ k: 'closed' }) : undefined} background={c.card} rtl={rtl} testID="tasmee-sheet">
        <ScrollView style={styles.scroll} contentContainerStyle={styles.sheetBody}>
          {sheet}
        </ScrollView>
      </BottomSheet>

      {active ? (
        <View testID="tasmee-bar" style={[styles.bar, { backgroundColor: c.panel, borderColor: c.line }]}>
          <View style={styles.barRow}>
            <View style={[styles.dot, { backgroundColor: status === 'listening' ? c.green : c.line }]} />
            <View style={styles.flex}>
              <Text testID="tasmee-bar-title" numberOfLines={1} style={[styles.barTitle, { color: c.ink }]}>
                {s.barTitle(rangeLabel(scope))}
              </Text>
              <Text testID="tasmee-status" style={[styles.hint, { color: c.muted }]}>
                {status === 'loading' ? s.loading : status === 'paused' ? s.paused : live.tracking === 'locked' ? s.listening : s.finding}
              </Text>
            </View>
          </View>
          {quiet && status === 'listening' ? <Text style={[styles.hint, { color: c.ink }]}>{s.quiet}</Text> : null}
          <View style={styles.barRow}>
            {status === 'paused' ? <Btn testID="tasmee-resume" label={s.resume} primary={false} onPress={resume} /> : <Btn testID="tasmee-pause" label={s.pause} primary={false} disabled={status !== 'listening'} onPress={pause} />}
            <Btn testID="tasmee-finish" label={s.finish} disabled={status === 'loading'} onPress={() => void finish()} />
          </View>
          <Notice />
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
              <Chip testID="tasmee-share" icon="share" label={s.share} onPress={() => play.rec.id && void shareRecording(play.rec.id)} />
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
            {summary.pages && summary.pages[1] > summary.pages[0] ? (
              <Text testID="tasmee-summary-pages" style={[styles.rowLabel, styles.center, { color: c.ink }]}>
                {s.pagesSpan(summary.pages[0], summary.pages[1])}
              </Text>
            ) : null}
            <Text style={[styles.hint, styles.center, { color: c.muted }]}>{summary.reached || summary.scope.kind === 'free' ? rangeLabel(summary.scope) : rangeLabel(summary.planned)}</Text>
            {summary.early ? (
              <Text testID="tasmee-followed" style={[styles.body, { color: c.ink }]}>
                {summary.reached ? s.followedTo(shortRef(summary.reached.g)) : s.followedNone}
              </Text>
            ) : null}
            {todayAyat > 0 ? <Text style={[styles.hint, { color: c.muted }]}>{s.today(todayAyat)}</Text> : null}
            <Text style={[styles.rowLabel, { color: c.ink }]}>{s.notesTitle}</Text>
            {(['different', 'notHeard', 'added', 'pron'] as const).map((k) => (
              <View key={k} style={styles.repRow}>
                <Text style={[styles.hint, { color: c.ink }]}>
                  {s.counts[k]}
                  {k === 'pron' ? ` (${s.experimental})` : ''}
                </Text>
                <Text testID={`tasmee-count-${k}`} style={[styles.rowLabel, { color: c.ink }]}>
                  {f.num(counts[k])}
                </Text>
              </View>
            ))}
            {summary.notes.length === 0 ? <Text style={[styles.body, { color: c.ink }]}>{s.none}</Text> : <Text style={[styles.rowLabel, { color: c.ink }]}>{s.places}</Text>}
            {summary.notes.slice(0, 30).map((x) => (
              <Pressable
                key={x.id}
                accessibilityRole="button"
                onPress={() => {
                  goToPage(pageOf(x.at.g));
                  setNote(x.at);
                }}
                style={[styles.place, { borderColor: c.line }]}
              >
                <Text testID="tasmee-quran-place" accessibilityLanguage="ar" style={[styles.word, { color: c.ink }]}>
                  {wordText(x.at)}
                </Text>
                <View style={styles.flex}>
                  <Text style={[styles.hint, { color: c.ink }]}>{shortRef(x.at.g)}</Text>
                  <Text style={[styles.hint, { color: c.muted }]}>{x.kind === 'added' ? s.addedBefore : s.kinds[x.kind]}</Text>
                </View>
              </Pressable>
            ))}
            {summary.rec?.id && summary.rec.rec && hasRecording(summary.rec.id) ? <Btn testID="tasmee-listen" label={s.listen} onPress={() => openPlayer(summary.rec!)} /> : null}
            {summary.planned.kind === 'range' ? (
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
            ) : null}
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
  iconBtn: { minWidth: MIN_TOUCH, minHeight: MIN_TOUCH, borderRadius: 12, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8 },
});
