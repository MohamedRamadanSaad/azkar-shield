/**
 * «التسميع» (design أ, Mohamed 17 Dec): the reader recites from memory on the mushaf page itself
 * and the on-device engine (Tilawa) follows word by word. This file turns the engine's events into
 * what the page shows, with no engine or UI code, so it is tested on its own:
 *
 * - each word of the Complex's text: read, the current one, or still hidden («إخفاء الآيات للحفظ»);
 * - the notes: a different word, a word not heard, something added between two words (a thin mark
 *   between them, never letters inside the line), and, when turned on, the experimental notes on
 *   pronunciation (harakat, tafkhim and tarqiq, madd, shadda, ghunna only);
 * - the summary of the passage and the history kept on the phone.
 *
 * The engine's words are Tanzil's; they match the Complex's word for word, except al-Hijr 7, where
 * the engine has «لَّوْ مَا» as two words and the Complex «لَّوۡمَا» as one.
 * Notes follow the engine's rule: a mistake is shown once `confirmed` (or `due`, an omission the
 * reader has read past), and taken down when it ends `resolved` (the reader corrected it) or
 * `uncertain`.
 */
import { SURAS } from '../data/quranMeta';
import { timeOfWord, type TimelineStep } from './tasmeeTimeline';

/** A word of the Complex's text: the ayah (0-based over the Quran) and its place in the ayah (0-based). */
export interface WordAt {
  readonly g: number;
  readonly w: number;
}

export type NoteKind = 'different' | 'notHeard' | 'added' | 'pron';

/** The pronunciation notes shown (experimental, off unless turned on), by what the reader sees. */
export type PronKind = 'harakat' | 'madd' | 'shadda' | 'ghunna';

/**
 * The engine's classes behind each kind; every other class (letters, qalqalah) is not shown. Tafkhim is not
 * asked for (the lab's run on real recitations, 19 Dec, tasmee-lab/README.md): on al-Husary's and al-Afasy's
 * own pages it called a heavy letter light 6 times in 486 words, and al-Husary's «ٱللَّهُ» in al-Ma'ida 109 on
 * every one of 159 runs, with nothing to show it ever caught a real slip.
 */
export const PRON_CLASSES: Readonly<Record<string, PronKind>> = {
  short_vowel: 'harakat',
  long_vowel: 'harakat',
  vowel_length: 'harakat',
  madd_natural: 'madd',
  missing_shadda: 'shadda',
  ghunna: 'ghunna',
};

export interface Note {
  readonly id: string;
  readonly kind: NoteKind;
  readonly at: WordAt;
  /** For a pronunciation note. */
  readonly pron?: PronKind;
  /** Said rightly afterwards, in the same tasmee: gone from the page, kept in the record (Mohamed, 27 Dec). */
  readonly fixed?: true;
}

/**
 * The words where Hafs has two correct readings and the engine may note the one not written (Islamic review,
 * 19 Dec): there, a pronunciation note carries the paragraph «لحفص في هذه الكلمة وجهان صحيحان…». Mushaf words
 * (from 0). Only words where Hafs from al-Shatibiyya has two readings that differ in a haraka or a letter, as
 * the engine would hear them: tafkhim notes are off, and stop-only cases are not judged.
 * Interim source, until the muqri': the neutral reviewer's answers, section 11 (أ), with its sources
 * (/home/claude/tajweed-research/neutral-answers.md, م١ ص٩٨ and م٦ for «المصيطرون»; م٦ and م١٥ for «ضعف»).
 * Not added, one reading only on this route (same file, 11 ج): «يبصط»، «بصطة»، «بمصيطر»، «يلهث ذلك»،
 * «اركب معنا».
 * THIS LIST IS TO BE COMPLETED BY A LICENSED MUQRI'. Never add a place without a documented source named
 * beside it.
 */
export const TWO_WAYS: ReadonlySet<string> = new Set([
  // al-Rum 54: ضَعۡفࣲ (5th word), ضَعۡفࣲ (10th), ضَعۡفࣰا (17th): fatha or damma on the ḍād.
  `${3462}:4`,
  `${3462}:9`,
  `${3462}:16`,
  // al-Tur 37: ٱلۡمُصَۣيۡطِرُونَ (7th word): ṣād or sīn, ṣād as written («أشهر»: the sīn under the ṣād, م١ ص٩٨).
  `${4771}:6`,
]);

/** Whether a note gets the paragraph on Hafs's two correct readings: a pronunciation note, or a «كلمة مختلفة» (the
 * engine may hear «السين» in «ٱلۡمُصَيۡطِرُونَ» as another word), on such a word (Islamic review, 19 Dec). */
export const twoWaysFits = (n: Pick<Note, 'kind'>, at: WordAt) => (n.kind === 'pron' || n.kind === 'different') && TWO_WAYS.has(keyOf(at));

/** What is recited: a range of ayahs (inclusive), or anywhere («من حيث تبدأ»). */
export type Scope = { readonly kind: 'free' } | { readonly kind: 'range'; readonly from: number; readonly to: number };

export interface LiveState {
  /** Words read, as `g:w`. */
  readonly read: ReadonlySet<string>;
  readonly current: WordAt | null;
  /** The furthest word reached, for hiding what comes after it. */
  readonly furthest: WordAt | null;
  readonly notes: ReadonlyMap<string, Note>;
  /** The engine's tracker: still finding the place, following, unsure or lost. */
  readonly tracking: 'acquiring' | 'locked' | 'ambiguous' | 'lost';
  /**
   * Words left out (Mohamed, 19 Dec: «لما اعدي كلمات في الآية وأنساها بيكمل عادي، المفروض يقف ويعمل
   * فيبريشن»): the first word the engine suspects was skipped. While it stands the page stops following
   * there: nothing after it is lit, counted or unveiled, until the reader goes back to it, the engine
   * drops the suspicion, or the reader chooses to carry on (`releaseHold`).
   */
  readonly hold: { readonly id: string; readonly at: WordAt; readonly kind?: 'notHeard' | 'different' } | null;
  /** What the engine followed after the word left out, kept aside while the hold stands. */
  readonly pending: ReadonlySet<string>;
  readonly pendingFurthest: WordAt | null;
  /** Places already held once in this tasmee (never held again: one stop per place). */
  readonly heldAt: ReadonlySet<string>;
  /**
   * Words shown at the reader's request («أظهر الكلمة», 19 Dec): they stay visible, and their ayahs do
   * not count as recited from memory (the record says how many were shown).
   */
  readonly prompted: ReadonlySet<string>;
  /**
   * Notes the engine placed on words the reader has not reached yet (Mohamed, 20 Dec: «لقيت كلمات اتحط تحتها
   * خط وأنا لسه موصلتش للآية»): kept aside, unseen, until the reader gets within a few words of them; one the
   * engine takes back goes with it, and those never reached are never shown.
   */
  readonly deferred: ReadonlyMap<string, Note>;
  /**
   * A place the engine put the reader beyond the ayah being read, not yet heard to continue in order
   * (Mohamed, 20 Dec: «إحنا ما نعلّمش على بعد الآية اللي هو كان بيسمع فيها … إحنا عارفين هو واقف عند إيه»):
   * nothing is marked there until the reader is heard going on from it for JUMP_ACCEPT words, or the
   * engine comes back to where the reader is.
   */
  readonly jump?: { readonly from: WordAt; readonly at: WordAt } | null;
  /**
   * The engine placing the reader back before the furthest word reached (Mohamed, 20 Dec: «يومنون» said for
   * «يُوقِنُونَ» at the end of al-Baqarah 4 sent the place back to «يُؤۡمِنُونَ» in the same ayah, and no
   * stop came). Taken as a real repeat only once the reader is heard going on from there BACK_ACCEPT words
   * in order; `near` is the word the reader should have said, when the place went back to a word close to it.
   */
  readonly back?: { readonly from: WordAt; readonly at: WordAt; readonly near: WordAt | null } | null;
  /**
   * What the reader corrected himself (Mohamed, 27 Dec: «لو عاد الآية وقرأ الكلمة صح المفروض الخطأ يتشال، بس تكون
   * متسجلة إنه أخطأ فيها وصححها»), by place. The engine never takes a confirmed mistake back, whatever is said after
   * it (tasmee-lab/fix.mjs, 27 Dec: 0 of 16 corrections), so the page hears the correction itself: the reader goes
   * back to the word or before it, and the word itself is heard.
   */
  readonly fixed?: ReadonlyMap<string, Note>;
  /** Places the page stopped at, noted or not, until corrected; and those the reader has gone back to. */
  readonly stops?: ReadonlyMap<string, Note>;
  readonly again?: ReadonlySet<string>;
  /** Where the engine last placed the reader, before the page's own rules. */
  readonly raw?: WordAt | null;
}

