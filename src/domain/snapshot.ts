/**
 * Everything a screen or widget needs to draw "right now": the active shield,
 * its lit icons and the prayer times. Pure, so the widget task (which runs
 * headless, without the app UI) and the app compute exactly the same thing.
 */
import { AZKAR } from '../data/azkar';
import { formatClock, formatCountdown, formatGregorian, formatHijriShort } from './arabic';
import { PRAYER_IDS, PRAYER_NAMES, computeDayTimes, nextPrayer } from './prayerTimes';
import { summarize, type SessionSummary } from './progress';
import { activeSession, type ActiveSession } from './sessions';
import type { IconKey, PrayerId, ProgressState, Settings, SessionKind, WidgetTheme } from './types';

export interface PrayerRow {
  readonly id: PrayerId;
  readonly name: string;
  readonly time: string;
  readonly isNext: boolean;
}

export interface Snapshot {
  readonly session: ActiveSession;
  readonly summary: SessionSummary;
  readonly cells: readonly { icon: IconKey; lit: boolean; essential: boolean }[];
  readonly next: { id: PrayerId; name: string; time: string; countdown: string; atMs: number };
  /** Header for the widgets: weekday + Gregorian date, Hijri day + month, place. */
  readonly dates: { gregorian: string; hijri: string };
  readonly place: string;
  readonly theme: WidgetTheme;
  readonly prayers: readonly PrayerRow[];
  readonly title: string;
  readonly cheer: string;
}

export function sessionTitle(kind: SessionKind): string {
  return kind === 'm' ? 'درع الصباح' : 'درع المساء';
}

/** Encouraging line that grows with progress. */
export function cheerFor(summary: SessionSummary): string {
  const left = summary.total - summary.doneCount;
  if (summary.complete) return 'اكتمل درعك، حفظك الله';
  if (summary.doneCount === 0) return 'ابدأ درعك بأول ذكر';
  if (summary.percent >= 75) return left === 1 ? 'بقي ذكر واحد فقط' : 'اقتربت، واصل';
  if (summary.percent >= 40) return 'أحسنت، واصل';
  return 'بداية مباركة';
}

export function buildSnapshot(now: Date, settings: Settings, progress: ProgressState): Snapshot {
  const today = computeDayTimes(now, settings.location, settings.offsets, settings.method);
  const session = activeSession(now, today);
  const summary = summarize(progress, session.key, AZKAR);
  const upcoming = nextPrayer(now, settings.location, settings.offsets, settings.method);
  return {
    session,
    summary,
    cells: AZKAR.map((z, i) => ({ icon: z.icon, lit: summary.lit[i], essential: z.essential })),
    next: {
      id: upcoming.id,
      name: PRAYER_NAMES[upcoming.id],
      time: formatClock(upcoming.at),
      countdown: formatCountdown(now.getTime(), upcoming.at.getTime()),
      atMs: upcoming.at.getTime(),
    },
    dates: { gregorian: formatGregorian(now), hijri: formatHijriShort(now) },
    place: settings.location.label,
    theme: settings.widgetTheme,
    prayers: PRAYER_IDS.map((id) => ({
      id,
      name: PRAYER_NAMES[id],
      time: formatClock(today[id]),
      isNext: id === upcoming.id && upcoming.at.getDate() === now.getDate(),
    })),
    title: sessionTitle(session.kind),
    cheer: cheerFor(summary),
  };
}
