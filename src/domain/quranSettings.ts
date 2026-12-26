/**
 * «القرآن الكريم»: how the mushaf is shown and how recitation plays.
 *
 * Recitation is streamed ayah by ayah from the Islamic Network CDN (alquran.cloud):
 * one file per ayah, numbered 1–6236 like the app's ayah index + 1, so the ayah
 * being recited is known exactly. Its terms: recitations licensed to it by the
 * reciters or their estates for free, non-commercial redistribution; streaming
 * and embedding for personal and educational use. This app is free with no ads.
 */
import { TAFSIRS, type TafsirId } from '../data/quranMeta';
import type { Lang } from './types';
import { cleanHistory } from './readingHistory';
import { cleanRecitations } from './recitations';
import { cleanAyahNumber, DEFAULT_AYAH_NUMBER, type AyahNumberLook } from './ayahNumber';
import { cleanRiwayat, DEFAULT_RIWAYAT, type RiwayatSettings } from './riwayat';
import { cleanTasmee, DEFAULT_TASMEE, type TasmeeSettings } from './tasmee';

/** The ayah sheet's buttons: the three tafsirs, then «تحليل الكلمات». */
export type SheetTab = TafsirId | 'sarf';
export const SHEET_TABS: readonly SheetTab[] = [...TAFSIRS.map((x) => x.id), 'sarf'];
/** The buttons in a language: the Urdu translation leads in Urdu, and is not offered in the others. */
export const sheetTabs = (lang: Lang): readonly SheetTab[] =>
  lang === 'ur' ? ['junagarhi', ...SHEET_TABS.filter((x) => x !== 'junagarhi')] : SHEET_TABS.filter((x) => x !== 'junagarhi');
/** What the sheet opens on: the one chosen last, or the language's first when that one is not offered in it. */
export const sheetTab = (chosen: SheetTab, lang: Lang): SheetTab => (sheetTabs(lang).includes(chosen) ? chosen : sheetTabs(lang)[0]);

export type MushafView = 'pages' | 'scroll';

/** How the page is drawn: the green Haram frame (default), or plain, without a frame, the text as wide as the screen. */
/** The mushaf's look: four framed designs named after printed mushafs, or no frame at all. */
export type MushafLook = 'green' | 'blue' | 'red' | 'egypt' | 'plain';
export const MUSHAF_LOOKS: readonly MushafLook[] = ['green', 'blue', 'red', 'egypt', 'plain'];
/** The colour of the page by day (Mohamed, 20 Dec: four light papers in place of the white switch; yellow by default). */
/** Mohamed, 20 Dec: «yellow» is the mushaf's own paper as it always was; «cream» a lighter yellow beside it. */
export type MushafPaper = 'white' | 'cream' | 'yellow' | 'green' | 'blue';
export const MUSHAF_PAPERS: readonly MushafPaper[] = ['white', 'cream', 'yellow', 'green', 'blue'];

export interface Reciter {
  readonly id: string;
  readonly edition: string;
  readonly bitrate: 64 | 128 | 192;
}

/**
 * The reciters offered: Minshawi and Husary, murattal and mujawwad, then (Mohamed, 14 Dec) every
 * other ayah-by-ayah reciter the same source has in fair quality, at the best rate it serves
 * for each (Ibrahim Al-Akhdar left out: 32 kbps only).
 */
export const RECITERS: readonly Reciter[] = [
  { id: 'minshawi', edition: 'ar.minshawi', bitrate: 128 },
  { id: 'minshawi-mujawwad', edition: 'ar.minshawimujawwad', bitrate: 64 },
  { id: 'husary', edition: 'ar.husary', bitrate: 128 },
  { id: 'husary-mujawwad', edition: 'ar.husarymujawwad', bitrate: 128 },
  { id: 'alafasy', edition: 'ar.alafasy', bitrate: 128 },
  { id: 'sudais', edition: 'ar.abdurrahmaansudais', bitrate: 192 },
  { id: 'shuraym', edition: 'ar.saoodshuraym', bitrate: 64 },
  { id: 'maher', edition: 'ar.mahermuaiqly', bitrate: 128 },
  { id: 'hudhaify', edition: 'ar.hudhaify', bitrate: 128 },
  { id: 'basfar', edition: 'ar.abdullahbasfar', bitrate: 192 },
  { id: 'rifai', edition: 'ar.hanirifai', bitrate: 192 },
  { id: 'shaatree', edition: 'ar.shaatree', bitrate: 128 },
  { id: 'ajamy', edition: 'ar.ahmedajamy', bitrate: 128 },
  { id: 'ayyoub', edition: 'ar.muhammadayyoub', bitrate: 128 },
  { id: 'jibreel', edition: 'ar.muhammadjibreel', bitrate: 128 },
  { id: 'abdulbasit', edition: 'ar.abdulsamad', bitrate: 64 },
  { id: 'sowaid', edition: 'ar.aymanswoaid', bitrate: 64 },
];
export type ReciterId = (typeof RECITERS)[number]['id'];

