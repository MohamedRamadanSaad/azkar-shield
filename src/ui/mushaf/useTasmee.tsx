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
import { requestRecordingPermissionsAsync, getRecordingPermissionsAsync } from 'expo-audio';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { PAGE_STARTS, SURAS } from '../../data/quranMeta';
import { TASMEE_FIRST_BYTES, TASMEE_MODEL, TASMEE_REFERENCE, TASMEE_VERIFIER } from '../../data/tasmeeModels';
import {
  addedBefore,
  applyEvents,
  ayahWords,
  countsOf,
  EMPTY_LIVE,
  lookOf,
  notesAt,
  placesOf,
  recordTasmee,
  repeatedPlaces,
  type LiveState,
  type Note,
  type Scope,
  type TasmeeEvent,
  type WordAt,
} from '../../domain/tasmee';
import { pageOf, refOf, todayOf, TOTAL_AYAHS, type Portion } from '../../domain/wird';
import { downloadEngine, haveEngine, haveFile, releaseEngine, startTasmee, TasmeeDownloadError, deleteEngine, type Running } from '../../services/tasmee';
import { useApp } from '../../state/AppState';
import { BottomSheet } from '../components/BottomSheet';
import { Icon } from '../components/Icon';
import type { MushafColors } from './mushafArt';
import type { WordMarks } from './MushafPage';
import { suraName } from '../quranUi';
import { FONTS, MIN_TOUCH } from '../theme';
import { useUi } from '../useUi';

