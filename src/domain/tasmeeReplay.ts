/**
 * «حدِّد مواضع الملاحظات» (Mohamed, 20 Dec: «فين الكلمات… هعرف منين الكلمة اللي أخطأت فيها»): a tasmee
 * kept from before the places were saved (1.2.8 (216)) has its counts only. When its recording is still on
 * the phone, the engine listens to it again, offline, and the places it notes are kept with the record.
 *
 * This is the page's side of that listening, with no clock and no screen: the same rules as a live tasmee
 * (applyEvents), the same passage rolled on with the reader (tasmeeSegments), on the recording's own time.
 * Two things a live tasmee has and a recording does not are stood in for:
 * - the reader's «تابِع» at a stop: once the engine follows the reader REPLAY_GO_WORDS words further than
 *   where he was when the page stopped, he is taken to have carried on (going back to the word first ends
 *   the stop by itself, as live, so a reader who went back is given the time to);
 * - the page turning while waiting: the passage rolls on only when the reader is not held, as live.
 * Nothing here invents a place: every note is one the engine made on the recording.
 */
import { applyEvents, before, EMPTY_LIVE, releaseHold, wordsBetween, type LiveState, type Scope, type TasmeeEvent, type WordAt, mushafWord } from './tasmee';
import { advanceFrom, startSegment, type Segment } from './tasmeeSegments';
import type { TimelineStep } from './tasmeeTimeline';

/** How many words the engine must follow past a stop before the reader counts as having carried on. */
export const REPLAY_GO_WORDS = 3;

export interface ReplayState {
  readonly live: LiveState;
  readonly scope: Scope;
  readonly seg: Segment;
  readonly limit: number;
  /** When the engine moved to a new word, on the recording's time (as a live tasmee keeps it). */
  readonly timeline: readonly TimelineStep[];
  /** How far the engine had followed when the page stopped at the current stop. */
  readonly heldFrom: WordAt | null;
}

/** The first state for a record's ayahs [from, to]. */
export function startReplay(from: number, to: number): ReplayState {
  return { live: EMPTY_LIVE, scope: { kind: 'range', from, to }, seg: startSegment(from, to), limit: to, timeline: [], heldFrom: null };
}

/**
 * The state after a batch of the engine's events heard at `ms` into the recording, and the next passage
 * when the reader got to the end of this one (the caller then opens a session for it).
 */
export function replayStep(
  s: ReplayState,
  events: readonly TasmeeEvent[],
  ms: number,
  wordsOf: (g: number) => number,
  pron: boolean,
  textOf?: (w: WordAt) => string | undefined,
): { state: ReplayState; next: Segment | null } {
  let live = applyEvents(s.live, events, wordsOf, pron, s.scope, textOf);
  // The reader carried on past a stop (there is no «تابِع» to press in a recording).
  let heldFrom = live.hold ? (s.live.hold && s.live.hold.id === live.hold.id ? s.heldFrom : (live.pendingFurthest ?? live.hold.at)) : null;
  if (live.hold && heldFrom && live.pendingFurthest && before(heldFrom, live.pendingFurthest) && wordsBetween(heldFrom, live.pendingFurthest, wordsOf).length - 1 >= REPLAY_GO_WORDS) {
    live = releaseHold(live);
    heldFrom = null;
  }
  let timeline = s.timeline;
  const c = live.current;
  const last = timeline[timeline.length - 1];
  if (c && (!last || last[1] !== c.g || last[2] !== c.w)) timeline = [...timeline, [Math.round(ms), c.g, c.w] as const];
  // The passage rolls on with the reader, as live (never while the page waits at a word).
  let next: Segment | null = null;
  if (!live.hold)
    for (const e of events) {
      if (e.type !== 'position' || e.state !== 'locked') continue;
      const top = e.observed[0];
      if (!top) continue;
      const at = mushafWord(top.word.surah, top.word.ayah, top.word.word);
      const n = advanceFrom(next ?? s.seg, s.limit, at, wordsOf);
      if (n) next = n;
    }
  return { state: { ...s, live, timeline, seg: next ?? s.seg, heldFrom }, next };
}