export const AUDIO_SOURCE = { name: 'Islamic Network (alquran.cloud)', url: 'https://alquran.cloud', cdn: 'https://cdn.islamic.network' } as const;

export const reciterOf = (id: string): Reciter => RECITERS.find((r) => r.id === id) ?? RECITERS[0];

/** The recitation of one ayah (g is 0-based over the whole Quran). */
export const ayahAudioUrl = (reciter: string, g: number) => {
  const r = reciterOf(reciter);
  return `${AUDIO_SOURCE.cdn}/quran/audio/${r.bitrate}/${r.edition}/${g + 1}.mp3`;
};

/** «مرتل» or «مجوّد», for the reciters heard in both styles; null for the rest. */
export function reciterStyle(id: string): 'murattal' | 'mujawwad' | null {
  if (id.endsWith('-mujawwad')) return 'mujawwad';
  return RECITERS.some((r) => r.id === `${id}-mujawwad`) || id === 'abdulbasit' ? 'murattal' : null;
}

/** Choosing a reciter: it becomes the most recent, ahead of the ones chosen before it. */
export function chooseReciter(l: ListenSettings, id: ReciterId): Pick<ListenSettings, 'reciter' | 'recent'> {
  return { reciter: id, recent: [id, ...[l.reciter, ...l.recent].filter((r) => r !== id)].filter((r, i, a) => a.indexOf(r) === i).slice(0, RECITERS.length) };
}

/**
 * The reciters in the order the list shows them: the one chosen last first (selected), then the
 * rest in their usual order (Mohamed, 15 Dec 17:50: only the last one moves up, not a history).
 */
export function reciterOrder(l: ListenSettings): ReciterId[] {
  return [l.reciter, ...RECITERS.map((r) => r.id as ReciterId)].filter((r, i, a) => a.indexOf(r) === i);
}

/** What to play: one ayah, up to a chosen ayah, or on to the end of the Quran. */
export type ListenScope = 'one' | 'range' | 'open';

/** Seconds of silence after each ayah: 0 to 120, or «بطول الآية» (as long as the ayah took). */
export const PAUSE_AS_LONG = -1;
export const PAUSE_STEPS: readonly number[] = [0, 1, 2, 3, 5, 10, 15, 20, 30, 45, 60, 90, 120, PAUSE_AS_LONG];

export interface ListenSettings {
  readonly reciter: ReciterId;
  /** Reciters chosen before, most recent first (Mohamed, 15 Dec: the list follows who he listened to). */
  readonly recent: readonly ReciterId[];
  readonly scope: ListenScope;
  /** Times each ayah is recited (1–10). */
  readonly repeatAyah: number;
  /** Times the whole range is recited (1–10; 0 = without end). */
  readonly repeatRange: number;
  /** Seconds after each ayah, or PAUSE_AS_LONG. */
  readonly pause: number;
  /** Turn the page with the recitation. */
  readonly follow: boolean;
  /** Keep reciting after leaving the mushaf or locking the phone (with media controls). */
  readonly background: boolean;
  /** Save each recited ayah on the phone, so it plays again without internet. */
  readonly keep: boolean;
}

export interface QuranSettings {
  readonly view: MushafView;
  readonly look: MushafLook;
  /** The mushaf's words drawn heavier (Mohamed, 12 Dec): the font has no bold of its own. */
  readonly bold: boolean;
  /** The page last open (1–604). */
  readonly page: number;
  readonly night: boolean;
  /** The page's paper by day (Mohamed, 20 Dec); the night keeps its own dark page. Was a white switch (16 Dec). */
  readonly paper: MushafPaper;
  /** «رقم الآية»: the colours of the sign that ends an ayah (Hafs). */
  readonly ayahNumber: AyahNumberLook;
  readonly listen: ListenSettings;
  /** Saved recitations («تلاوات»). */
  readonly recitations: readonly import('./recitations').Recitation[];
  /** «القراءات السابقة»: where each reading started, newest first. */
  readonly history: readonly import('./readingHistory').Reading[];
  /** «المصحف بروايات متعددة»: the riwaya read and the page left in each (Hafs keeps `page`). */
  readonly riwayat: RiwayatSettings;
  /** What an ayah's sheet opens on: a tafsir or «تحليل الكلمات», the one chosen last there or in the mushaf's options (17 Dec). */
  readonly tafsir: SheetTab;
  /** «التسميع»: its choices and the history kept on the phone. */
  readonly tasmee: TasmeeSettings;
  /** «التجويد الملوّن» (تجريبي, Hafs only): the coloured layer on the page, and its colour key open. Off by default. */
  readonly tajweed: boolean;
  readonly tajweedKey: boolean;
  /** «تجويد الكلمة»: the hint «اضغط مطوّلًا على كلمة» was seen (shown once, the first time the colours are on). */
  readonly tajweedHint: boolean;
}

