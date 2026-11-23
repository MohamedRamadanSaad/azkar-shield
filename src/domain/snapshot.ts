/**
 * Everything a screen or widget needs to draw "right now": the active shield,
 * its lit icons and the prayer times, in the user's language. Pure, so the
 * widget task (which runs headless, without the app UI) and the app compute
 * exactly the same thing.
 */
import { AZKAR } from '../data/azkar';
import { locationLabel } from '../data/places';
import { fmt } from '../i18n/format';
import { strings, type Strings } from '../i18n/strings';
import { PRAYER_IDS, computeDayTimes, nextPrayer } from './prayerTimes';
import { summarize, type SessionSummary } from './progress';
import { activeSession, type ActiveSession } from './sessions';
import type { IconKey, Lang, PrayerId, ProgressState, Settings, SessionKind, WidgetTheme } from './types';

export interface PrayerRow {
  readonly id: PrayerId;
  readonly name: string;
  readonly time: string;
  readonly isNext: boolean;
}

export interface Snapshot {
  readonly lang: Lang;
  readonly session: ActiveSession;
  readonly summary: SessionSummary;
  readonly cells: readonly { icon: IconKey; lit: boolean; essential: boolean }[];
  readonly next: { id: PrayerId; name: string; time: string; countdown: string; atMs: number };
  /** Header: weekday + Gregorian date, Hijri day + month. */
  readonly dates: { gregorian: string; hijri: string };
  readonly place: string;
  readonly theme: WidgetTheme;
  readonly prayers: readonly PrayerRow[];
  readonly title: string;
  readonly cheer: string;
  /** "٣٢/٣٢" style count for compact places. */
  readonly count: string;
  readonly percentLabel: string;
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
  const summary = summarize(progress, session.key, AZKAR);
  const upcoming = nextPrayer(now, settings.location, settings.offsets, settings.method);
  // The list always marks the next prayer. Once Isha has passed the next one
  // is tomorrow's Fajr, so the list moves on to tomorrow's times.
  const listTimes = upcoming.at.getDate() === now.getDate() ? today : computeDayTimes(upcoming.at, settings.location, settings.offsets, settings.method);
  return {
    lang,
    session,
    summary,
    cells: AZKAR.map((z, i) => ({ icon: z.icon, lit: summary.lit[i], essential: z.essential })),
    next: {
      id: upcoming.id,
      name: t.prayers[upcoming.id],
      time: f.clock(upcoming.at),
      countdown: f.countdown(now.getTime(), upcoming.at.getTime()),
      atMs: upcoming.at.getTime(),
    },
    dates: { gregorian: f.gregorian(now), hijri: f.hijriShort(now) },
    place: locationLabel(settings.location, lang),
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
  };
}
