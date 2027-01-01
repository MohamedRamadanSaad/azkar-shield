/**
 * The adhan screen (Mohamed, 13 Dec: «لما الأذان يجي تعرض شاشة فيها مساجد العالم»): when the
 * adhan notification is tapped, or the app is opened while the adhan plays, a full screen shows
 * the prayer, its time, the muezzin and his mosque drawn against the sky of that prayer, the
 * sunnah of answering the muezzin and the dua after the adhan, and a button that stops it.
 */
import type { MuezzinId, PrayerId } from './types';

/** Which mosque is drawn: the muezzin's own, or a plain one for the user's own file. */
export type MosqueScene = 'haram' | 'madinah' | 'egypt' | 'plain';

const SCENES: Record<MuezzinId, MosqueScene> = {
  mulla: 'haram',
  fajr: 'haram',
  october: 'egypt',
  surayhi: 'madinah',
  qassas: 'madinah',
  abdulbasit: 'egypt',
  tobar: 'egypt',
  ramadan: 'plain',
  qatami: 'plain',
  rifaat: 'egypt',
  minshawi: 'egypt',
};

export function sceneOf(muezzin: MuezzinId | null): MosqueScene {
  return muezzin ? (SCENES[muezzin] ?? 'plain') : 'plain';
}

/** The sky of each prayer, top to horizon; stars by night and at dawn. */
export interface Sky {
  readonly stops: readonly (readonly [number, string])[];
  readonly stars: boolean;
  /** The silhouette of the mosque against that sky. */
  readonly ink: string;
  /**
   * Sun or moon, clear of the words and of the arch: small in the middle of the top bar, between the app's name and the place; the Asr sun still
   * high, none at noon (overhead) nor at Maghrib (set). 0–1 of the width and of the sky.
   */
  readonly orb: { readonly x: number; readonly y: number; readonly r: number; readonly color: string } | null;
}

export const SKIES: Record<PrayerId, Sky> = {
  // True dawn: a white light lying across the horizon, not the orange of sunrise.
  fajr: {
    stops: [[0, '#0b1530'], [0.45, '#1b2d57'], [0.75, '#4f6286'], [1, '#c9d6e6']],
    stars: true,
    ink: '#0a0f1c',
    orb: { x: 0.5, y: 0.13, r: 0.025, color: '#f4ecd2' },
  },
  dhuhr: {
    stops: [[0, '#1d5fa8'], [0.55, '#5aa0dc'], [1, '#cfe6f6']],
    stars: false,
    ink: '#14233a',
    orb: null,
  },
  // At the Asr adhan the sun is still high and white, not the yellow low sun of its end.
  asr: {
    stops: [[0, '#2f6aa3'], [0.55, '#7fa7cc'], [1, '#d8dfc9']],
    stars: false,
    ink: '#1a1f2e',
    orb: { x: 0.5, y: 0.13, r: 0.04, color: '#fdf3d6' },
  },
  // Maghrib comes in when the whole disc has set (al-Bukhari 561): only the afterglow, no sun.
  maghrib: {
    stops: [[0, '#24324f'], [0.35, '#6b4f74'], [0.6, '#d07a55'], [0.8, '#f0b36a'], [1, '#f6d08f']],
    stars: false,
    ink: '#0d1220',
    orb: null,
  },
  isha: {
    stops: [[0, '#05081a'], [0.5, '#0e1838'], [1, '#22305a']],
    stars: true,
    ink: '#03050c',
    orb: { x: 0.5, y: 0.13, r: 0.03, color: '#f1ead2' },
  },
};

/**
 * The dua after the adhan, in the wording of al-Bukhari (614) from Jabir رضي الله عنه: «من قال
 * حين يسمع النداء: …حلّت له شفاعتي يوم القيامة». Before it, the sunnah of saying what the
 * muezzin says (Muslim 384), so the screen does not invite dua in place of answering him.
 */
export const ADHAN_DUA =
  'اللَّهُمَّ رَبَّ هَذِهِ الدَّعْوَةِ التَّامَّةِ، وَالصَّلَاةِ القَائِمَةِ، آتِ مُحَمَّدًا الوَسِيلَةَ وَالفَضِيلَةَ، وَابْعَثْهُ مَقَامًا مَحْمُودًا الَّذِي وَعَدْتَهُ';

/** How long an adhan played by its notification may still be sounding after its time. */
export const ADHAN_SOUND_MS = 4 * 60000;

/** The prayer a tapped notification or a playing alarm points at, if it is an adhan. */
export function adhanPrayerOf(data: unknown): PrayerId | null {
  const d = (data ?? {}) as { kind?: unknown; open?: unknown; prayer?: unknown };
  const isAdhan = d.kind === 'adhan' || d.open === 'adhan';
  const p = d.prayer;
  return isAdhan && (p === 'fajr' || p === 'dhuhr' || p === 'asr' || p === 'maghrib' || p === 'isha') ? p : null;
}