/**
 * How far past the furthest word reached a note may stand and still show: none. A note shows only on a word
 * the reader has already said (Mohamed, 21 Dec: «يطلع أخطاء لسه مقرتهاش تتمنع تمامًا»; it was three, then
 * one). Anything further on waits, unseen, until the reader gets there.
 */
export const NOTE_AHEAD = 0;
/**
 * How far past the next expected word the engine may start its span when it moves into a later ayah and still
 * count as going on in order (a word or two it did not place, as at a breath before the next ayah).
 */
export const NEXT_AYAH_GAP = 2;
/** How many words the engine must follow, in order, from a place beyond the ayah being read before that place counts. */
export const JUMP_ACCEPT = 4;
/** Into the next ayah only once its second word is heard (see applyEvents). */
export const NEXT_AYAH_WAIT = true;
/** Words heard in order from a place further back (the first included) before the reader counts as going back there. */
export const BACK_ACCEPT = 3;
/** How many words from the one expected a word said in another's place is looked for. */
export const NEAR_WINDOW = 3;

/** A word's letters only: no harakat or marks, one alif, hamza on its seat read as the seat. */
export function skeletonOf(word: string): string {
  return word
    .normalize('NFC')
    .replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/ء/g, '');
}
function editDistance(a: string, b: string): number {
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = cur;
  }
  return prev[b.length];
}
/**
 * Two different words a reader may say one for the other: their letters differ by one (two in longer
 * words), as «يُؤۡمِنُونَ» and «يُوقِنُونَ». The same word twice is not: that is the engine unsure where it is.
 */
export function nearWords(a: string, b: string): boolean {
  const x = skeletonOf(a);
  const y = skeletonOf(b);
  if (!x || !y || x === y) return false;
  return editDistance(x, y) <= (Math.max(x.length, y.length) >= 6 ? 2 : 1);
}

export const EMPTY_LIVE: LiveState = {
  read: new Set(),
  current: null,
  furthest: null,
  notes: new Map(),
  tracking: 'acquiring',
  hold: null,
  pending: new Set(),
  pendingFurthest: null,
  heldAt: new Set(),
  prompted: new Set(),
  deferred: new Map(),
  jump: null,
  back: null,
  fixed: new Map(),
  stops: new Map(),
  again: new Set(),
  raw: null,
};

export const keyOf = (a: WordAt) => `${a.g}:${a.w}`;
export const before = (a: WordAt, b: WordAt) => a.g < b.g || (a.g === b.g && a.w < b.w);

/** The ayah index of a sura and ayah. */
export const gOf = (surah: number, ayah: number) => (SURAS[surah - 1]?.start ?? 0) + ayah - 1;

/**
 * The engine's word (Tanzil) as the Complex's word. The engine counts words from 1 (its README:
 * "1-based word index"; its reference builds `word: i + 1`); the page counts from 0 (Quran review,
 * 18 Dec: everything landed one word late). In al-Hijr 7 the engine's 1 and 2 («لَّوْ», «مَا») are
 * the Complex's one word «لَّوۡمَا».
 */
export function mushafWord(surah: number, ayah: number, word: number): WordAt {
  const g = gOf(surah, ayah);
  if (surah === 15 && ayah === 7) return { g, w: word <= 2 ? 0 : word - 2 };
  return { g, w: Math.max(0, word - 1) };
}

/** The engine's events, as far as this file reads them. */
export interface EngineWordRef {
  readonly surah: number;
  readonly ayah: number;
  readonly word: number;
}
export type TasmeeEvent =
  | {
      readonly type: 'position';
      readonly state: LiveState['tracking'];
      readonly observed: readonly { readonly word: EngineWordRef; readonly span: { readonly start: EngineWordRef; readonly end: EngineWordRef } }[];
      readonly withdrawn?: readonly EngineWordRef[];
    }
  | {
      readonly type: 'checker';
      readonly id: string;
      readonly state: 'suspected' | 'confirmed' | 'resolved' | 'uncertain';
      readonly errorClass: string;
      readonly location: EngineWordRef;
      readonly due?: true;
    }
  | { readonly type: 'capabilities' };

/** Every word from `a` to `b` (inclusive), given the number of words of each ayah. */
export function wordsBetween(a: WordAt, b: WordAt, wordsOf: (g: number) => number): WordAt[] {
  const out: WordAt[] = [];
  if (before(b, a)) return out;
  for (let g = a.g; g <= b.g; g++) {
    const n = wordsOf(g);
    const from = g === a.g ? a.w : 0;
    // Never past the ayah's last word, even if the engine names a word the ayah does not have.
    const to = Math.min(g === b.g ? b.w : n - 1, n - 1);
    for (let w = from; w <= to; w++) out.push({ g, w });
    if (out.length > 4000) break;
  }
  return out;
}

const MEMO: Readonly<Record<string, NoteKind>> = { wrong_word: 'different', omitted_word: 'notHeard', skipped_passage: 'notHeard', added_word: 'added' };

/**
 * The page's state after a batch of the engine's events. An addition is noted only inside the chosen
 * passage (Islamic review, 18 Dec): words said after its end («صدق الله العظيم» and the like) are
 * not marked on the next ayah.
 */
