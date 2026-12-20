/** How the statistics look: zero as a dash, the red for a drop, and each calendar day's inks. */
import type { DayFill } from '../../domain/stats';
import { mix, type Tokens } from '../theme';

/** The week from Saturday, as the calendar shows it. */
export const SAT_FIRST = [6, 0, 1, 2, 3, 4, 5];

/**
 * Zero is shown as a dash: the Arabic zero «٠» is a small dot and reads like
 * a bullet at tile size. Screen readers still hear the value (see `zeroA11y`).
 */
export const ZERO = '—';

export function statValue(n: number, format: (n: number) => string): string {
  return n === 0 ? ZERO : format(n);
}

/** Missed azkar shown per page. */
export const MISSED_PAGE = 4;

/** Red for a drop, a little lighter in dark mode so it keeps its contrast. */
export function downColor(c: Tokens) {
  return c.mode === 'dark' ? '#E58A82' : '#B3443C';
}

/** Empty squares in the year heatmap (too small for the calendar's outline). */
export function heatEmpty(c: Tokens) {
  return c.line;
}

export interface DayLook {
  /** Number colour over the top (evening) half, and the colour behind it. */
  top: string;
  topBg: string;
  /** Number colour over the bottom (morning) half, and the colour behind it. */
  bottom: string;
  bottomBg: string;
  /** Outline of the empty "cup"; null when the day is full, in the future or today with nothing yet. */
  outline: string | null;
}

/**
 * How a calendar day looks. The number sits across the split between the two
 * halves, so each half gets its own ink: white (`onE`) where the night half is
 * filled, gold ink (`onM`) on the morning half, the normal ink on the empty
 * card. Future days are just a faded number; past days with nothing done are
 * an empty outline, which reads as "not filled" rather than as a pale fill.
 */
export function dayLook(fill: DayFill, at: { today: boolean; future: boolean }, c: Tokens): DayLook {
  if (at.future) {
    // Faded but still readable (at least 4.5:1 against the card).
    const faded = mix(c.muted, c.card, 0.12);
    return { top: faded, topBg: c.card, bottom: faded, bottomBg: c.card, outline: null };
  }
  const m = fill === 'morning' || fill === 'full';
  const e = fill === 'evening' || fill === 'full';
  return {
    top: e ? c.sessionFill.onE : c.ink,
    topBg: e ? c.sessionFill.e : c.card,
    bottom: m ? c.sessionFill.onM : c.ink,
    bottomBg: m ? c.sessionFill.m : c.card,
    // Today is not "missed" yet, so it keeps only its accent ring.
    // Blend picked for >= 3:1 against the card (WCAG non-text) while staying quiet.
    outline: fill === 'full' || (at.today && fill === 'none') ? null : mix(c.line, c.muted, c.mode === 'dark' ? 0.5 : 0.6),
  };
}
