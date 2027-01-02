/**
 * «الإعلان المتحرك» on home: whether there is something to bring, his walk for it, and the line that stays after him. He comes as
 * an article or a reminder of the bell comes, and then every while, as he set it on the site, until it is opened (Mohamed, 2 Jan 2027). A reminder leaves no
 * line behind it: it has its place in the bell.
 *
 * While he walks the page is moved down by the phone alone, and nothing of it is laid out again. Away from home and back, or where
 * motion is reduced, the line has a row of its own.
 */
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { Animated, AppState, Easing, Image, Platform, StyleSheet, useWindowDimensions, View, type HostInstance } from 'react-native';
import { isShown } from '../../domain/decor';
import { isTold, LINE, LINE_ROOM, MAN, score, tell } from '../../domain/stage';
import { decor as store, picturesAt } from '../../services/decor';
import { lettersStore } from '../../services/letters';
import { WordsLine } from '../decor/WordsLine';
import { measureNode, measureSpot } from '../tour/spots';
import { useReducedMotion } from '../useBreath';
import { useTestBuild } from '../useTestBuild';
import { openBell, ringBell, touch, useTouched } from './bus';
import { Cloth, follow, Walker, type Scene } from './Show';

/** How long home has been up, with nothing over it, before he comes in. */
export const ENTER_AFTER_MS = 1200;
/** His own pictures are waited for this long; then the drawing walks. */
const PICTURE_MS = 6000;
/** The line says this much of an article. */
const LINE_MOST = 240;

/** Whatever becomes of the mail, home stands (LettersGuard). */
const mailNow = () => {
  try {
    return lettersStore.get();
  } catch {
    return null;
  }
};

const fetched = async (id: number | null): Promise<string | null> => {
  if (!id) return null;
  const uri = picturesAt(id);
  const late = new Promise<boolean>((ok) => setTimeout(() => ok(false), PICTURE_MS));
  return (await Promise.race([Image.prefetch(uri).catch(() => false), late])) ? uri : null;
};

export interface StageView {
  /** He is on his way, or the line is up: the words that point at the mail step aside. */
  readonly speaks: boolean;
  readonly walking: boolean;
  /** Under the header. */
  readonly slot: ReactNode;
  /** Over everything of home. */
  readonly over: ReactNode;
  /** For the page under the header. */
  readonly page: { paddingBottom?: number; transform?: { translateY: Animated.AnimatedInterpolation<number> }[] } | null;
}