type Choice = 'free' | 'page' | 'from' | 'sura' | 'wird';
type Step =
  | { k: 'closed' }
  | { k: 'hafs' }
  | { k: 'intro' }
  | { k: 'mic'; denied: boolean }
  | { k: 'download'; done: number; total: number; busy: boolean; error: 'network' | 'space' | 'size' | null }
  | { k: 'choose' }
  | { k: 'history' }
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
  const { settings, updateSettings, quran, wirdDayNow } = useApp();
  const { t, lang, rtl, f } = useUi();
  const s = t.tasmee;
  const ts = settings.quran.tasmee;
  const [step, setStep] = useState<Step>({ k: 'closed' });
  const [from, setFrom] = useState<number | null>(null);
  const [choice, setChoice] = useState<Choice>('page');
  const [scope, setScope] = useState<Scope | null>(null);
  const [live, setLive] = useState<LiveState>(EMPTY_LIVE);
  const [status, setStatus] = useState<'off' | 'loading' | 'listening' | 'paused'>('off');
  const [quiet, setQuiet] = useState(false);
  const [note, setNote] = useState<WordAt | null>(null);
  /** After a tasmee: what was followed (to the furthest word reached), the passage chosen, and where the phone stopped following. */
  const [summary, setSummary] = useState<{ scope: Scope; planned: Scope; notes: Note[]; reached: WordAt | null; early: boolean } | null>(null);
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

  const begin = async (again?: Scope) => {
    const sc = again ?? scopeOf(choice);
    // The pronunciation checker is a small second download, only once its notes are wanted.
    if (ts.pron && !haveFile(TASMEE_VERIFIER)) return download([TASMEE_VERIFIER], { k: 'choose' });
    if (!(await askMic())) return setStep({ k: 'mic', denied: true });
    setStep({ k: 'closed' });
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
          setLive((st) => applyEvents(st, events, wordsOf, pronRef.current, sc));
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
    setStatus('paused');
  };
  const resume = () => {
    if (running.current?.resume()) setStatus('listening');
  };
  const finish = async () => {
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
    if (span) updateSettings((x) => ({ ...x, quran: { ...x.quran, tasmee: recordTasmee(x.quran.tasmee, Date.now(), span.from, span.to, notes) } }));
    setSummary({ scope: span ? { kind: 'range', from: span.from, to: span.to } : sc, planned: sc, notes, reached, early });
    setNote(null);
    setQuiet(false);
  };
  // Leaving the mushaf stops the microphone and frees the engine.
  useEffect(
    () => () => {
      void running.current?.stop();
      running.current = null;
      void releaseEngine();
    },
    [],
  );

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
  const marks: WordMarks | null = useMemo(
    () =>
      active && scope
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
    [active, scope, live, ts.hide, wordsOf, colors, summary],
  );

  const shortRef = (g: number) => s.ayahRef(suraName(refOf(g).sura, lang), refOf(g).aya);
  const rangeLabel = (sc: Scope | null) => {
    if (!sc || sc.kind === 'free') return s.anywhere;
    const a = refOf(sc.from);
    const b = refOf(sc.to);
    return a.sura === b.sura ? s.range(suraName(a.sura, lang), a.aya, b.aya) : `${s.range(suraName(a.sura, lang), a.aya, a.aya)} – ${s.range(suraName(b.sura, lang), b.aya, b.aya)}`;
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
  const Head = ({ icon, title, body }: { icon: 'mic' | 'down' | 'quran' | 'close'; title: string; body?: string }) => (
    <View style={styles.head}>
      <View style={[styles.headIcon, { backgroundColor: c.chip }]}>
        <Icon name={icon} size={24} color={c.green} />
      </View>
      <Text style={[styles.title, { color: c.ink }]}>{title}</Text>
      {body ? <Text style={[styles.body, { color: c.ink }]}>{body}</Text> : null}
    </View>
  );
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
                    {x.hint ? <Text style={[styles.hint, { color: c.muted }]}>{x.hint}</Text> : null}
                  </Pressable>
                );
              })}
            </View>
            <Toggle label={s.hide} hint={s.hideHint} value={ts.hide} onChange={(v) => set({ hide: v })} testID="tasmee-hide" />
            <Toggle label={s.pron} hint={s.pronHint} value={ts.pron} onChange={(v) => set({ pron: v })} testID="tasmee-pron" />
            <Btn testID="tasmee-begin" label={s.begin} onPress={() => void begin()} />
            <Text style={[styles.small, styles.center, { color: c.muted }]}>{s.offline}</Text>
            <Btn testID="tasmee-history-open" label={s.history} primary={false} onPress={() => setStep({ k: 'history' })} />
            <Notice />
          </>
        );
      case 'history': {
        const rep = repeatedPlaces(ts);
        return (
          <>
            <Text style={[styles.title, { color: c.ink }]}>{s.history}</Text>
            {ts.history.length === 0 ? <Text style={[styles.body, { color: c.muted }]}>{s.historyEmpty}</Text> : null}
            {ts.history.map((h, i) => (
              <View key={i} testID={`tasmee-record-${i}`} style={[styles.record, { borderColor: c.line }]}>
                <Text style={[styles.rowLabel, { color: c.ink }]}>{rangeLabel({ kind: 'range', from: h.from, to: h.to })}</Text>
                <Text style={[styles.hint, { color: c.muted }]}>{`${f.gregorian(new Date(h.at))} ${f.clock(new Date(h.at))}`}</Text>
                <Text style={[styles.hint, { color: c.ink }]}>{h.memo === 0 && h.pron === 0 ? s.noNotes : [s.memoNotes(h.memo), ...(h.pron ? [s.pronNotes(h.pron)] : [])].join(lang === 'ar' ? '، ' : ', ')}</Text>
              </View>
            ))}
            {rep.length ? <Text style={[styles.rowLabel, { color: c.ink }]}>{s.repeated}</Text> : null}
            {rep.map((r) => (
              <View key={`${r.at.g}:${r.at.w}`} style={styles.repRow}>
                <Text style={[styles.hint, { color: c.ink }]}>{shortRef(r.at.g)}</Text>
                <Text style={[styles.hint, { color: c.muted }]}>{f.times(r.times)}</Text>
              </View>
            ))}
            <Text style={[styles.small, { color: c.muted }]}>{s.historyPrivacy}</Text>
            {ts.history.length ? <Btn testID="tasmee-clear" label={s.clearHistory} primary={false} onPress={() => set({ history: [], weak: {} })} /> : null}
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
  const today = new Date().toDateString();
  const todayAyat = ts.history.filter((h) => new Date(h.at).toDateString() === today).reduce((n, h) => n + h.to - h.from + 1, 0);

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
                {x.kind === 'pron' ? <Text style={[styles.small, { color: c.ink }]}>{s.twoWays}</Text> : null}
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

  return { open, ui, words: marks, active };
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
});