export function applyEvents(
  s: LiveState,
  events: readonly TasmeeEvent[],
  wordsOf: (g: number) => number,
  pron: boolean,
  scope: Scope = { kind: 'free' },
  textOf?: (w: WordAt) => string | undefined,
): LiveState {
  let read = s.read as Set<string>;
  let notes = s.notes as Map<string, Note>;
  let pending = s.pending as Set<string>;
  let heldAt = s.heldAt as Set<string>;
  let deferred = (s.deferred ?? new Map()) as Map<string, Note>;
  let { current, furthest, tracking, hold, pendingFurthest } = s;
  let jump = s.jump ?? null;
  let back = s.back ?? null;
  let fixed = (s.fixed ?? new Map()) as Map<string, Note>;
  let stops = (s.stops ?? new Map()) as Map<string, Note>;
  let again = (s.again ?? new Set()) as Set<string>;
  let raw = s.raw ?? null;
  let copiedRead = false;
  let copiedNotes = false;
  const writeRead = () => {
    if (!copiedRead) read = new Set(read);
    copiedRead = true;
    return read;
  };
  const writeNotes = () => {
    if (!copiedNotes) notes = new Map(notes);
    copiedNotes = true;
    return notes;
  };
  /** A place corrected: its notes leave the page and are kept aside, and it may stop the page again. */
  const correct = (k: string, n: Note) => {
    fixed = new Map(fixed).set(k, { id: n.id, kind: n.kind, at: n.at, ...(n.pron ? { pron: n.pron } : {}), fixed: true });
    for (const x of [...notes.values()]) if (keyOf(x.at) === k) writeNotes().delete(x.id);
    for (const x of [...deferred.values()]) if (keyOf(x.at) === k) writeDeferred().delete(x.id);
    if (stops.has(k)) (stops = new Map(stops)).delete(k);
    if (again.has(k)) (again = new Set(again)).delete(k);
    if (heldAt.has(k)) (heldAt = new Set(heldAt)).delete(k);
  };
  /**
   * The engine placing the reader at `at` (in words said from `start` on): a word noted before is corrected once the
   * reader has gone back to it or before it and the word itself is heard. Passing over it (from the word before to the
   * one after) is not hearing it: that is how the engine follows a word said wrongly again (lab, 27 Dec).
   */
  const hearAgain = (start: WordAt, at: WordAt) => {
    const was = raw;
    const wentBack = was !== null && before(at, was);
    raw = at;
    const places = new Map<string, Note>(stops);
    // Those kept aside too: the engine may decide a word before it places the reader there (lab: al-Baqarah 7).
    for (const n of [...deferred.values(), ...notes.values()]) if (!places.has(keyOf(n.at)) || n.kind !== 'added') places.set(keyOf(n.at), n);
    for (const [k, n] of places) {
      const here = keyOf(at) === k;
      if (wentBack && !before(n.at, at) && !again.has(k)) again = new Set(again).add(k);
      // Or the reader is placed past it at once, in words that begin with it: said from there on.
      const from = keyOf(start) === k && before(n.at, at) && (wentBack || (again.has(k) && was !== null && before(was, n.at)));
      if ((here && again.has(k)) || from) correct(k, n);
    }
  };
  const inScope = (at: WordAt) => scope.kind === 'free' || (at.g >= scope.from && at.g <= scope.to);
  /** The word after `w` (the next ayah's first after an ayah's last). */
  const nextOf = (w: WordAt): WordAt => (w.w + 1 < wordsOf(w.g) ? { g: w.g, w: w.w + 1 } : { g: w.g + 1, w: 0 });
  /** The word the reader should say next: after the furthest reached, or the passage's first. */
  const expectedNext = (): WordAt | null => (furthest ? nextOf(furthest) : scope.kind === 'range' ? { g: scope.from, w: 0 } : null);
  /** Whether a span starting at `start` goes on in order from `from` (at most NEXT_AYAH_GAP words unplaced between). */
  const inOrder = (from: WordAt, start: WordAt) => !before(from, start) || wordsBetween(from, start, wordsOf).length - 1 <= NEXT_AYAH_GAP;
  /**
   * Whether a word lies more than NOTE_AHEAD words past where the reader has got to (the furthest word
   * reached, or the passage's first word before anything is heard): the engine cannot have heard it yet.
   */
  const ahead = (at: WordAt, leftOut = false) => {
    // While a stop holds the place back, the reader has still been heard up to the word kept aside.
    const reached = pendingFurthest && (!furthest || before(furthest, pendingFurthest)) ? pendingFurthest : furthest;
    const base = reached ?? (scope.kind === 'range' ? { g: scope.from, w: 0 } : null);
    if (!base || !before(base, at)) return false;
    // A word the engine says was left out right after the furthest one reached is the reader's skip, not a
    // word still to come: the page stops there (an ayah left out whole is caught the same way). Every other
    // note waits until the reader has said its word.
    const next = expectedNext();
    if (leftOut && next && !before(next, at)) return false;
    // Nothing past the ayah being read (Mohamed, 20 Dec), and inside it no more than NOTE_AHEAD words on.
    if (at.g > base.g) return true;
    return wordsBetween(base, at, wordsOf).length - 1 > NOTE_AHEAD;
  };
  const writeDeferred = () => {
    if (deferred === s.deferred) deferred = new Map(deferred);
    return deferred;
  };
  /** The notes kept aside that the reader has now come near: shown. */
  const bringNear = () => {
    if (!deferred.size) return;
    for (const [id, n] of [...deferred]) {
      if (ahead(n.at, n.kind === 'notHeard')) continue;
      writeDeferred().delete(id);
      writeNotes().set(id, n);
    }
  };
  /** The hold ends; what was followed meanwhile counts (`keep`) or is dropped (the reader went back and reads it again). */
  const release = (keep: boolean) => {
    if (keep) {
      const r = writeRead();
      for (const k of pending) r.add(k);
      if (pendingFurthest && (!furthest || before(furthest, pendingFurthest))) furthest = current = pendingFurthest;
    }
    hold = null;
    pending = new Set();
    pendingFurthest = null;
  };
  for (const e of events) {
    if (e.type === 'position') {
      tracking = e.state;
      for (const w of e.withdrawn ?? []) writeRead().delete(keyOf(mushafWord(w.surah, w.ayah, w.word)));
      const top = e.observed[0];
      if (e.state !== 'locked' || !top) continue;
      const start = mushafWord(top.span.start.surah, top.span.start.ayah, top.span.start.word);
      const at = mushafWord(top.word.surah, top.word.ayah, top.word.word);
      // The stop goes first (below): a place corrected is one the page no longer waits at.
      const waiting = hold;
      const began = raw;
      hearAgain(start, at);
      if (waiting && fixed.has(keyOf(waiting.at)) && !(s.fixed ?? new Map()).has(keyOf(waiting.at))) release(false);
      if (hold) {
        // Back at the word left out, or back near it from further on: the reader goes over it again.
        // Its span beginning with the word it waits for, coming from before it: that word was heard.
        const heard = keyOf(start) === keyOf(hold.at) && !!began && before(began, hold.at);
        const back = heard || !before(hold.at, at) || (pendingFurthest !== null && before(at, pendingFurthest) && wordsBetween(hold.at, at, wordsOf).length <= 4);
        if (back) release(false);
      }
      if (hold) {
        const h = hold.at;
        const p = new Set(pending);
        const r = writeRead();
        for (const w of wordsBetween(start, at, wordsOf)) (before(w, h) ? r : p).add(keyOf(w));
        pending = p;
        if (!pendingFurthest || before(pendingFurthest, at)) pendingFurthest = at;
        continue;
      }
      // Back before the furthest word reached (Mohamed, 20 Dec, «يومنون» for «يُوقِنُونَ»): the place stays at
      // the word expected until the reader is heard going on from there in order (a real repeat).
      if (furthest && before(at, furthest)) {
        // Already taken back (a repeat): going on in order from there is followed at once.
        if (back === null && current && before(current, furthest) && !before(at, current) && inOrder(nextOf(current), start)) {
          const r = writeRead();
          for (const w of wordsBetween(nextOf(current), at, wordsOf)) r.add(keyOf(w));
          current = at;
          continue;
        }
        const goesOn = back !== null && !before(at, back.at) && inOrder(nextOf(back.at), start);
        if (goesOn && back) back = { ...back, at };
        else {
          // The word said may be one of the next few: the engine leaves a word or two unplaced before
          // going back (lab, 20 Dec: «هُمۡ» unplaced, then «يومنون» for «يُوقِنُونَ»).
          const said = textOf?.(at);
          let near: WordAt | null = null;
          let want = expectedNext();
          for (let i = 0; said && want && i < NEAR_WINDOW && !near; i++, want = nextOf(want)) {
            const due = textOf?.(want);
            if (due && nearWords(said, due)) near = want;
          }
          back = { from: at, at, near };
        }
        if (wordsBetween(back.from, back.at, wordsOf).length < BACK_ACCEPT) continue;
        const r = writeRead();
        for (const w of wordsBetween(back.from, back.at, wordsOf)) r.add(keyOf(w));
        current = back.at;
        back = null;
        continue;
      }
      // Back to a word close to the one expected, then on past it: the reader said another word in its place.
      // Stopped there as for a different word the engine confirms (the engine never judged it: its place had gone back).
      if (back?.near && !before(at, nextOf(back.near)) && inScope(back.near) && !heldAt.has(keyOf(back.near))) {
        const near = back.near;
        back = null;
        // The words between the furthest reached and it were said (the engine had them unplaced).
        if (furthest && before(furthest, near)) {
          const r = writeRead();
          for (const w of wordsBetween(nextOf(furthest), near, wordsOf)) if (before(w, near)) r.add(keyOf(w));
          const last = near.w > 0 ? { g: near.g, w: near.w - 1 } : null;
          if (last && before(furthest, last)) furthest = last;
        }
        const id = `sub:${keyOf(near)}`;
        writeNotes().set(id, { id, kind: 'different', at: near });
        if (!TWO_WAYS.has(keyOf(near))) {
          hold = { id, at: near, kind: 'different' };
          stops = new Map(stops).set(keyOf(near), { id, kind: 'different', at: near });
          heldAt = new Set(heldAt).add(keyOf(near));
          const p = new Set(pending);
          for (const w of wordsBetween(near, at, wordsOf)) p.add(keyOf(w));
          pending = p;
          pendingFurthest = at;
          if (furthest && before(furthest, near)) current = furthest;
          continue;
        }
      }
      back = null;
      // Into a later ayah than the one being read (Mohamed, 20 Dec): only in order from where the reader is.
      // A span that starts further on (the engine jumping, as on a word two ayahs share) marks nothing until
      // the reader is heard going on from there for JUMP_ACCEPT words, or the engine comes back. A real skip
      // is caught by the engine's omission (a hold at the next word, above), not by moving on.
      const next = expectedNext();
      const curAyah = furthest ? furthest.g : scope.kind === 'range' ? scope.from : null;
      let from = start;
      let to = at;
      if (next && curAyah !== null && at.g > curAyah) {
        if (inOrder(next, start)) {
          jump = null;
          if (before(next, from)) from = next;
          // The next ayah's first word alone is not yet the reader in it: the engine runs a word ahead at
          // an ayah's end in noise (tasmee-lab, 20 Dec: «يوقنون» → «أولئك» a second early at 20 dB).
          // It shows once its second word is heard; an ayah of one word shows at once.
          if (NEXT_AYAH_WAIT && at.w === 0 && wordsOf(at.g) > 1) {
            if (at.g === 0) continue;
            to = { g: at.g - 1, w: wordsOf(at.g - 1) - 1 };
            if (before(to, from) || (furthest && !before(furthest, to))) continue;
          }
        } else {
          const goesOn = jump !== null && !before(at, jump.at) && inOrder(nextOf(jump.at), start);
          jump = goesOn && jump ? { from: jump.from, at } : { from: start, at };
          if (wordsBetween(jump.from, jump.at, wordsOf).length < JUMP_ACCEPT) continue;
          from = jump.from;
          jump = null;
        }
      } else if (jump) {
        // Heard again in the ayah being read: the place beyond was the engine's, not the reader's.
        jump = null;
      }
      const r = writeRead();
      for (const w of wordsBetween(from, to, wordsOf)) r.add(keyOf(w));
      current = to;
      if (!furthest || before(furthest, to)) furthest = to;
      bringNear();
    } else if (e.type === 'checker') {
      const memo = MEMO[e.errorClass];
      const pk = PRON_CLASSES[e.errorClass];
      if (!memo && !(pron && pk)) continue;
      const at = mushafWord(e.location.surah, e.location.ayah, e.location.word);
      if (e.state === 'resolved' || e.state === 'uncertain') {
        const shownNote = notes.get(e.id);
        // Taken back after it was shown because the reader said it rightly: kept as corrected.
        if (shownNote && e.state === 'resolved') correct(keyOf(shownNote.at), shownNote);
        else if (shownNote) writeNotes().delete(e.id);
        for (const [k, n] of stops) if (n.id === e.id && !again.has(k)) (stops = new Map(stops)).delete(k);
        if (deferred.has(e.id)) writeDeferred().delete(e.id);
        // The engine no longer thinks a word was left out: following goes on from where the reader is.
        if (hold && hold.id === e.id) release(true);
        continue;
      }
      // A word left out: stop at once, on the engine's first suspicion (tasmee-lab, 19 Dec: on clean
      // recitations the engine never suspected an omission; on every skip it did within two seconds).
      // Never on a word the reader has not reached: the engine cannot have missed what was not read yet.
      if (memo === 'notHeard' && !hold && inScope(at) && !heldAt.has(keyOf(at)) && !ahead(at, true)) {
        hold = { id: e.id, at, kind: 'notHeard' };
        stops = new Map(stops).set(keyOf(at), { id: e.id, kind: 'notHeard', at });
        heldAt = new Set(heldAt).add(keyOf(at));
        // Words the engine had already counted from the one left out on go aside, as do current and furthest.
        const p = new Set<string>();
        const r = writeRead();
        for (const k of [...r]) {
          const [g, w] = k.split(':').map(Number);
          if (!before({ g, w }, at)) {
            r.delete(k);
            p.add(k);
          }
        }
        pending = p;
        if (furthest && !before(furthest, at)) {
          pendingFurthest = furthest;
          const prev = at.w > 0 ? { g: at.g, w: at.w - 1 } : at.g > 0 && wordsOf(at.g - 1) > 0 ? { g: at.g - 1, w: wordsOf(at.g - 1) - 1 } : null;
          furthest = prev;
          current = prev;
        }
      }
      // The engine took the place for a different word after all (a word said wrongly, not left out).
      if (hold && hold.kind === 'notHeard' && memo === 'different' && e.state === 'confirmed' && !before(at, hold.at) && wordsBetween(hold.at, at, wordsOf).length <= 3) release(true);
      const shown = e.state === 'confirmed' || (e.state === 'suspected' && e.due === true && memo === 'notHeard');
      if (!shown) continue;
      if (memo === 'added' && scope.kind === 'range' && (at.g < scope.from || at.g > scope.to)) continue;
      const note: Note = memo ? { id: e.id, kind: memo, at } : { id: e.id, kind: 'pron', at, pron: pk };
      // The word said wrongly just before its correction, called an addition once the word is right: one mistake, corrected.
      const stop = stops.get(keyOf(at));
      if (memo === 'added' && (fixed.has(keyOf(at)) || stop?.id === e.id)) {
        if (stop) correct(keyOf(at), { ...stop, kind: 'different' });
        if (hold && keyOf(hold.at) === keyOf(at)) release(true);
        continue;
      }
      // Decided before the engine places the reader at the word: once it is heard after this, it was said again.
      if (e.state === 'confirmed' && raw && before(raw, at)) again = new Set(again).add(keyOf(at));
      if (fixed.has(keyOf(at))) (fixed = new Map(fixed)).delete(keyOf(at));
      if (ahead(at, note.kind === 'notHeard')) {
        writeDeferred().set(e.id, note);
        continue;
      }
      // The engine judging a word the page already noted as said in another's place: its note stands for both.
      if (memo === 'different' && notes.has(`sub:${keyOf(at)}`)) writeNotes().delete(`sub:${keyOf(at)}`);
      writeNotes().set(e.id, note);
      // A different word stops the page too, in both modes (Mohamed, 20 Dec: «لو غلط في كلمة مش بيقف وبيكمل
      // عادي، وأحيانًا بيقف»): there, once confirmed, as for a word left out. Never on a word Hafs reads in
      // two correct ways.
      if (memo === 'different' && e.state === 'confirmed' && !hold && inScope(at) && !heldAt.has(keyOf(at)) && !TWO_WAYS.has(keyOf(at))) {
        hold = { id: e.id, at, kind: 'different' };
        stops = new Map(stops).set(keyOf(at), { id: e.id, kind: 'different', at });
        heldAt = new Set(heldAt).add(keyOf(at));
        const p = new Set(pending);
        const r = writeRead();
        for (const k of [...r]) {
          const [g, w] = k.split(':').map(Number);
          if (before(at, { g, w })) {
            r.delete(k);
            p.add(k);
          }
        }
        pending = p;
        if (furthest && before(at, furthest)) {
          pendingFurthest = furthest;
          furthest = at;
          current = at;
        }
      }
    }
  }
  return { read, notes, current, furthest, tracking, hold, pending, pendingFurthest, heldAt, prompted: s.prompted, deferred, jump, back, fixed, stops, again, raw };
}