export function useStage(p: { now: Date; home: boolean; busy: boolean; rtl: boolean; words: { readonly article: string; readonly bell: string }; onOpen: (to: { letter: number } | { link: string }) => void }): StageView {
  const { stage: s, ready, staged } = useStageStore();
  const mail = useSyncExternalStore(lettersStore.subscribe, mailNow);
  const { width } = useWindowDimensions();
  const still = useReducedMotion();
  const due = ready && isShown(s, p.now);
  const testBuild = useTestBuild(due && s.test);
  const allowed = due && (!s.test || testBuild);
  const opening = useOpenings();
  const first = mail?.letters[0];
  const unread = s.source === 'letter' && !!mail && !!first && !mail.seen.includes(first.id) ? first : null;
  const { waits: reminders } = useTouched();
  const { article, bell } = p.words;
  const what = useMemo(() => {
    if (!allowed) return null;
    if (s.source === 'words') return { ids: [`w:${s.title}:${s.text}`], title: s.title, text: s.text, said: null, stays: s.line, open: s.link ? { link: s.link } : null };
    const waiting = s.bell ? reminders : [];
    const told = waiting.map((x) => x.title).join('، ');
    if (unread) {
      const text = unread.body.map((b) => b.t.map((r) => r[0]).join('')).join(' ').replace(/\s+/g, ' ').trim() || unread.line || '';
      return { ids: [`l:${unread.id}`, ...waiting.map((x) => `b:${x.key}`)], title: unread.title, text, said: told ? { title: `${article}: ${unread.title}`, text: `${bell}: ${told}` } : null, stays: s.line, open: { letter: unread.id } };
    }
    return waiting.length ? { ids: waiting.map((x) => `b:${x.key}`), title: bell, text: told, said: null, stays: false, open: 'bell' as const } : null;
  }, [allowed, s, unread, reminders, article, bell]);
  const names = what?.ids.join('|') ?? '';
  const came = !!what && isTold(staged, what.ids, s, p.now, opening);

  const slot = useRef<HostInstance>(null);
  const root = useRef<HostInstance>(null);
  const [scene, setScene] = useState<(Scene & { ids: readonly string[]; window: number }) | null>(null);
  const [lined, setLined] = useState(false);
  const [walking, setWalking] = useState(false);
  const end = useCallback(() => {
    setScene(null);
    setLined(false);
    setWalking(false);
  }, []);
  const waits = !!what && !came && !still && p.home && !p.busy && !scene;
  useEffect(() => {
    if (!waits || !what) return undefined;
    let on = true;
    const timer = setTimeout(async () => {
      const [walkingPic, standing] = await Promise.all([fetched(s.walking), fetched(s.standing)]);
      const [row, all, bell, envelope] = await Promise.all([measureNode(slot.current), measureNode(root.current), measureSpot('home-bell'), measureSpot('home-mail')]);
      if (!on) return;
      const icon = envelope ?? bell;
      // Not known where the header is: he does not walk over nothing, and the line says it.
      if (!row || !all || !icon) return store.staged(tell(what.ids, p.now, opening));
      const mirror = !p.rtl;
      const near = (r: typeof bell) => (r ? (mirror ? all.x + all.w - r.x - r.w : r.x - all.x) : null);
      const top = icon.y - all.y - 14;
      const made = score({ ...s, line: what.stays, spread: s.spread || !what.stays }, { width: all.w, bell: near(bell), mail: near(envelope), down: row.y - all.y + 34 - top });
      setLined(false);
      setWalking(true);
      setScene({ ids: what.ids, window: width, score: made, clock: new Animated.Value(0, { useNativeDriver: Platform.OS !== 'web' }), width: all.w, top, mail: s.mail ? near(envelope) : null, mirror, rtl: p.rtl, walking: walkingPic, standing, ...(what.said ?? { title: what.title, text: what.text }) });
    }, ENTER_AFTER_MS);
    return () => {
      on = false;
      clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [waits, names]);

  // His walk: one run of the clock, and what the rest of home does at its moments.
  useEffect(() => {
    if (!scene) return undefined;
    // Kept only now, when he is on the screen: the line does not show before him.
    store.staged(tell(scene.ids, p.now, opening));
    const { ms, cues } = scene.score;
    const timers = ([[cues.bell, ringBell], [cues.open, () => touch({ open: true })], [cues.close, () => touch({ open: false })], [cues.line, () => setLined(true)]] as const).flatMap(([at, f]) => (at === null ? [] : [setTimeout(f, at)]));
    const run = Animated.timing(scene.clock, { toValue: ms, duration: ms, easing: Easing.linear, useNativeDriver: true, isInteraction: false });
    run.start(({ finished }) => {
      if (!finished) return;
      setWalking(false);
      if (cues.line === null) setScene(null);
    });
    return () => {
      run.stop();
      timers.forEach(clearTimeout);
      touch({ open: false });
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scene]);
  // Left, covered, turned to another width or read: he is gone, and what remains is the line in its row.
  const stop = !!scene && (!p.home || !what || !what.ids.includes(scene.ids[0]!) || scene.window !== width || (walking && p.busy));
  useEffect(() => {
    if (stop) end();
  }, [stop, end]);

  const to = what?.open ?? null;
  const open = to === 'bell' ? openBell : to ? () => p.onOpen(to) : null;
  const live = stop ? null : scene;
  const line = what?.stays && p.home ? (
    <WordsLine words={{ text: what.text.length > LINE_MOST ? `${what.text.slice(0, LINE_MOST)}…` : what.text, motion: 'pass', color: 0 }} head={what.title} speed={LINE[s.pace]} onPress={open} />
  ) : null;
  // Where motion is reduced nothing walks: what is new has its line, and a reminder the bell.
  const rests = !live && !!what && what.open !== 'bell' && (still || (came && what.stays));
  return {
    speaks: !!live || rests,
    walking: !!live && walking,
    slot: p.home ? (
      <View style={rests ? (still ? null : styles.row) : styles.none}>
        {rests ? line ?? <WordsLine words={{ text: what!.text, motion: 'pass', color: 0 }} head={what!.title} speed={LINE[s.pace]} onPress={open} /> : null}
        {/* So that there is something to measure before it has a height. */}
        {!rests ? <View ref={slot} collapsable={false} pointerEvents="none" style={styles.thin} /> : null}
        {live && live.score.cloth.strips.length && walking ? <Cloth s={live} onPress={open} /> : null}
        {live && lined ? <Animated.View style={styles.over}>{line}</Animated.View> : null}
      </View>
    ) : null,
    over: (
      <View ref={root} collapsable={false} pointerEvents="none" style={StyleSheet.absoluteFill}>
        {live && walking ? <Walker s={live} /> : null}
      </View>
    ),
    page: live ? { transform: [{ translateY: follow(live.clock, live.score.room) }], ...(walking ? {} : { paddingBottom: LINE_ROOM }) } : null,
  };
}

function useStageStore() {
  const d = useSyncExternalStore(store.subscribe, store.get);
  return { stage: d.notices.stage, ready: d.ready, staged: d.staged };
}

/** A name for each opening of the app: this one, and each time it comes back to the front. */
function useOpenings(): string {
  const [n, setN] = useState(() => Date.now());
  useEffect(() => {
    let left = false;
    const sub = AppState.addEventListener('change', (x) => {
      if (x === 'background') left = true;
      else if (x === 'active' && left) {
        left = false;
        setN(Date.now());
      }
    });
    return () => sub.remove();
  }, []);
  return String(n);
}

const styles = StyleSheet.create({
  // Over the page's first lines, and with no height of its own, as the words that point at the mail.
  none: { height: 0, zIndex: 5, elevation: 5 },
  // The header's own fade does not fall on it.
  row: { height: LINE_ROOM, zIndex: 5, elevation: 5 },
  thin: { position: 'absolute', start: 0, end: 0, height: MAN.h },
  over: { position: 'absolute', top: 0, start: 0, end: 0 },
});
