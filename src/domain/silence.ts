/**
 * «صامت وقت الصلاة» (Mohamed, 25 Dec): when the phone is silent around each prayer. It starts some
 * minutes after the adhan, never with it, so the adhan is heard whole; Friday's Dhuhr lasts an hour,
 * for the khutbah and the prayer. The native helper (SilentTime.kt) does the rest and gives the phone back.
 */
import { PRAYER_IDS, addDays, computeDayTimes } from './prayerTimes';
import type { PrayerSilence, Settings } from './types';

/** The longest adhan of the app is about four minutes. */
export const SILENCE_AFTER = [5, 10, 15, 20] as const;
export const SILENCE_LASTS = [15, 20, 30, 45] as const;
export const FRIDAY_LASTS = 60;
export const DEFAULT_SILENCE: PrayerSilence = { on: false, after: 5, lasts: 30 };

export function cleanSilence(v: Partial<PrayerSilence> | undefined): PrayerSilence {
  const pick = (n: number | undefined, from: readonly number[], other: number) => (n !== undefined && from.includes(n) ? n : other);
  return { on: v?.on === true, after: pick(v?.after, SILENCE_AFTER, DEFAULT_SILENCE.after), lasts: pick(v?.lasts, SILENCE_LASTS, DEFAULT_SILENCE.lasts) };
}

export interface SilentWindow {
  readonly from: number;
  readonly to: number;
}

export function silentWindows(now: Date, settings: Settings, days = 10): SilentWindow[] {
  const { on, after, lasts } = settings.silence;
  if (!on) return [];
  const out: SilentWindow[] = [];
  for (let i = 0; i < days; i++) {
    const day = addDays(now, i);
    const times = computeDayTimes(day, settings.location, settings.offsets, settings.method, settings.asr);
    for (const id of PRAYER_IDS) {
      const from = times[id].getTime() + after * 60_000;
      if (from > now.getTime()) out.push({ from, to: from + (id === 'dhuhr' && day.getDay() === 5 ? FRIDAY_LASTS : lasts) * 60_000 });
    }
  }
  return out;
}
