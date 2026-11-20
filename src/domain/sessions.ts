/**
 * Session rules — when the shield resets and which session a zikr counts for.
 *
 * Display (what the shield/widget shows):
 *   - From Fajr until Maghrib  → today's morning shield.
 *   - From Maghrib until the next Fajr → today's evening shield
 *     (after midnight it is still the previous day's evening).
 *   So the shield "resets" at Fajr and at Maghrib.
 *
 * Counting (where a tap is recorded):
 *   - Morning azkar count for the morning of the current calendar day. So azkar
 *     said after midnight but before Fajr are already in the bucket that becomes
 *     active at Fajr: they stay lit after the reset.
 *   - Evening azkar count for the evening of the current calendar day, except
 *     before Fajr (late night), where they still belong to the previous evening.
 *     So evening azkar said after Asr and before Maghrib stay lit at Maghrib.
 */
import { addDays } from './prayerTimes';
import type { DayTimes, SessionKey, SessionKind } from './types';

/** Local calendar day as YYYY-MM-DD. */
export function dateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function sessionKey(kind: SessionKind, day: Date): SessionKey {
  return `${kind}:${dateKey(day)}`;
}

export interface ActiveSession {
  readonly kind: SessionKind;
  readonly key: SessionKey;
  /** When this session's shield resets. */
  readonly endsAt: 'fajr' | 'maghrib';
}

/** The session the shield shows at `now`. `today` must be the times of `now`'s calendar day. */
export function activeSession(now: Date, today: DayTimes): ActiveSession {
  const t = now.getTime();
  if (t < today.fajr.getTime()) {
    return { kind: 'e', key: sessionKey('e', addDays(now, -1)), endsAt: 'fajr' };
  }
  if (t < today.maghrib.getTime()) {
    return { kind: 'm', key: sessionKey('m', now), endsAt: 'maghrib' };
  }
  return { kind: 'e', key: sessionKey('e', now), endsAt: 'fajr' };
}

/** Bucket that a tap on `kind` azkar at `now` is recorded into. */
export function bucketForTap(kind: SessionKind, now: Date, today: DayTimes): SessionKey {
  if (kind === 'm') return sessionKey('m', now);
  const beforeFajr = now.getTime() < today.fajr.getTime();
  return sessionKey('e', beforeFajr ? addDays(now, -1) : now);
}

/** Suggested azkar to open at `now`: evening from Asr until Fajr, morning otherwise. */
export function suggestedKind(now: Date, today: DayTimes): SessionKind {
  const t = now.getTime();
  if (t >= today.fajr.getTime() && t < today.asr.getTime()) return 'm';
  return 'e';
}

/** Keys worth keeping in storage: the last few days of both sessions. */
export function recentKeys(now: Date, days = 3): Set<SessionKey> {
  const keys = new Set<SessionKey>();
  for (let i = -1; i < days; i++) {
    const d = addDays(now, -i);
    keys.add(sessionKey('m', d));
    keys.add(sessionKey('e', d));
  }
  return keys;
}