/** «أظهر الكلمة»: the word left out is shown; the hold stays until the reader reads it or carries on. */
export function promptHeld(s: LiveState): LiveState {
  if (!s.hold) return s;
  return { ...s, prompted: new Set(s.prompted).add(keyOf(s.hold.at)) };
}

/** The ayahs with a word shown at the reader's request: not counted as recited from memory. */
export const promptedAyahs = (s: Pick<LiveState, 'prompted'>): Set<number> => new Set([...s.prompted].map((k) => Number(k.split(':')[0])));

/** The reader chose to carry on from where he is: the hold ends and what was followed meanwhile counts. */
export function releaseHold(s: LiveState): LiveState {
  if (!s.hold) return s;
  const read = new Set(s.read);
  for (const k of s.pending) read.add(k);
  const on = s.pendingFurthest && (!s.furthest || before(s.furthest, s.pendingFurthest));
  return { ...s, read, hold: null, pending: new Set(), pendingFurthest: null, ...(on ? { furthest: s.pendingFurthest, current: s.pendingFurthest } : {}) };
}

/** How one word shows on the page. */
export type WordLook = 'hidden' | 'read' | 'current' | 'different' | 'notHeard' | 'pron' | 'plain';

/** The notes on a word, the strongest first (a memorisation note before a pronunciation one). */
export function notesAt(s: LiveState, at: WordAt): Note[] {
  const order: Record<NoteKind, number> = { different: 0, notHeard: 1, added: 2, pron: 3 };
  return [...s.notes.values()].filter((n) => n.at.g === at.g && n.at.w === at.w).sort((a, b) => order[a.kind] - order[b.kind]);
}

