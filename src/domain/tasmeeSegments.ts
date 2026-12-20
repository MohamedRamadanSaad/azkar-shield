/**
 * The passage the engine is told to expect (Mohamed, 20 Dec: «لازم تدّيله حقيقة ثابتة، على الأكثر سطر أو
 * اثنين اللي الراجل بيسمع فيهم»). The engine expects one sura's ayahs at a time (startMemorization); with
 * no passage it searches the whole Quran, which is much less sure. So a tasmee is told the part of one
 * page and one sura being read, and rolls on to the next part as the reader gets there:
 *
 * - inside one sura, when the reader reaches the part's last ayah, the next session starts at that same
 *   ayah (one ayah of overlap, so the reader is never outside what the engine expects) and runs to the
 *   end of the next page's part;
 * - at a sura's end, when the reader reaches its last word, the next session is the next sura's first part
 *   (the basmala and the first words come in the audio replayed into it);
 * - «من حيث تبدأ»: the engine listens freely only until it finds the place, then this takes over from there.
 *
 * Ayahs are counted over the whole Quran from 0 (as everywhere in the app), words from 0.
 */
import { PAGE_STARTS, SURAS } from '../data/quranMeta';
import type { WordAt } from './tasmee';

const TOTAL_AYAHS = 6236;

/** A stretch of ayahs of one sura, on one page (or two, with the overlap). */
export interface Segment {
  readonly from: number;
  readonly to: number;
}

export interface Passage {
  readonly surah: number;
  readonly fromAyah: number;
  readonly toAyah: number;
}

/** The sura (from 1) an ayah is in. */
export function suraOf(g: number): number {
  let lo = 0;
  let hi = SURAS.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (SURAS[mid].start <= g) lo = mid;
    else hi = mid - 1;
  }
  return lo + 1;
}

const suraEnd = (sura: number) => SURAS[sura - 1].start + SURAS[sura - 1].ayas - 1;

/** The page (from 1) an ayah begins on. */
export function pageOfAyah(g: number): number {
  let lo = 0;
  let hi = PAGE_STARTS.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (PAGE_STARTS[mid] <= g) lo = mid;
    else hi = mid - 1;
  }
  return lo + 1;
}

/** The last ayah beginning on a page. */
export const lastOnPage = (p: number) => (p < PAGE_STARTS.length ? PAGE_STARTS[p] : TOTAL_AYAHS) - 1;

/** The part of `g`'s page and sura from `g` on, no further than `limit`. */
export function segmentAt(g: number, limit: number): Segment {
  return { from: g, to: Math.max(g, Math.min(limit, suraEnd(suraOf(g)), lastOnPage(pageOfAyah(g)))) };
}

/**
 * The first segment from `g`: its page's part, or, when that is a single ayah closing the page with more
 * of the sura to come, on to the end of the next page's part too (so the first switch is not at once).
 */
export function startSegment(g: number, limit: number): Segment {
  const seg = segmentAt(g, limit);
  if (seg.to === seg.from && seg.to < limit && suraOf(seg.to + 1) === suraOf(seg.to)) return { from: g, to: segmentAt(seg.to + 1, limit).to };
  return seg;
}

/** What the engine is told for a segment. */
export function passageOf(seg: Segment): Passage {
  const sura = suraOf(seg.from);
  const start = SURAS[sura - 1].start;
  return { surah: sura, fromAyah: seg.from - start + 1, toAyah: seg.to - start + 1 };
}

/** The segments a passage is cut into, in order (for the tests and the diagnostic log). */
export function segmentsOf(from: number, to: number): Segment[] {
  const out: Segment[] = [];
  let g = from;
  while (g <= to && out.length < 700) {
    const seg = segmentAt(g, to);
    out.push(seg);
    g = seg.to + 1;
  }
  return out;
}

/**
 * The next session's segment once the reader is at `at`, or null to stay. `limit`: the passage's last ayah
 * (TOTAL_AYAHS - 1 for a tasmee from anywhere).
 */
export function advanceFrom(seg: Segment, limit: number, at: WordAt, wordsOf: (g: number) => number): Segment | null {
  if (seg.to >= limit) return null;
  const next = seg.to + 1;
  if (suraOf(next) === suraOf(seg.to)) {
    if (at.g < seg.to) return null;
    return { from: seg.to, to: segmentAt(next, limit).to };
  }
  // The sura ends here: on to the next one once its last word is reached.
  if (at.g < seg.to || (at.g === seg.to && at.w < wordsOf(seg.to) - 1)) return null;
  return segmentAt(next, limit);
}
