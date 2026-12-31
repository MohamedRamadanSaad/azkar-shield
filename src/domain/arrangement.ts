/** What «ترتيب الأذكار» changes, kept aside until «حفظ» (Mohamed, 31 Dec): the counts, the order, the essentials and what is off. */
import type { Settings } from './types';

export type Arrangement = Pick<Settings, 'counts' | 'order' | 'essentials' | 'hidden' | 'own'>;

export const arrangementOf = (s: Arrangement): Arrangement => ({ counts: s.counts, order: s.order, essentials: s.essentials, hidden: s.hidden, own: s.own });

const written = (a: Arrangement): string =>
  JSON.stringify([Object.entries(a.counts).sort(([x], [y]) => (x < y ? -1 : 1)), a.order, a.essentials, [...a.hidden].sort(), a.own]);

/** The same choices, however they were reached: a change undone by hand leaves nothing to save. */
export const sameArrangement = (a: Arrangement, b: Arrangement): boolean => written(a) === written(b);

export interface Seat {
  readonly y: number;
  readonly h: number;
}

/** Where a row dragged `dy` from seat `from` would land: it takes a row's seat once its edge passes that row's middle. */
export function landingSeat(seats: readonly Seat[], from: number, dy: number): number {
  const me = seats[from];
  let to = from;
  if (dy > 0) for (let j = from + 1; j < seats.length && me.y + me.h + dy > seats[j].y + seats[j].h / 2; j++) to = j;
  else for (let j = from - 1; j >= 0 && me.y + dy < seats[j].y + seats[j].h / 2; j--) to = j;
  return to;
}

/** How far the row travels from its seat to that one: over the rows between them. */
export function travel(seats: readonly Seat[], from: number, to: number): number {
  let d = 0;
  if (to > from) for (let j = from + 1; j <= to; j++) d += seats[j].h;
  else for (let j = to; j < from; j++) d -= seats[j].h;
  return d;
}
