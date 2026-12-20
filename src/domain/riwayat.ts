/**
 * «المصحف بروايات متعددة» (Mohamed, 15 Dec): the King Fahd Complex's mushaf in seven
 * riwayat of four imams. Hafs is in the app; the other six download when chosen and
 * then work without internet. Not «القراءات السبع»: these are seven riwayat, not the
 * seven qira'at (Qunbul and the riwayat of Ibn Amir, Hamza and al-Kisa'i are not
 * published by the Complex).
 *
 * Each riwaya numbers its ayahs by its own count, so what is built on Hafs's numbering
 * (the tafsir, the recitations, the search, the wird) stays with Hafs.
 */
import { RIWAYA_PACKS, type RiwayaPack } from '../data/riwayatPacks';
import type { Settings } from './types';

export type RiwayaId = 'hafs' | 'shubah' | 'warsh' | 'qalun' | 'duri' | 'susi' | 'bazzi';
export type ImamId = 'asim' | 'nafi' | 'abuamr' | 'ibnkathir';

export interface Riwaya {
  readonly id: RiwayaId;
  readonly imam: ImamId;
  /** The ayah count of the Complex's file. */
  readonly ayahs: number;
  /** The font file as the Complex publishes it (inside the pack; Hafs's is in the app). */
  readonly font: string;
}

export const RIWAYAT: readonly Riwaya[] = [
  { id: 'hafs', imam: 'asim', ayahs: 6236, font: 'KFGQPC-Hafs-V30.ttf' },
  { id: 'shubah', imam: 'asim', ayahs: 6236, font: 'KFGQPC Shubah V30.ttf' },
  { id: 'warsh', imam: 'nafi', ayahs: 6214, font: 'KFGQPC Warsh V30.ttf' },
  { id: 'qalun', imam: 'nafi', ayahs: 6214, font: 'KFGQPC Qalun V30.ttf' },
  { id: 'duri', imam: 'abuamr', ayahs: 6217, font: 'UthmanicDouri V20.ttf' },
  // al-Susi is held back (Mohamed, 15 Dec: «لو فيه مشكله شيل الروايه»): the Complex's file marks an
  // extra ayah end at al-Mulk 9; it returns once the Complex answers.
  { id: 'bazzi', imam: 'ibnkathir', ayahs: 6220, font: 'KFGQPC Bazzi V30.ttf' },
];

export const isRiwaya = (v: unknown): v is RiwayaId => RIWAYAT.some((r) => r.id === v);
export const riwayaOf = (id: RiwayaId): Riwaya => RIWAYAT.find((r) => r.id === id) ?? RIWAYAT[0];

/** The download for a riwaya; Hafs has none. */
export const packOf = (id: RiwayaId): RiwayaPack | null => (id === 'hafs' ? null : (RIWAYA_PACKS.find((p) => p.id === id) ?? null));

/** The font family a riwaya's text is drawn in once its font is loaded. */
export const riwayaFontFamily = (id: RiwayaId): string => (id === 'hafs' ? 'KFGQPC-Hafs' : `KFGQPC-${id}`);

export interface RiwayatSettings {
  /** The riwaya being read. */
  readonly current: RiwayaId;
  /** The page last open in each riwaya other than Hafs (Hafs keeps quran.page). */
  readonly pages: Readonly<Partial<Record<RiwayaId, number>>>;
}

export const DEFAULT_RIWAYAT: RiwayatSettings = { current: 'hafs', pages: {} };

export function cleanRiwayat(raw: unknown): RiwayatSettings {
  const r = (raw ?? {}) as Partial<Record<keyof RiwayatSettings, unknown>>;
  const pages: Partial<Record<RiwayaId, number>> = {};
  if (r.pages && typeof r.pages === 'object')
    for (const [k, v] of Object.entries(r.pages as Record<string, unknown>))
      if (k !== 'hafs' && isRiwaya(k) && typeof v === 'number' && Number.isInteger(v) && v >= 1 && v <= 604) pages[k] = v;
  return { current: isRiwaya(r.current) ? r.current : 'hafs', pages };
}

/** The page to open a riwaya at: where it was left, else the first page. */
export const riwayaPage = (s: RiwayatSettings, id: RiwayaId, hafsPage: number): number => (id === 'hafs' ? hafsPage : (s.pages[id] ?? 1));

/** Leaving a page in the current riwaya remembers it for that riwaya only. */
export function withRiwayaPage(s: RiwayatSettings, page: number): RiwayatSettings {
  return s.current === 'hafs' ? s : { ...s, pages: { ...s.pages, [s.current]: page } };
}

/** The open page kept for the riwaya being read: Hafs in quran.page, the others in their own. */
export function savePage(s: Settings, riwaya: RiwayaId, page: number): Settings {
  if (riwaya === 'hafs') return s.quran.page === page ? s : { ...s, quran: { ...s.quran, page } };
  if (s.quran.riwayat.pages[riwaya] === page) return s;
  return { ...s, quran: { ...s.quran, riwayat: withRiwayaPage({ ...s.quran.riwayat, current: riwaya }, page) } };
}

/** Sura and ayah of the g-th ayah, by a riwaya's own sura counts. */
export function refIn(ayas: readonly number[], g: number): { sura: number; aya: number } {
  let left = g;
  for (let i = 0; i < ayas.length; i++) {
    if (left < ayas[i]) return { sura: i + 1, aya: left + 1 };
    left -= ayas[i];
  }
  return { sura: ayas.length, aya: ayas[ayas.length - 1] ?? 1 };
}
