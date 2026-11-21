/**
 * Adhan voices. Audio files live in assets/sounds and are bundled by the
 * expo-notifications plugin (Android plays the full adhan, iOS a 30 s clip).
 * Source recordings: github.com/Kiwifu/adhan-mp3 — check usage rights before publishing.
 */
import type { MuezzinId, PrayerId } from '../domain/types';

export interface Muezzin {
  readonly id: MuezzinId;
  readonly name: string;
  readonly place: string;
  readonly country: 'eg' | 'sa' | 'other' | 'none';
  /** Has a dedicated Fajr recording with "الصلاة خير من النوم". */
  readonly hasFajr: boolean;
  /** Where the Fajr recording comes from, shown in settings. */
  readonly fajrLabel?: string;
}

export const MUEZZINS: readonly Muezzin[] = [
  { id: 'mulla', name: 'علي أحمد ملا', place: 'المسجد الحرام، مكة المكرمة', country: 'sa', hasFajr: true, fajrLabel: 'أذان فجر من الحرم المكي' },
  { id: 'surayhi', name: 'عبدالمجيد السريحي', place: 'المسجد النبوي، المدينة المنورة', country: 'sa', hasFajr: true, fajrLabel: 'أذان فجر من المسجد النبوي' },
  { id: 'abdulbasit', name: 'عبد الباسط عبد الصمد', place: 'مصر', country: 'eg', hasFajr: true, fajrLabel: 'أذان فجر بصوته' },
  { id: 'tobar', name: 'نصر الدين طوبار', place: 'مصر', country: 'eg', hasFajr: true, fajrLabel: 'أذان فجر بصوته' },
  // Recording supplied by the user (Fajr). The regular adhan is the same
  // recording with the two "الصلاة خير من النوم" phrases cut out.
  { id: 'added', name: 'الأذان المضاف', place: 'من الملف اللي رفعته', country: 'other', hasFajr: true, fajrLabel: 'أذان فجر كامل، ونسخة بدون «الصلاة خير من النوم» لباقي الصلوات' },
  { id: 'chime', name: 'نغمة قصيرة', place: 'بدون أذان', country: 'none', hasFajr: false },
];

export const DEFAULT_MUEZZIN: MuezzinId = 'mulla';

export function muezzinById(id: MuezzinId): Muezzin {
  return MUEZZINS.find((m) => m.id === id) ?? MUEZZINS[0];
}

/** Base name of the sound for this prayer, e.g. "adhan_tobar_fajr". */
export function soundBase(id: MuezzinId, prayer: PrayerId | undefined, fajrVariant: boolean): string {
  if (id === 'chime') return 'chime';
  const m = muezzinById(id);
  const fajr = prayer === 'fajr' && fajrVariant && m.hasFajr;
  return `adhan_${m.id}${fajr ? '_fajr' : ''}`;
}

/** Every Android notification channel's sound file (one channel per sound). */
export const ANDROID_SOUND_FILES: readonly string[] = MUEZZINS.flatMap((m) => {
  if (m.id === 'chime') return ['chime.wav'];
  return m.hasFajr ? [`adhan_${m.id}.mp3`, `adhan_${m.id}_fajr.mp3`] : [`adhan_${m.id}.mp3`];
});

export function androidSoundFile(base: string): string {
  return base === 'chime' ? 'chime.wav' : `${base}.mp3`;
}

export function iosSoundFile(base: string): string {
  return base === 'chime' ? 'chime.wav' : `${base}_ios.wav`;
}