/** The look of a word, inside the scope and while hiding what is not read yet. */
export function lookOf(s: LiveState, at: WordAt, scope: Scope, hide: boolean): WordLook {
  const inScope = scope.kind === 'free' || (at.g >= scope.from && at.g <= scope.to);
  // «مراجعة الحفظ»: what comes after the passage stays veiled too (Mohamed, 19 Dec: the next page showed
  // when he turned to it); a page tasmee carries on there, and nothing ahead shows meanwhile.
  if (!inScope) return hide && scope.kind === 'range' && at.g > scope.to ? 'hidden' : 'plain';
  // A word shown at the reader's request («أظهر الكلمة») stays visible, tinted as not heard; when the page
  // stopped there on a different word, tinted as different, like the card and the bar (Islamic review, 20 Dec).
  if (s.prompted.has(keyOf(at))) {
    const here = s.hold && s.hold.at.g === at.g && s.hold.at.w === at.w;
    if (here ? s.hold!.kind === 'different' : notesAt(s, at).some((x) => x.kind === 'different')) return 'different';
    return 'notHeard';
  }
  // Stopped at a word left out: with the text hidden it stays veiled with all after it (the skip reveals
  // nothing); with the text shown the word left out is tinted as not heard.
  if (s.hold && !before(at, s.hold.at)) {
    // A word said differently is shown with its mark in both modes (Mohamed, 27 Dec: «وتظهر الكلمة اللي أخطأ فيها»).
    if (hide && !(s.hold.kind === 'different' && at.g === s.hold.at.g && at.w === s.hold.at.w)) return 'hidden';
    if (at.g === s.hold.at.g && at.w === s.hold.at.w) return s.hold.kind === 'different' ? 'different' : 'notHeard';
    return 'plain';
  }
  const n = notesAt(s, at).find((x) => x.kind !== 'added');
  if (n) return n.kind === 'pron' ? 'pron' : n.kind === 'different' ? 'different' : 'notHeard';
  if (s.current && s.current.g === at.g && s.current.w === at.w) return 'current';
  if (s.read.has(keyOf(at))) return 'read';
  if (!hide) return 'plain';
  // A word before the furthest reached and not heard stays visible: the reader passed it.
  if (s.furthest && before(at, s.furthest)) return 'plain';
  return 'hidden';
}

/** Whether something was added just before this word (a thin mark between it and the word before). */
export const addedBefore = (s: LiveState, at: WordAt) => [...s.notes.values()].some((n) => n.kind === 'added' && n.at.g === at.g && n.at.w === at.w);

