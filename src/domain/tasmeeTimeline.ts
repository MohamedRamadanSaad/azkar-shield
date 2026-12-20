/**
 * The timeline of a kept tasmee recording (design أ, 18 Dec): when the engine moved from word to
 * word, so the player lights the words of the mushaf as the recording plays.
 */

/** One step of the timeline: milliseconds into the recording, and the word the engine was on. */
export type TimelineStep = readonly [ms: number, g: number, w: number];

/** The word lit at `ms` into the recording: the latest step at or before it (null before the first). */
export function wordAtTime(timeline: readonly TimelineStep[], ms: number): { g: number; w: number } | null {
  let lo = 0;
  let hi = timeline.length - 1;
  let found = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (timeline[mid][0] <= ms) {
      found = mid;
      lo = mid + 1;
    } else hi = mid - 1;
  }
  return found < 0 ? null : { g: timeline[found][1], w: timeline[found][2] };
}

/** The time an ayah starts in the recording (its first step), or null when the engine never reached it. */
export function timeOfAyah(timeline: readonly TimelineStep[], g: number): number | null {
  const s = timeline.find((x) => x[1] === g);
  return s ? s[0] : null;
}

/**
 * The time the engine reached a word, or passed it (a word not heard is never reached): the first step at
 * or after it in the mushaf's order. Null when the recording ends before it.
 */
export function timeOfWord(timeline: readonly TimelineStep[], at: { g: number; w: number }): number | null {
  const s = timeline.find((x) => x[1] > at.g || (x[1] === at.g && x[2] >= at.w));
  return s ? s[0] : null;
}
