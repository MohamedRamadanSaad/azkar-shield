/**
 * The screens gallery's stand-in for services/tasmee (the engine and the microphone are native):
 * the files are there except on the first-use pages, and a tasmee plays a fixed set of the
 * engine's events on page 22 (al-Baqara 142–143), so the page, the note and the summary show.
 */
import type { TasmeeEvent } from '../../src/domain/tasmee';

const hash = typeof window !== 'undefined' ? window.location.hash : '';
const firstUse = /tasmee-(intro|download)/.test(hash);

export const haveEngine = () => !firstUse;
export const haveFile = () => !firstUse;
export const deleteEngine = () => undefined;
export const releaseEngine = async () => undefined;
export class TasmeeDownloadError extends Error {
  constructor(
    readonly reason: 'network' | 'space' | 'size',
    readonly done: number,
  ) {
    super(reason);
  }
}
export async function downloadEngine(_files: unknown, onProgress: (done: number, total: number) => void) {
  // Halfway, as the board shows it.
  onProgress(16e6, 33.4e6);
  await new Promise(() => undefined);
}

// The page's word (from 0), sent as the engine counts it (from 1).
const at = (surah: number, ayah: number, word: number) => ({ surah, ayah, word: word + 1 });
// Marks on words with a kasra and with tanween under the line (ٱلنَّاسِ، صِرَٰطࣲ), to look at them at 320 (18 Dec).
const SCRIPT: TasmeeEvent[] = [
  { type: 'position', state: 'locked', observed: [{ word: at(2, 143, 9), span: { start: at(2, 142, 0), end: at(2, 143, 9) } }] },
  { type: 'checker', id: 'w', state: 'confirmed', errorClass: 'wrong_word', location: at(2, 142, 3) },
  { type: 'checker', id: 'o', state: 'suspected', errorClass: 'omitted_word', location: at(2, 142, 7), due: true },
  { type: 'checker', id: 'p2', state: 'confirmed', errorClass: 'ghunna', location: at(2, 142, 19) },
  { type: 'checker', id: 'a', state: 'confirmed', errorClass: 'added_word', location: at(2, 143, 2) },
  { type: 'checker', id: 'p', state: 'confirmed', errorClass: 'madd_natural', location: at(2, 143, 5) },
];

// Marks on words with descenders and tanween kasr (شَيۡءࣲ، فِي، تَفَٰوُتࣲ، ٱلرَّحِيمِ), on al-Mulk (page 562) and al-Fatiha (page 1).
const MULK: TasmeeEvent[] = [
  { type: 'position', state: 'locked', observed: [{ word: at(67, 3, 12), span: { start: at(67, 1, 0), end: at(67, 3, 12) } }] },
  { type: 'checker', id: 'm1', state: 'confirmed', errorClass: 'wrong_word', location: at(67, 1, 7) },
  { type: 'checker', id: 'm2', state: 'confirmed', errorClass: 'ghunna', location: at(67, 3, 7) },
  { type: 'checker', id: 'm3', state: 'suspected', errorClass: 'omitted_word', location: at(67, 3, 9), due: true },
  { type: 'checker', id: 'm4', state: 'confirmed', errorClass: 'wrong_word', location: at(67, 3, 11) },
  { type: 'checker', id: 'm5', state: 'confirmed', errorClass: 'added_word', location: at(67, 3, 8) },
];
const FATIHA: TasmeeEvent[] = [
  { type: 'position', state: 'locked', observed: [{ word: at(1, 4, 0), span: { start: at(1, 1, 0), end: at(1, 4, 0) } }] },
  { type: 'checker', id: 'f1', state: 'confirmed', errorClass: 'wrong_word', location: at(1, 1, 3) },
  { type: 'checker', id: 'f2', state: 'confirmed', errorClass: 'madd_natural', location: at(1, 3, 1) },
  { type: 'checker', id: 'f3', state: 'confirmed', errorClass: 'added_word', location: at(1, 3, 1) },
];

export async function startTasmee(_passage: unknown, _pron: boolean, onEvents: (e: TasmeeEvent[]) => void) {
  setTimeout(() => onEvents(/tasmee-marks-1\b/.test(hash) ? FATIHA : /tasmee-marks\b/.test(hash) ? MULK : SCRIPT), 150);
  return { pause: () => undefined, resume: () => true, stop: async () => undefined, switchTo: () => undefined };
}
