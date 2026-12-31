/**
 * When to ask for a rating on Google Play (Mohamed, 21 Dec: «بعد ٣ أو ٤ مرات يفتح فيها التطبيق»).
 * Pure: the caller stores the state and decides how the ask looks (the board «طلب التقييم»).
 *
 * - Every open counts (Mohamed, 30 Dec: «فتحت خمس مرات ومطلعتش», when opens within four hours were one); only a
 *   return within OPEN_GAP_MS, such as from a permission question, is the same open.
 * - Never on the first day (first counted open less than FIRST_DAY_MS ago), never in the middle of the
 *   adhan screen or the azkar nudge (the caller says so with `busy`).
 * - The first ask comes at the ASK_AT_OPENS-th counted open. It is not lost after once (Mohamed, 30 Dec): until he
 *   says «قيّمت من قبل» it comes back, further apart each time: after SNOOZE_OPENS opens, and not before SNOOZE_DAYS
 *   days since he answered it, so whoever opens the app at every prayer is not asked every day. Google Play gives the app no word on
 *   whether a rating was left, so going to the store does not end it; only his own word does.
 * - Policy (Google Play): no reward for rating, and nothing sorts people by their opinion before the store;
 *   whoever chooses to rate goes there.
 */

export const OPEN_GAP_MS = 10 * 1000;
export const FIRST_DAY_MS = 24 * 60 * 60 * 1000;
export const ASK_AT_OPENS = 4;
/** How many opens each ask waits after the one before; the last holds for all that follow. */
export const SNOOZE_OPENS: readonly number[] = [5, 10, 20, 30];
/** And how many days at least, in the same order. */
export const SNOOZE_DAYS: readonly number[] = [1, 3, 5, 8];
const daysAfter = (asks: number): number => (asks > 0 ? SNOOZE_DAYS[Math.min(asks, SNOOZE_DAYS.length) - 1] : 0);
export const snoozeAfter = (asks: number): number => SNOOZE_OPENS[Math.min(asks, SNOOZE_OPENS.length) - 1];

export interface ReviewPromptState {
  /** Counted opens so far. */
  readonly opens: number;
  /** When the first counted open happened (ms), 0 before any. */
  readonly firstAt: number;
  /** When the last counted open happened (ms). */
  readonly lastAt: number;
  /** How many times the ask was shown. */
  readonly asks: number;
  /** The counted open from which the ask may show again. */
  readonly nextAt: number;
  /** When it was last answered (ms), 0 before any, or when that was before this was kept. */
  readonly askedAt: number;
  /** rated: he said he has; never: asked not to be asked, while the card offered it (to 30 Dec). */
  readonly closed: 'rated' | 'never' | null;
}

export const REVIEW_PROMPT_DEFAULT: ReviewPromptState = { opens: 0, firstAt: 0, lastAt: 0, asks: 0, nextAt: ASK_AT_OPENS, askedAt: 0, closed: null };

/** The app came to the foreground at `now`: counts it as an open when it is far enough from the last. */
export function noteOpen(s: ReviewPromptState, now: number): ReviewPromptState {
  if (s.opens > 0 && now - s.lastAt < OPEN_GAP_MS && now >= s.lastAt) return s;
  return { ...s, opens: s.opens + 1, firstAt: s.firstAt || now, lastAt: now };
}

/** Whether to show the ask now. `busy`: the adhan screen, the azkar nudge or another sheet is up. */
export function shouldAsk(s: ReviewPromptState, now: number, busy = false): boolean {
  if (busy || s.closed) return false;
  if (s.opens < s.nextAt) return false;
  if (s.askedAt && now >= s.askedAt && now - s.askedAt < daysAfter(s.asks) * FIRST_DAY_MS) return false;
  if (!s.firstAt || now - s.firstAt < FIRST_DAY_MS) return false;
  return true;
}

/** rate: went to the store; rated: «قيّمت من قبل»; later: put away, or wrote to us. */
export type ReviewAnswer = 'rate' | 'rated' | 'later';

/** The ask was shown and answered. */
export function answer(s: ReviewPromptState, a: ReviewAnswer, now: number): ReviewPromptState {
  const asks = s.asks + 1;
  return a === 'rated' ? { ...s, asks, askedAt: now, closed: 'rated' } : { ...s, asks, askedAt: now, nextAt: s.opens + snoozeAfter(asks) };
}

/** Reads a stored state, filling what is missing or malformed. */
export function reviewPromptOf(v: unknown): ReviewPromptState {
  const o = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>;
  const n = (k: keyof ReviewPromptState, d: number) => (typeof o[k] === 'number' && Number.isFinite(o[k]) && (o[k] as number) >= 0 ? (o[k] as number) : d);
  const closed = o.closed === 'rated' || o.closed === 'never' ? o.closed : null;
  const opens = n('opens', 0);
  const base = { opens, firstAt: n('firstAt', 0), lastAt: n('lastAt', 0), askedAt: n('askedAt', 0) };
  // «done» of the first card meant only that the store was opened: he is asked once more, after a while.
  if (o.closed === 'done') return { ...base, asks: 1, nextAt: opens + snoozeAfter(1), closed: null };
  const nextAt = n('nextAt', ASK_AT_OPENS);
  // Kept before every open counted: five opens from here at most.
  return { ...base, asks: n('asks', 0), nextAt: typeof o.askedAt === 'number' ? nextAt : Math.min(nextAt, opens + snoozeAfter(1)), closed };
}