export const DEFAULT_LISTEN: ListenSettings = { reciter: 'minshawi', recent: [], scope: 'open', repeatAyah: 1, repeatRange: 1, pause: 0, follow: true, background: true, keep: true };
export const DEFAULT_QURAN: QuranSettings = { view: 'pages', look: 'plain', bold: true, page: 1, night: false, paper: 'yellow', ayahNumber: DEFAULT_AYAH_NUMBER, listen: DEFAULT_LISTEN, recitations: [], history: [], riwayat: DEFAULT_RIWAYAT, tafsir: 'muyassar', tasmee: DEFAULT_TASMEE, tajweed: false, tajweedKey: true, tajweedHint: false };

const int = (v: unknown, lo: number, hi: number, d: number) => (typeof v === 'number' && Number.isInteger(v) && v >= lo && v <= hi ? v : d);

export function cleanQuran(raw: unknown): QuranSettings {
  const q = (raw ?? {}) as Partial<Record<keyof QuranSettings, unknown>>;
  const l = (q.listen ?? {}) as Partial<Record<keyof ListenSettings, unknown>>;
  return {
    view: q.view === 'scroll' ? 'scroll' : 'pages',
    // No frame is the default (Mohamed, 12 Dec): the lines reach nearer the edges, so the text is larger.
    look: MUSHAF_LOOKS.includes(q.look as MushafLook) ? (q.look as MushafLook) : 'plain',
    bold: q.bold !== false,
    page: int(q.page, 1, 604, 1),
    night: q.night === true,
    // The old white switch: whoever turned it on keeps white; everyone else gets the yellow default.
    paper: MUSHAF_PAPERS.includes(q.paper as MushafPaper) ? (q.paper as MushafPaper) : (q as { white?: unknown }).white === true ? 'white' : 'yellow',
    ayahNumber: cleanAyahNumber(q.ayahNumber),
    listen: {
      reciter: RECITERS.some((r) => r.id === l.reciter) ? (l.reciter as ReciterId) : DEFAULT_LISTEN.reciter,
      recent: Array.isArray(l.recent) ? (l.recent.filter((id, i, a) => RECITERS.some((r) => r.id === id) && a.indexOf(id) === i) as ReciterId[]) : [],
      scope: l.scope === 'one' || l.scope === 'range' ? l.scope : 'open',
      repeatAyah: int(l.repeatAyah, 1, 10, 1),
      repeatRange: int(l.repeatRange, 0, 10, 1),
      pause: PAUSE_STEPS.includes(l.pause as number) ? (l.pause as number) : 0,
      follow: l.follow !== false,
      background: l.background !== false,
      keep: l.keep !== false,
    },
    recitations: cleanRecitations(q.recitations),
    history: cleanHistory(q.history),
    riwayat: cleanRiwayat(q.riwayat),
    tafsir: q.tafsir === 'sarf' || TAFSIRS.some((x) => x.id === q.tafsir) ? (q.tafsir as SheetTab) : 'muyassar',
    tasmee: cleanTasmee(q.tasmee),
    tajweed: q.tajweed === true,
    tajweedKey: q.tajweedKey !== false,
    tajweedHint: q.tajweedHint === true,
  };
}

/** Where a recitation is: the ayah, how many times it has been recited, and the round of the range. */
export interface ListenStep {
  readonly g: number;
  readonly ayahRound: number;
  readonly rangeRound: number;
}

export interface ListenPlan {
  readonly from: number;
  /** The last ayah (inclusive). */
  readonly to: number;
  readonly repeatAyah: number;
  /** 0 = without end. */
  readonly repeatRange: number;
}

/** The plan for a start ayah and the settings: one ayah, a range, or to the end of the Quran. */
export function planOf(from: number, to: number | null, s: ListenSettings): ListenPlan {
  const last = s.scope === 'one' ? from : s.scope === 'range' && to !== null && to >= from ? to : 6235;
  return { from, to: last, repeatAyah: s.repeatAyah, repeatRange: s.scope === 'open' ? 1 : s.repeatRange };
}

/** The step after `step`, or null when the plan is done. */
export function nextStep(plan: ListenPlan, step: ListenStep): ListenStep | null {
  if (step.ayahRound < plan.repeatAyah) return { ...step, ayahRound: step.ayahRound + 1 };
  if (step.g < plan.to) return { g: step.g + 1, ayahRound: 1, rangeRound: step.rangeRound };
  if (plan.repeatRange === 0 || step.rangeRound < plan.repeatRange) return { g: plan.from, ayahRound: 1, rangeRound: step.rangeRound + 1 };
  return null;
}

export const firstStep = (plan: ListenPlan): ListenStep => ({ g: plan.from, ayahRound: 1, rangeRound: 1 });

/** Seconds to wait after an ayah that took `took` seconds. */
export const pauseAfter = (pause: number, took: number) => (pause === PAUSE_AS_LONG ? Math.min(120, Math.max(0, took)) : pause);
