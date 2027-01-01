/**
 * «مختارات صوتية» (Mohamed, 25 Dec): sounds the app offers for its alarms, the one before a
 * prayer and the azkar reminders. Each is a file in assets/sounds, listed in app.json so that Android
 * has it in res/raw; the app plays it itself (AlarmSoundService), whole, so an ayah is not cut by a
 * timer.
 *
 * alert_jamanahum: Al Imran 25 and 26, recited; the file Mohamed supplied on 25 Dec, re-encoded to
 * 96 kbps mono. Published with no reciter's name, as Mohamed decided the same day.
 */
import type { AlertSoundId, Lang } from '../domain/types';

export interface AlertSound {
  readonly id: AlertSoundId;
  /** Its name in res/raw. */
  readonly raw: string;
  readonly title: Readonly<Record<Lang, string>>;
  readonly from: Readonly<Record<Lang, string>>;
  /** How long it plays, in seconds. */
  readonly secs: number;
  /** How loud each sixty-fourth of it is, 0 to f (measured from the file). */
  readonly wave: string;
}

export const ALERT_SOUNDS: readonly AlertSound[] = [
  {
    id: 'jamanahum',
    raw: 'alert_jamanahum',
    title: { ar: 'فكيف إذا جمعناهم', en: 'Recitation from Al Imran', fr: 'Récitation d’Al Imran', de: 'Rezitation aus Al Imran', pt: 'Recitação de Al Imran', ur: 'سورۃ آل عمران کی تلاوت' },
    from: { ar: 'تلاوة من سورة آل عمران، الآيتان ٢٥ و٢٦', en: 'Surah Al Imran, verses 25 and 26', fr: 'Sourate Al Imran, versets 25 et 26', de: 'Sure Al Imran, Verse 25 und 26', pt: 'Surata Al Imran, versículos 25 e 26', ur: 'سورۃ آل عمران، آیات 25 اور 26' },
    secs: 68,
    wave: '4986b87673688767a842ef869a676654aa85496666765ba77586764597465431',
  },
];

export const alertSound = (id: AlertSoundId | null | undefined): AlertSound | null => ALERT_SOUNDS.find((a) => a.id === id) ?? null;
