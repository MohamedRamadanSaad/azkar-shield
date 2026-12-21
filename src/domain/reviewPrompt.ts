/**
 * When to ask for a rating on Google Play (Mohamed, 21 Dec: «بعد ٣ أو ٤ مرات يفتح فيها التطبيق»).
 * Pure: the caller stores the state and decides how the ask looks (the board «طلب التقييم»).
 *
 * - An open counts when the app comes to the foreground at least OPEN_GAP_MS after the last counted
 *   one, so a quick back-and-forth is one open, and a morning and an evening are two.
 * - Never on the first day (first counted open less than FIRST_DAY_MS ago), never in the middle of the
 *   adhan screen or the azkar nudge (the caller says so with `busy`).
 * - The first ask comes at the ASK_AT_OPENS-th counted open. «لاحقًا» asks again after
 *   SNOOZE_OPENS more opens; at most MAX_ASKS asks in all. After the user went to rate («قيّم»), or said
 *   «لا»/never, it never asks again. Google Play gives the app no word on whether a rating was left.
 * - Policy (Google Play): no reward for rating, and the answer to «هل نفعك؟» never decides who is sent
 *   to the store; whoever chooses to rate goes there.
 */

export const OPEN_GAP_MS = 4 * 60 * 60 * 1000;
export const FIRST_DAY_MS = 24 * 60 * 60 * 1000;
export const ASK_AT_OPENS = 4;
export const SNOOZE_OPENS = 5;
export const MAX_ASKS = 3;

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
  /** done: went to rate; never: asked not to be asked. */
  readonly closed: 'done' | 'never' | null;
}

export const REVIEW_PROMPT_DEFAULT: ReviewPromptState = { opens: 0, firstAt: 0, lastAt: 0, asks: 0, nextAt: ASK_AT_OPENS, closed: null };

/** The app came to the foreground at `now`: counts it as an open when it is far enough from the last. */
export function noteOpen(s: ReviewPromptState, now: number): ReviewPromptState {
  if (s.opens > 0 && now - s.lastAt < OPEN_GAP_MS && now >= s.lastAt) return s;
  return { ...s, opens: s.opens + 1, firstAt: s.firstAt || now, lastAt: now };
}

/** Whether to show the ask now. `busy`: the adhan screen, the azkar nudge or another sheet is up. */
export function shouldAsk(s: ReviewPromptState, now: number, busy = false): boolean {
  if (busy || s.closed) return false;
  if (s.asks >= MAX_ASKS) return false;
  if (s.opens < s.nextAt) return false;
  if (!s.firstAt || now - s.firstAt < FIRST_DAY_MS) return false;
  return true;
}

export type ReviewAnswer = 'rate' | 'later' | 'never';

/** The ask was shown and answered. «rate»: went to rate (Play's sheet or the store). */
export function answer(s: ReviewPromptState, a: ReviewAnswer): ReviewPromptState {
  const asks = s.asks + 1;
  if (a === 'rate') return { ...s, asks, closed: 'done' };
  if (a === 'never') return { ...s, asks, closed: 'never' };
  return { ...s, asks, nextAt: s.opens + SNOOZE_OPENS };
}

/** Reads a stored state, filling what is missing or malformed. */
export function reviewPromptOf(v: unknown): ReviewPromptState {
  const o = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>;
  const n = (k: keyof ReviewPromptState, d: number) => (typeof o[k] === 'number' && Number.isFinite(o[k]) && (o[k] as number) >= 0 ? (o[k] as number) : d);
  const closed = o.closed === 'done' || o.closed === 'never' ? o.closed : null;
  return { opens: n('opens', 0), firstAt: n('firstAt', 0), lastAt: n('lastAt', 0), asks: n('asks', 0), nextAt: n('nextAt', ASK_AT_OPENS), closed };
}
