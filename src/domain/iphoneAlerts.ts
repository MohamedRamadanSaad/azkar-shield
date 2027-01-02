/**
 * What an iPhone keeps of the plan. It holds 64 notifications at most, and nothing of the app's runs at the time of an
 * alert: so the prayers come first and reach furthest, everything else is the soonest that fits, and the last one
 * asks for the app to be opened, which writes the coming days again. Pure.
 */
import type { PlannedNotification } from './notificationPlan';

/** Under Apple's 64: the tests, an article's word and a class of an academy have the rest. */
export const IPHONE_MAX = 60;
/** Of those, the prayers' own: eight days of the five. */
export const IPHONE_PRAYERS = 40;
export const RENEW_ID = 'renew';

const isPrayer = (p: PlannedNotification) => p.kind === 'adhan' || p.kind === 'notify';

/** `ahead`: the whole plan, in order. Returned in order, without the renewal (see renewAt). */
export function iphonePlan(ahead: readonly PlannedNotification[]): PlannedNotification[] {
  const room = IPHONE_MAX - 1;
  const prayers = ahead.filter(isPrayer);
  const others = ahead.filter((p) => !isPrayer(p));
  const first = prayers.slice(0, Math.max(IPHONE_PRAYERS, room - others.length));
  // Nothing later than the last adhan: a reminder after it would seem to say that all is well.
  const last = prayers.length > first.length ? first[first.length - 1].at.getTime() : Infinity;
  const rest = others.filter((p) => p.at.getTime() <= last).slice(0, room - Math.min(first.length, room));
  return [...first.slice(0, room), ...rest].sort((a, b) => a.at.getTime() - b.at.getTime());
}

/** When the app is asked for: an hour after the last prayer kept, when prayers remain beyond it. */
export function renewAt(kept: readonly PlannedNotification[], ahead: readonly PlannedNotification[]): Date | null {
  const mine = kept.filter(isPrayer);
  const last = mine[mine.length - 1];
  if (!last || ahead.filter(isPrayer).length <= mine.length) return null;
  return new Date(last.at.getTime() + 3_600_000);
}
