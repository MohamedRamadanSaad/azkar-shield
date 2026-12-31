/**
 * An endless strip over a fixed set of cards (Mohamed, 31 Dec: moving between the cards must be quick and smooth).
 *
 * The cards are a ring: each is made once and kept. The strip's position is one number that counts on, and a card's place
 * is worked out from it: the copy of the card nearest to where the strip is. So going to the next card makes nothing and
 * looks for nothing: O(1), whatever the number of cards.
 */

/** Positions on each side of the start before the strip's real end: hundreds of swipes one way. */
export const RING_ROUNDS = 40;
/** Fewer than this and a card would be asked to stand on both sides at once: the set is then repeated. */
const LEAST = 4;

export interface Ring {
  /** How many cards there are. */
  readonly n: number;
  /** How many places the ring has: `n`, or a few times it for a very small set. */
  readonly slots: number;
  /** The place the strip starts at: a whole number of rounds, so it is the first card. */
  readonly start: number;
  /** All its places. */
  readonly length: number;
}

export function ringOf(n: number): Ring {
  if (n < 2) return { n, slots: n, start: 0, length: Math.max(1, n) };
  const slots = n * Math.ceil(LEAST / n);
  return { n, slots, start: slots * RING_ROUNDS, length: slots * RING_ROUNDS * 2 + 1 };
}

const mod = (a: number, b: number) => ((a % b) + b) % b;
/** The card at a position, of the ring's own slots. */
export const slotAt = (r: Ring, pos: number): number => mod(pos, r.slots);
/** How far a slot is from a position, the shorter way: 0 is the one on view, ±1 its neighbours. */
export const awayFrom = (r: Ring, slot: number, pos: number): number => mod(slot - pos + r.slots / 2, r.slots) - r.slots / 2;
/** The nearest position that shows a card. */
export const nearest = (r: Ring, card: number, pos: number): number => pos + Math.round(mod(card - pos + r.n / 2, r.n) - r.n / 2);