export interface Counts {
  readonly different: number;
  readonly notHeard: number;
  readonly added: number;
  readonly pron: number;
}

export function countsOf(notes: Iterable<Note>): Counts {
  const c = { different: 0, notHeard: 0, added: 0, pron: 0 };
  for (const n of notes) if (!n.fixed) c[n.kind] += 1;
  return c;
}

/** The places to review, in mushaf order. */
export const placesOf = (notes: Iterable<Note>): Note[] => [...notes].sort((a, b) => (before(a.at, b.at) ? -1 : before(b.at, a.at) ? 1 : 0));

// ---------- What is kept on the phone ----------

/**
 * One tasmee, for «سجل التسميع»: when, which ayahs, how long, and how many notes of each kind
 * (never the text heard). `id` names its recording when the reader keeps recordings (design أ,
 * Mohamed 18 Dec); the recording itself is a file on the phone (services/tasmeeRecordings).
 */
export interface TasmeeRecord {
  readonly at: number;
  readonly from: number;
  readonly to: number;
  /** Memorisation notes (different, not heard, added) and pronunciation notes. */
  readonly memo: number;
  readonly pron: number;
  readonly id?: string;
  /** Length in milliseconds (of the recording, or of the tasmee when none was kept). */
  readonly ms?: number;
  /** The notes by kind. */
  readonly counts?: Counts;
  /** Whether a recording was kept (it may have been deleted since: the file decides). */
  readonly rec?: boolean;
  /**
   * The mode: true for «مراجعة الحفظ» (from memory), false for «تلاوة مع المتابعة» (the text shown).
   * Only from-memory tasmees count as recited (Islamic review, 18 Dec: reading from the mushaf is not
   * tasmee). Records from before the modes have none, and count for neither.
   */
  readonly hide?: boolean;
  /** Places said wrongly, then rightly in the same tasmee (27 Dec): not among the counts above, kept in `notes`. */
  readonly fixed?: number;
  /** Words shown at the reader's request («أظهر الكلمة»): their ayahs were not counted from memory. */
  readonly prompted?: number;
  /**
   * The places noted, for «تفاصيل التسميع» (Mohamed, 20 Dec, design ب): kept from 1.2.8 (216) on. Records
   * from before have none (their counts only); an empty list is a tasmee with nothing noted. Never the
   * text the engine heard.
   */
  readonly notes?: readonly SavedNote[];
  /**
   * The places were found later, by listening again to the recording («حدِّد مواضع الملاحظات», Mohamed
   * 20 Dec), for a tasmee kept before places were: they may differ a little from the tasmee itself.
   */
  readonly fresh?: boolean;
}

/**
 * A place noted in a saved tasmee: its kind, the word (`g`, `w` as WordAt), the pronunciation kind for a
 * pronunciation note, and `t`, the milliseconds into the recording to play it from (when one was kept).
 */
export interface SavedNote {
  readonly k: NoteKind;
  readonly g: number;
  readonly w: number;
  readonly p?: PronKind;
  readonly t?: number;
  /** Corrected in the same tasmee. */
  readonly f?: true;
}

/** The most places a saved tasmee keeps (in mushaf order); a page's tasmee rarely has more than a few. */
export const SAVED_NOTES_MAX = 200;
/** Played from a little before the place, so the reader hears where he was. */
export const PLAY_LEAD_MS = 1500;

/** The notes of a tasmee as it keeps them: in mushaf order, with the time to play each from. */
export function savedNotesOf(notes: Iterable<Note>, timeline?: readonly TimelineStep[]): SavedNote[] {
  return placesOf(notes)
    .slice(0, SAVED_NOTES_MAX)
    .map((n) => {
      const at = timeline ? timeOfWord(timeline, n.at) : null;
      return {
        k: n.kind,
        g: n.at.g,
        w: n.at.w,
        ...(n.kind === 'pron' && n.pron ? { p: n.pron } : {}),
        ...(at !== null ? { t: Math.max(0, at - PLAY_LEAD_MS) } : {}),
        ...(n.fixed ? { f: true as const } : {}),
      };
    });
}

const NOTE_KINDS: readonly NoteKind[] = ['different', 'notHeard', 'added', 'pron'];
const PRON_KINDS: readonly PronKind[] = ['harakat', 'madd', 'shadda', 'ghunna'];

/** A saved list as read back: places that do not hold are dropped; anything else than a list is none. */
function cleanNotes(raw: unknown): SavedNote[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const out: SavedNote[] = [];
  for (const x of raw.slice(0, SAVED_NOTES_MAX)) {
    const o = (x ?? {}) as Record<string, unknown>;
    const k = NOTE_KINDS.find((n) => n === o.k);
    const g = int(o.g, 0, 6235);
    const w = int(o.w, 0, 200);
    if (!k || g === null || w === null) continue;
    const p = k === 'pron' ? PRON_KINDS.find((n) => n === o.p) : undefined;
    const t = int(o.t, 0, 24 * 3600 * 1000);
    out.push({ k, g, w, ...(p ? { p } : {}), ...(t !== null ? { t } : {}), ...(o.f === true ? { f: true as const } : {}) });
  }
  return out;
}

/** Keeping recordings: not asked yet, yes, no. */
export type RecordChoice = 'ask' | 'yes' | 'no';
/** How long a recording is kept, in days; 0: until the reader deletes it. */
export const KEEP_DAYS = [7, 30, 0] as const;
export type KeepDays = (typeof KEEP_DAYS)[number];

/** Ayahs recited with the phone following every word, as sorted ranges [from, to] (inclusive). */
export type Ranges = readonly (readonly [number, number])[];

export interface TasmeeSettings {
  /**
   * The mode (Mohamed, 18 Dec): «مراجعة الحفظ» hides the ayahs not read yet (true); «تلاوة مع
   * المتابعة» shows the text and the marker follows (false).
   */
  readonly hide: boolean;
  /** The experimental pronunciation notes. */
  readonly pron: boolean;
  /** The reader agreed to the download and has the files (set after the first download). */
  readonly ready: boolean;
  readonly history: readonly TasmeeRecord[];
  /** Places noted more than once: `g:w` → times, the most recent 60 places. */
  readonly weak: Readonly<Record<string, number>>;
  /** Keeping each tasmee's recording on the phone (asked once, before the first). */
  readonly record: RecordChoice;
  readonly keepDays: KeepDays;
  /** The progress: ayahs recited with every word followed. */
  readonly done: Ranges;
  /** The sura of the latest tasmee from memory, for the home card while it is not complete (0: none). */
  readonly lastSura: number;
  /** The home card of the sura in progress: shown (true) or hidden by a long press on it (false). */
  readonly homeCard: boolean;
  /** «اهتزاز عند التنبيه»: one short buzz when a word is left out or said differently (19 Dec, on by default). */
  readonly buzz: boolean;
}

export const DEFAULT_TASMEE: TasmeeSettings = { hide: true, pron: false, ready: false, history: [], weak: {}, record: 'ask', keepDays: 30, done: [], lastSura: 0, homeCard: true, buzz: true };
export const HISTORY_MAX = 30;
const WEAK_MAX = 60;

