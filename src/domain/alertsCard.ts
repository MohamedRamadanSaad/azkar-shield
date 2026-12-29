/**
 * «التنبيهات» on the home screen (Mohamed, 29 Dec): first what still waits today, as the app's bell says it
 * (the azkar not read, «طالب العلم» not done), then the coming alerts he switched on, each with its time,
 * for the next 24 hours, as they are planned (domain/notificationPlan). The regular sunnah is left out: its
 * line is in the prayer widgets.
 */
import { fmt } from '../i18n/format';
import { PRAYER_WIDGET_TEXT } from '../i18n/prayerWidget';
import { strings } from '../i18n/strings';
import { planNotifications, type PlannedNotification } from './notificationPlan';
import { dateKey } from './sessions';
import { allPrograms, waitsToday } from './talib';
import type { SessionKind, Settings } from './types';

export interface AlertRow {
  readonly id: string;
  readonly label: string;
  /** When it comes («٥:٤٧ م»); empty for one that waits now. */
  readonly time: string;
  readonly atMs?: number;
  /** What a tap opens (the app itself without one). */
  readonly uri?: string;
}

/** More than the tallest widget shows. */
const MAX_ROWS = 10;
const DAY_MS = 24 * 3_600_000;

export const talibUri = (programme?: string) => (programme ? `muslimshield://talib/${programme}` : 'muslimshield://talib');

function uriOf(p: PlannedNotification): string | undefined {
  if (p.kind === 'azkar-m' || p.kind === 'azkar-e') return `muslimshield://azkar/${p.kind === 'azkar-m' ? 'm' : 'e'}`;
  if (p.kind === 'wird') return 'muslimshield://wird';
  return p.kind === 'talib' || p.kind === 'talib-quiz' ? talibUri(p.programme) : undefined;
}

export function alertRows(now: Date, settings: Settings, session: SessionKind, azkarRead: boolean): AlertRow[] {
  const lang = settings.language ?? 'ar';
  const t = strings(lang);
  const T = PRAYER_WIDGET_TEXT[lang];
  const f = fmt(lang);
  const today = dateKey(now);
  const rows: AlertRow[] = [];
  if (!azkarRead && settings.widgetShow?.azkar !== false) rows.push({ id: 'azkar', label: t.azkar.pending(session), time: '', uri: `muslimshield://azkar/${session}` });
  const waits = allPrograms(settings.talib, settings.talibPrograms ?? []).filter((p) => waitsToday(p, today));
  if (waits.length) rows.push({ id: 'talib', label: t.talib.popupTitle, time: '', uri: talibUri(waits.length === 1 ? waits[0].id : undefined) });
  const label = (p: PlannedNotification) =>
    p.kind === 'adhan' || p.kind === 'notify'
      ? T.adhan(t.prayers[p.prayer!])
      : p.kind === 'pre'
        ? t.settings.preAlarm.title(t.prayers[p.prayer!])
        : p.kind === 'sunrise-notify' || p.kind === 'sunrise-vibrate'
          ? T.sunrise
          : p.kind === 'class'
            ? p.body
            : p.title;
  for (const p of planNotifications(now, settings, 2, Infinity)) {
    if (rows.length >= MAX_ROWS || p.at.getTime() > now.getTime() + DAY_MS) break;
    if (p.kind === 'rawatib') continue;
    rows.push({ id: p.id, label: label(p), time: f.clock(p.at), atMs: p.at.getTime(), uri: uriOf(p) });
  }
  return rows;
}
