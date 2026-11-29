/**
 * Everything a screen or widget needs to draw "right now": the active shield,
 * its lit icons and the prayer times, in the user's language. Pure, so the
 * widget task (which runs headless, without the app UI) and the app compute
 * exactly the same thing.
 */
import { userAzkar } from './azkarCounts';
import { orderedIndices } from './essentials';
import { locationArea, locationLabel } from '../data/places';
import { ERA, fmt } from '../i18n/format';
import { toHijri } from './hijri';
import { strings, type Strings } from '../i18n/strings';
import { azkarAlert, type AzkarAlertLevel } from './azkarTime';
import { skyState, type SkyState } from './sky';
import { PRAYER_IDS, addDays, computeDayTimes, nextPrayer } from './prayerTimes';
import { summarize, type SessionSummary } from './progress';
import { activeSession, type ActiveSession } from './sessions';
import type { IconKey, Lang, PrayerId, ProgressState, Settings, SessionKind, WidgetTheme } from './types';

export interface PrayerRow {
  readonly id: PrayerId;
  readonly name: string;
  readonly time: string;
  readonly isNext: boolean;
}

export const SKY_REFRESH_MS = 30 * 60000;

export interface Snapshot {
  readonly lang: Lang;
  readonly session: ActiveSession;
  readonly summary: SessionSummary;
  readonly cells: readonly { icon: IconKey; lit: boolean; essential: boolean }[];
  readonly next: { id: PrayerId; name: string; time: string; countdown: string; atMs: number };
  /** Header: weekday + Gregorian date, Hijri day + month. */
  /** The Gregorian date with its weekday; the Hijri day and month, and its year apart (drawn in the accent colour). */
  readonly dates: { gregorian: string; hijri: string; hijriYear: string };
  readonly place: string;
  /** The region the place lies in (empty when unknown), shown after it in the medium widget. */
  readonly area: string;
  readonly theme: WidgetTheme;
  readonly prayers: readonly PrayerRow[];
  readonly title: string;
  readonly cheer: string;
  /** "٣٢/٣٢" style count for compact places. */
  readonly count: string;
  readonly percentLabel: string;
  /** Sunrise of the listed day; not a prayer, never "next". */
  readonly sunrise: { name: string; time: string; atMs: number; showInWidget: boolean };
  /** Whether to flag the active session's azkar (see domain/azkarTime). */
  /**
   * The azkar alert; `endsAt` names the time that closes the window (sunrise
   * for the morning azkar, Maghrib for the evening), so it can flash with the
   * countdown while time runs out.
   */
  readonly azkarAlert: { level: AzkarAlertLevel; endsAtMs: number | null; endsLabel: string; endsAt: 'sunrise' | 'maghrib' | null };
  /** Next moment the widget picture changes on its own (next prayer, the azkar alert, or the sky moving on). */
  readonly refreshAtMs: number;
  /** Sun or moon on their arc, for the sky picture. */
  readonly sky: SkyState;
}

export function sessionTitle(kind: SessionKind, lang: Lang = 'ar'): string {
  return strings(lang).shieldTitle[kind];
}

/** Encouraging line that grows with progress. */
export function cheerFor(summary: SessionSummary, lang: Lang = 'ar'): string {
  const c: Strings['cheer'] = strings(lang).cheer;
  const left = summary.total - summary.doneCount;
  if (summary.complete) return c.done;
  if (summary.doneCount === 0) return c.start;
  if (summary.percent >= 75) return left === 1 ? c.last : c.near;
  if (summary.percent >= 40) return c.going;
  return c.begun;
}

export function buildSnapshot(now: Date, settings: Settings, progress: ProgressState): Snapshot {
  const lang = settings.language ?? 'ar';
  const f = fmt(lang);
  const t = strings(lang);
  const today = computeDayTimes(now, settings.location, settings.offsets, settings.method);
  const session = activeSession(now, today);
  const azkar = userAzkar(settings);
  const summary = summarize(progress, session.key, azkar);
  const upcoming = nextPrayer(now, settings.location, settings.offsets, settings.method);
  // The list always marks the next prayer. Once Isha has passed the next one
  // is tomorrow's Fajr, so the list moves on to tomorrow's times.
  const listTimes = upcoming.at.getDate() === now.getDate() ? today : computeDayTimes(upcoming.at, settings.location, settings.offsets, settings.method);
  // After midnight the evening shield still belongs to yesterday's evening.
  const sessionTimes =
    session.kind === 'e' && now.getTime() < today.fajr.getTime()
      ? computeDayTimes(addDays(now, -1), settings.location, settings.offsets, settings.method)
      : today;
  const alert = azkarAlert(now, session.kind, sessionTimes, settings, summary.complete);
  // The sky moves slowly; a redraw every half hour keeps the sun and moon in place (a cheap, non-waking update).
  const refreshAtMs = Math.min(upcoming.at.getTime(), alert.changesAt?.getTime() ?? Infinity, now.getTime() + SKY_REFRESH_MS);
  return {
    lang,
    session,
    summary,
    // The widget's medallions follow the user's reading order.
    cells: orderedIndices(settings.order).map((i) => ({ icon: azkar[i].icon, lit: summary.lit[i], essential: azkar[i].essential })),
    next: {
      id: upcoming.id,
      name: t.prayers[upcoming.id],
      time: f.clock(upcoming.at),
      countdown: f.countdown(now.getTime(), upcoming.at.getTime()),
      atMs: upcoming.at.getTime(),
    },
    dates: {
      gregorian: f.gregorian(now),
      hijri: f.hijriShort(now),
      hijriYear: `${f.num(toHijri(now).year)} ${ERA[lang].hijri}`,
    },
    place: locationLabel(settings.location, lang),
    area: locationArea(settings.location, lang),
    theme: settings.widgetTheme,
    prayers: PRAYER_IDS.map((id) => ({
      id,
      name: t.prayers[id],
      time: f.clock(listTimes[id]),
      isNext: id === upcoming.id,
    })),
    title: sessionTitle(session.kind, lang),
    cheer: cheerFor(summary, lang),
    count: `${f.num(summary.doneCount)}/${f.num(summary.total)}`,
    percentLabel: f.percent(summary.percent),
    sunrise: { name: t.prayers.sunrise, time: f.clock(listTimes.sunrise), atMs: listTimes.sunrise.getTime(), showInWidget: settings.sunrise.showInWidget },
    azkarAlert: {
      level: alert.level,
      endsAtMs: alert.endsAt?.getTime() ?? null,
      endsLabel: alert.endsAt ? t.azkar.untilEnd(session.kind) : '',
      endsAt: alert.endsAt ? (session.kind === 'm' ? 'sunrise' : 'maghrib') : null,
    },
    refreshAtMs,
    sky: skyState(now, settings.location, today),
  };
}