const int = (v: unknown, lo: number, hi: number) => (typeof v === 'number' && Number.isInteger(v) && v >= lo && v <= hi ? v : null);

/** Sorted, merged ranges of ayahs. */
export function mergeRanges(list: Iterable<readonly [number, number]>): [number, number][] {
  const xs = [...list].filter(([a, b]) => a <= b).sort((x, y) => x[0] - y[0]);
  const out: [number, number][] = [];
  for (const [a, b] of xs) {
    const last = out[out.length - 1];
    if (last && a <= last[1] + 1) last[1] = Math.max(last[1], b);
    else out.push([a, b]);
  }
  return out;
}

/** The ranges with these ayahs added. */
export function addDone(done: Ranges, gs: Iterable<number>): [number, number][] {
  return mergeRanges([...done, ...[...gs].map((g) => [g, g] as [number, number])]);
}

/** How many ayahs of [from, to] the ranges hold. */
export function doneIn(done: Ranges, from: number, to: number): number {
  let n = 0;
  for (const [a, b] of done) {
    const lo = Math.max(a, from);
    const hi = Math.min(b, to);
    if (hi >= lo) n += hi - lo + 1;
  }
  return n;
}

export interface Progress {
  /** Suras with every ayah recited. */
  readonly suras: number;
  /** Ayahs recited, over the whole Quran. */
  readonly ayat: number;
  /** Percent of the Quran's ayahs, rounded down (0 to 100). */
  readonly percent: number;
  /** Something recited, but less than one percent (shown «أقل من ١٪», never rounded up to 1). */
  readonly underOne: boolean;
  /** Each sura with something recited: its number, ayahs done and its ayahs. */
  readonly bySura: readonly { readonly sura: number; readonly done: number; readonly of: number }[];
}

export function progressOf(done: Ranges): Progress {
  const bySura: { sura: number; done: number; of: number }[] = [];
  let suras = 0;
  let ayat = 0;
  SURAS.forEach((s, i) => {
    const n = doneIn(done, s.start, s.start + s.ayas - 1);
    if (!n) return;
    ayat += n;
    if (n === s.ayas) suras += 1;
    bySura.push({ sura: i + 1, done: n, of: s.ayas });
  });
  const total = SURAS.reduce((n, s) => n + s.ayas, 0);
  const percent = Math.floor((100 * ayat) / total);
  return { suras, ayat, percent, underOne: ayat > 0 && percent === 0, bySura };
}

/** What is left of a sura, in whole percent (rounded up, so 1 ayah left never reads 0); null when none was recited or it is complete. */
/**
 * How much of a sura was recited from memory (Mohamed, 19 Dec: «عاوز يظهر قرا كام في الميه منها»): the
 * ayahs, of how many, and the percent, rounded down so it never reads 100 before the sura is complete.
 * Under one percent the percent is null («أقل من ١٪», never 0). Null: not started, or complete.
 */
export function suraDone(done: Ranges, sura: number): { n: number; of: number; pct: number | null } | null {
  const s = SURAS[sura - 1];
  if (!s) return null;
  const n = doneIn(done, s.start, s.start + s.ayas - 1);
  if (n === 0 || n === s.ayas) return null;
  return { n, of: s.ayas, pct: percentDone(n, s.ayas) };
}

/** A share as a whole percent rounded down; null when above 0 and under 1 («أقل من ١٪»). */
export const percentDone = (n: number, of: number): number | null => {
  const p = Math.floor((100 * n) / of);
  return p === 0 && n > 0 ? null : p;
};

/** The first ayah of a sura not recited yet (null when it is complete). */
/** A sura in «السور المسمَّعة»: ayahs recited from memory, its ayahs, the last tasmee in it, where to go on. */
export interface RecitedSura {
  readonly sura: number;
  readonly done: number;
  readonly of: number;
  /** The last tasmee from memory that touched the sura (null when it left the history); records from before the modes do not count, as in the other stats. */
  readonly last: number | null;
  /** The first ayah not recited yet; null once the sura is complete. */
  readonly next: number | null;
}
export type SuraSort = 'mushaf' | 'recent';

/**
 * The suras recited in (Mohamed, 19 Dec: a list of the suras with progress), from the progress of
 * «مراجعة الحفظ» only: reading with the text shown never counts. By the mushaf's order, or the latest first.
 */
export function recitedSuras(t: Pick<TasmeeSettings, 'done' | 'history'>, sort: SuraSort = 'mushaf'): RecitedSura[] {
  const list = progressOf(t.done).bySura.map((x) => {
    const s = SURAS[x.sura - 1];
    const end = s.start + s.ayas - 1;
    let last: number | null = null;
    for (const h of t.history) if (h.hide === true && h.from <= end && h.to >= s.start && (last === null || h.at > last)) last = h.at;
    return { ...x, last, next: firstUndone(t.done, x.sura) };
  });
  if (sort === 'recent') list.sort((a, b) => (b.last ?? -1) - (a.last ?? -1) || a.sura - b.sura);
  return list;
}

export function firstUndone(done: Ranges, sura: number): number | null {
  const s = SURAS[sura - 1];
  if (!s) return null;
  for (let g = s.start; g < s.start + s.ayas; g++) if (doneIn(done, g, g) === 0) return g;
  return null;
}

/** The ayahs of [from, to] whose every word was followed (`read` holds `g:w`). */
export function followedAyahs(read: ReadonlySet<string>, from: number, to: number, wordsOf: (g: number) => number): number[] {
  const out: number[] = [];
  for (let g = from; g <= to; g++) {
    const n = wordsOf(g);
    if (n <= 0) continue;
    let all = true;
    for (let w = 0; w < n && all; w++) all = read.has(`${g}:${w}`);
    if (all) out.push(g);
  }
  return out;
}

function cleanCounts(v: unknown): Counts | undefined {
  if (!v || typeof v !== 'object') return undefined;
  const o = v as Record<string, unknown>;
  const d = int(o.different, 0, 100000);
  const n = int(o.notHeard, 0, 100000);
  const a = int(o.added, 0, 100000);
  const p = int(o.pron, 0, 100000);
  return d === null || n === null || a === null || p === null ? undefined : { different: d, notHeard: n, added: a, pron: p };
}

