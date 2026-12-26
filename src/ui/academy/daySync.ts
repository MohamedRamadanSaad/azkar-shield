/**
 * The azkar of the last days, from the phone's own statistics to the academy: whole and in their
 * time (2), late or in part (1), and the tahlil counted in both places it is said. Sent again only when something grew.
 */
import { useCallback, useEffect, useState } from 'react';
import { azkarMark, finishedAs, type AzkarMark, type DayLog } from '../../domain/academy';
import { addDaysToKey } from '../../domain/wird';
import { computeDayTimes } from '../../domain/prayerTimes';
import { dateKey } from '../../domain/sessions';
import { DEFAULT_MISBAHA } from '../../domain/misbaha';
import type { StatsData } from '../../domain/stats';
import type { Settings } from '../../domain/types';
import { loadMisbaha } from '../../services/storage';
import { useApp } from '../../state/AppState';
import { useAcademy } from './store';
import { dayOf } from './kit';

/** The server takes a week back: a phone that was offline catches up. */
const BACK = 6;
export type AzkarDay = Pick<DayLog, 'day' | 'morning' | 'evening' | 'dhikr' | 'beads'>;
/** Azkar he finished that do not count, and why: only this phone knows, and only its page says so. */
export type Finished = Readonly<Record<'m' | 'e', 'late' | 'quick' | null>>;

export function azkarDays(data: StatsData, days: readonly string[], settings: Pick<Settings, 'location' | 'offsets' | 'method' | 'asr'>, beads: Readonly<Record<string, number>> = {}): AzkarDay[] {
  return days.map((day) => {
    const times = computeDayTimes(dayOf(day), settings.location, settings.offsets, settings.method, settings.asr);
    const mark = (kind: 'm' | 'e') => azkarMark(data.sessions.find((r) => r.day === day && r.kind === kind), times);
    return { day, morning: mark('m'), evening: mark('e'), dhikr: data.extras[day] ?? 0, beads: beads[day] ?? 0 };
  });
}

/** The server's day with what this phone has counted since. */
export const fresher = (day: DayLog, mine: AzkarDay): DayLog => ({
  ...day,
  morning: Math.max(day.morning, mine.morning) as AzkarMark,
  evening: Math.max(day.evening, mine.evening) as AzkarMark,
  dhikr: Math.max(day.dhikr, mine.dhikr),
  beads: Math.max(day.beads ?? 0, mine.beads),
});

const sent = new Map<string, string>();

/** Today as the phone knows it, and the sending of what the academy does not have. */
export function useAzkarDay(student: string | null): { today: AzkarDay; finished: Finished; send: () => Promise<void> } {
  const { stats, statsVersion, settings, now, extraToday } = useApp();
  const { api, session } = useAcademy();
  const day = dateKey(now);
  const [week, setWeek] = useState<readonly AzkarDay[]>([]);
  const [finished, setFinished] = useState<Finished>({ m: null, e: null });
  const send = useCallback(async () => {
    if (!student) return;
    const days = Array.from({ length: BACK + 1 }, (_, i) => addDaysToKey(day, i - BACK));
    const data = await stats.load(days[0], day).catch(() => null);
    if (!data) return;
    const { tahlil } = await loadMisbaha().catch(() => DEFAULT_MISBAHA);
    const list = azkarDays(data, days, settings, tahlil);
    setWeek(list);
    const times = computeDayTimes(dayOf(day), settings.location, settings.offsets, settings.method, settings.asr);
    const how = (kind: 'm' | 'e') => finishedAs(data.sessions.find((r) => r.day === day && r.kind === kind), times);
    setFinished({ m: how('m'), e: how('e') });
    for (const d of list) {
      const key = `${session?.token} ${student} ${d.day}`;
      const what = JSON.stringify(d);
      if (sent.get(key) === what || (!d.morning && !d.evening && !d.dhikr && !d.beads)) continue;
      try {
        await api.send('PUT', 'days', { student, ...d });
        sent.set(key, what);
      } catch {
        // Kept for the next opening.
        return;
      }
    }
  }, [api, day, session?.token, settings, stats, student]);
  useEffect(() => {
    void send();
  }, [send, statsVersion]);
  const kept = week.find((d) => d.day === day) ?? { day, morning: 0 as const, evening: 0 as const, dhikr: 0, beads: 0 };
  return { today: { ...kept, dhikr: Math.max(kept.dhikr, extraToday) }, finished, send };
}