export function cleanTasmee(raw: unknown): TasmeeSettings {
  const r = (raw ?? {}) as Partial<Record<keyof TasmeeSettings, unknown>>;
  const history: TasmeeRecord[] = [];
  for (const h of Array.isArray(r.history) ? r.history : []) {
    const o = (h ?? {}) as Record<string, unknown>;
    const at = typeof o.at === 'number' && Number.isFinite(o.at) ? o.at : null;
    const from = int(o.from, 0, 6235);
    const to = int(o.to, 0, 6235);
    const memo = int(o.memo, 0, 100000);
    const pron = int(o.pron, 0, 100000);
    if (at === null || from === null || to === null || memo === null || pron === null || to < from) continue;
    const id = typeof o.id === 'string' && /^[A-Za-z0-9_-]{1,40}$/.test(o.id) ? o.id : undefined;
    const ms = int(o.ms, 0, 24 * 3600 * 1000) ?? undefined;
    const counts = cleanCounts(o.counts);
    const hide = typeof o.hide === 'boolean' ? o.hide : undefined;
    const prompted = int(o.prompted, 1, 100000) ?? undefined;
    const fixed = int(o.fixed, 1, 100000) ?? undefined;
    const notes = cleanNotes(o.notes);
    history.push({
      at,
      from,
      to,
      memo,
      pron,
      ...(id ? { id } : {}),
      ...(ms !== undefined ? { ms } : {}),
      ...(counts ? { counts } : {}),
      ...(o.rec === true && id ? { rec: true } : {}),
      ...(hide !== undefined ? { hide } : {}),
      ...(prompted !== undefined ? { prompted } : {}),
      ...(fixed !== undefined ? { fixed } : {}),
      ...(notes ? { notes } : {}),
      ...(notes && o.fresh === true ? { fresh: true } : {}),
    });
  }
  const weak: Record<string, number> = {};
  if (r.weak && typeof r.weak === 'object')
    for (const [k, v] of Object.entries(r.weak as Record<string, unknown>)) {
      const n = int(v, 1, 100000);
      if (n !== null && /^\d{1,4}:\d{1,3}$/.test(k)) weak[k] = n;
    }
  const record: RecordChoice = r.record === 'yes' || r.record === 'no' ? r.record : 'ask';
  const keepDays: KeepDays = (KEEP_DAYS as readonly unknown[]).includes(r.keepDays) ? (r.keepDays as KeepDays) : 30;
  const pairs: [number, number][] = [];
  for (const x of Array.isArray(r.done) ? r.done : []) {
    if (!Array.isArray(x)) continue;
    const a = int(x[0], 0, 6235);
    const b = int(x[1], 0, 6235);
    if (a !== null && b !== null && a <= b) pairs.push([a, b]);
  }
  const lastSura = int(r.lastSura, 0, 114) ?? 0;
  return {
    hide: r.hide !== false,
    pron: r.pron === true,
    ready: r.ready === true,
    history: history.slice(0, HISTORY_MAX),
    weak,
    record,
    keepDays,
    done: mergeRanges(pairs),
    lastSura,
    homeCard: r.homeCard !== false,
    buzz: r.buzz !== false,
  };
}

/** The history and weak places after a tasmee ends. */
export function recordTasmee(
  t: TasmeeSettings,
  at: number,
  from: number,
  to: number,
  notes: Iterable<Note>,
  extra: { id?: string; ms?: number; rec?: boolean; hide?: boolean; prompted?: number; timeline?: readonly TimelineStep[] } = {},
): TasmeeSettings {
  const list = [...notes];
  const left = list.filter((n) => !n.fixed);
  const fixed = list.length - left.length;
  const memo = left.filter((n) => n.kind !== 'pron').length;
  const pron = left.length - memo;
  const weak: Record<string, number> = { ...t.weak };
  for (const n of list) if (n.kind !== 'pron') weak[keyOf(n.at)] = (weak[keyOf(n.at)] ?? 0) + 1;
  const keys = Object.keys(weak);
  // Keep the places noted most, then the latest.
  const kept = keys.length > WEAK_MAX ? Object.fromEntries(keys.sort((a, b) => weak[b] - weak[a]).slice(0, WEAK_MAX).map((k) => [k, weak[k]])) : weak;
  const rec: TasmeeRecord = {
    at,
    from,
    to,
    memo,
    pron,
    counts: countsOf(list),
    ...(extra.id ? { id: extra.id } : {}),
    ...(extra.ms !== undefined ? { ms: Math.round(extra.ms) } : {}),
    ...(extra.rec && extra.id ? { rec: true } : {}),
    ...(extra.hide !== undefined ? { hide: extra.hide } : {}),
    ...(extra.prompted ? { prompted: extra.prompted } : {}),
    ...(fixed ? { fixed } : {}),
    // The times only where the recording was kept: without it there is nothing to play.
    notes: savedNotesOf(list, extra.rec && extra.id ? extra.timeline : undefined),
  };
  return { ...t, history: [rec, ...t.history].slice(0, HISTORY_MAX), weak: kept };
}

/**
 * The places found by listening again to a kept recording, set on the tasmee `id` (a record that
 * already has its places keeps them). Its counts, and the weak places, stay as the tasmee left them.
 */
export function withReanalysedNotes(t: TasmeeSettings, id: string, notes: readonly SavedNote[]): TasmeeSettings {
  let changed = false;
  const history = t.history.map((h) => {
    if (h.id !== id || h.notes) return h;
    changed = true;
    return { ...h, notes: notes.slice(0, SAVED_NOTES_MAX), fresh: true };
  });
  return changed ? { ...t, history } : t;
}

/**
 * Ayahs in the seven days before `now` (no streaks, no comparison): recited from memory by default,
 * or read with the text shown (`hide` false). Records from before the modes count for neither.
 */
export const ayatThisWeek = (t: TasmeeSettings, now: number, hide = true) =>
  t.history.filter((h) => h.hide === hide && now - h.at < 7 * 24 * 3600 * 1000).reduce((n, h) => n + h.to - h.from + 1, 0);

/** Ayahs recited from memory on the same calendar day as `now`. */
export const ayatToday = (t: TasmeeSettings, now: number) => {
  const day = new Date(now).toDateString();
  return t.history.filter((h) => h.hide === true && new Date(h.at).toDateString() === day).reduce((n, h) => n + h.to - h.from + 1, 0);
};

/** Days without a tasmee of the sura after which its home card goes away by itself. */
export const HOME_CARD_DAYS = 14;

/**
 * The home card «تسميع سورة X / سُمِّع منها N٪»: the sura of the latest tasmee from memory while it is not
 * complete, unless the reader hid the card (a long press) or 14 days passed without a tasmee of it
 * from memory (the Islamic review, 18 Dec: a reminder, not insistence). Null: no card.
 */
export function homeCardOf(t: TasmeeSettings, now: number): { sura: number; done: { n: number; of: number; pct: number | null }; next: number } | null {
  if (!t.homeCard || !t.lastSura) return null;
  const s = SURAS[t.lastSura - 1];
  if (!s) return null;
  const end = s.start + s.ayas - 1;
  const last = t.history.find((h) => h.hide === true && h.to >= s.start && h.from <= end);
  if (!last || now - last.at > HOME_CARD_DAYS * 24 * 3600 * 1000) return null;
  const done = suraDone(t.done, t.lastSura);
  const next = done === null ? null : firstUndone(t.done, t.lastSura);
  return done === null || next === null ? null : { sura: t.lastSura, done, next };
}

/** Places noted at least twice, most first. */
export const repeatedPlaces = (t: TasmeeSettings): { at: WordAt; times: number }[] =>
  Object.entries(t.weak)
    .filter(([, n]) => n >= 2)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10)
    .map(([k, times]) => {
      const [g, w] = k.split(':').map(Number);
      return { at: { g, w }, times };
    });

// ---------- The words of the Complex's text ----------

/** An ayah's words as the page shows them: tokens with an Arabic letter (pause marks and the ayah number stand alone). */
export const ayahWords = (text: string) => text.split(/\s+/).filter((w) => /[\u0621-\u064A\u0671-\u06D3]/.test(w));
