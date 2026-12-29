/**
 * Following the students from day to day (the second stage, Mohamed 25 Dec 2026): who came, a memorising plan over many
 * days, the holidays, the announcements and the guardian. What the phone and the server (academies/src/Follow.php) say
 * to each other about it, and the rules the screens need. Pure.
 */
import type { BookPart } from './bookPart';
import { AYAH_WEIGHTS, SURAS } from '../data/quranMeta';
import type { AcademyLook, Ayah, TeacherWird } from './academy';
import type { CircleInfo } from './academyManage';
import type { Exam } from './academyShine';
import { addDaysToKey, ayahIndex, refOf, TOTAL_AYAHS, TOTAL_PAGES } from './wird';

// ---- who came ------------------------------------------------------------------------------------

export const CAME = ['here', 'late', 'away', 'excused'] as const;
export type CameState = (typeof CAME)[number];
export interface Sitting {
  readonly id: string;
  readonly name: string;
  readonly gender: 'm' | 'f';
  /** '' until it is written for that day. */
  readonly state: CameState | '';
  readonly awayRun: number;
  /** Where his absence is told: his guardian's number, or his own. */
  readonly phone: string;
}
export type Marks = Readonly<Record<string, CameState>>;
/** One press moves on: here, late, away, excused, and here again. */
export const nextState = (s: CameState): CameState => CAME[(CAME.indexOf(s) + 1) % CAME.length];
/** Before anything is written everybody is here: the teacher presses only who is not. */
export const firstMarks = (list: readonly Sitting[]): Marks => Object.fromEntries(list.map((x) => [x.id, x.state || 'here']));
export type CameCount = Readonly<Record<CameState, number>> & { readonly days: readonly { readonly day: string; readonly state: CameState }[] };

// ---- the timetable -------------------------------------------------------------------------------

export interface Holiday {
  readonly id: string;
  readonly name: string;
  readonly from: string;
  readonly to: string;
}
const weekday = (day: string) => new Date(Number(day.slice(0, 4)), Number(day.slice(5, 7)) - 1, Number(day.slice(8, 10)), 12).getDay();
export const holidayOn = <T extends Pick<Holiday, 'from' | 'to'>>(list: readonly T[], day: string): T | null => list.find((h) => h.from <= day && day <= h.to) ?? null;
/** The coming days of a circle, holidays left out. */
export function classDays(days: readonly number[], off: readonly Pick<Holiday, 'from' | 'to'>[], from: string, ahead = 14): string[] {
  return Array.from({ length: ahead }, (_, i) => addDaysToKey(from, i)).filter((d) => days.includes(weekday(d)) && !holidayOn(off, d));
}
/** What the phone keeps of a student's circle, to remind him half an hour before it with no network. */
export interface ClassTime {
  /** The circle's. */
  readonly id: string;
  readonly name: string;
  readonly days: readonly number[];
  readonly time: string;
  readonly off: readonly Pick<Holiday, 'from' | 'to'>[];
}
export const CLASS_BEFORE_MIN = 30;
/** In the settings: `on` is the student's own switch. */
export interface ClassReminder {
  readonly on: boolean;
  readonly list: readonly ClassTime[];
}
export const NO_CLASSES: ClassReminder = { on: true, list: [] };
export const cleanClassReminder = (raw: unknown): ClassReminder => {
  const o = (raw && typeof raw === 'object' ? raw : {}) as { on?: unknown; list?: unknown };
  return { on: o.on !== false, list: cleanClasses(o.list) };
};
export function cleanClasses(raw: unknown): readonly ClassTime[] {
  if (!Array.isArray(raw)) return [];
  const isDay = (d: unknown): d is string => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d);
  return raw.slice(0, 12).flatMap((x: Partial<ClassTime> | null) =>
    x && typeof x.name === 'string' && typeof x.time === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(x.time) && Array.isArray(x.days)
      ? [{ id: String(x.id ?? '').slice(0, 40), name: x.name.slice(0, 80), time: x.time, days: x.days.filter((d) => Number.isInteger(d) && d >= 0 && d <= 6), off: Array.isArray(x.off) ? x.off.filter((h) => isDay(h?.from) && isDay(h?.to)).map((h) => ({ from: h.from, to: h.to })) : [] }]
      : [],
  );
}
/**
 * One time for each circle of this phone's students: two brothers in one circle are reminded once. The holidays are
 * this academy's; a circle of another keeps the ones known from when its page was open.
 */
export function classesOf(students: readonly { readonly academyId: string; readonly circle?: CircleInfo | null }[], academy: string, off: readonly Holiday[], before: readonly ClassTime[]): readonly ClassTime[] {
  const seen = new Map<string, ClassTime>();
  for (const { academyId, circle: c } of students)
    if (c?.time && c.days.length)
      seen.set(c.id, { id: c.id, name: c.name, days: c.days, time: c.time, off: academyId === academy ? off.map((h) => ({ from: h.from, to: h.to })) : (before.find((x) => x.id === c.id)?.off ?? []) });
  return [...seen.values()];
}

// ---- announcements -------------------------------------------------------------------------------

export interface News {
  readonly id: string;
  /** '' for the whole academy. */
  readonly circle: string;
  readonly title: string;
  readonly body: string;
  readonly at: number;
  readonly seen?: boolean;
}
export interface SentNews extends News {
  readonly reached: number;
  readonly read: number;
  /** He may take it back. */
  readonly mine: boolean;
}

// ---- the guardian --------------------------------------------------------------------------------

export interface Child {
  readonly id: string;
  readonly name: string;
  readonly gender: 'm' | 'f';
  readonly academyId: string;
  readonly academy: string;
  readonly look?: AcademyLook;
  readonly teacher: string;
}
export interface ChildPage {
  readonly came: CameCount;
  readonly wirds: readonly TeacherWird[];
  readonly azkarDays: number;
  readonly openDays: number;
  readonly words: readonly { readonly from: Ayah; readonly to: Ayah; readonly book?: BookPart; readonly grade: string; readonly reply: string; readonly at: number }[];
  readonly circle: Pick<CircleInfo, 'id' | 'name' | 'days' | 'time' | 'way' | 'teacher'> | null;
  readonly holidays: readonly Holiday[];
  readonly news: readonly News[];
  readonly exams?: readonly Exam[];
}

// ---- who is drifting away ------------------------------------------------------------------------

export interface Drift {
  /** The last day he opened the app; '' when none is known. */
  readonly lastOpen?: string;
  readonly awayRun?: number;
  /** The oldest wird he left; '' when none waits. */
  readonly waitingSince?: string;
}
export type LostWhy = 'away' | 'wird' | 'open';
/** Away twice in a row, a wird left a week, or a week without opening the app. Whoever was accepted this week is not looked at. */
export function lostWhy(x: Drift & { readonly decidedAt: number }, today: string, nowSecs: number): LostWhy[] {
  const week = addDaysToKey(today, -7);
  const why: LostWhy[] = [];
  if ((x.awayRun ?? 0) >= 2) why.push('away');
  if (x.waitingSince && x.waitingSince <= week) why.push('wird');
  if (nowSecs - x.decidedAt > 7 * 86400 && x.lastOpen !== undefined && (x.lastOpen === '' || x.lastOpen <= week)) why.push('open');
  return why;
}

// ---- a memorising plan ---------------------------------------------------------------------------

/** New memorising each time, in pages of the Madinah mushaf. */
export const PLAN_AMOUNTS = [0.25, 0.5, 1, 2] as const;
export type PlanAmount = (typeof PLAN_AMOUNTS)[number];
export interface PlanChoice {
  readonly from: Ayah;
  /** 'down': on towards an-Nas. 'up': each sura from its start, then the one before it, as children begin with the short ones. */
  readonly way: 'down' | 'up';
  readonly amount: PlanAmount;
  /** Days of the week, 0 is Sunday. */
  readonly days: readonly number[];
  readonly weeks: number;
  /** How many of the last portions he revises each time; 0 for none. */
  readonly review: number;
}
export interface PlanItem {
  readonly kind: 'new' | 'review';
  readonly from: Ayah;
  readonly to: Ayah;
  readonly due: string;
}
export const PLAN_WEEKS = [4, 8, 12] as const;
/** The server takes no more in one plan. */
export const PLAN_MOST = 240;

const PAGE = AYAH_WEIGHTS.reduce((a, b) => a + b, 0) / TOTAL_PAGES;
const place = (g: number): Ayah => {
  const r = refOf(g);
  return [r.sura, r.aya];
};
const suraEnd = (s: number) => SURAS[s - 1].start + SURAS[s - 1].ayas - 1;

/** The portions of new memorising, whole ayahs near the amount, none running over the end of a sura. */
function portions(c: PlanChoice, most: number): [number, number][] {
  const out: [number, number][] = [];
  let g = ayahIndex(...c.from);
  while (out.length < most && g < TOTAL_AYAHS) {
    const s = refOf(g).sura;
    const end = suraEnd(s);
    const want = c.amount * PAGE;
    let last = g;
    let sum = AYAH_WEIGHTS[g];
    // One more ayah while it brings the portion nearer to what was asked.
    while (last < end && Math.abs(sum + AYAH_WEIGHTS[last + 1] - want) <= Math.abs(sum - want)) sum += AYAH_WEIGHTS[++last];
    // What would be left of the sura is too little to stand alone.
    let rest = 0;
    for (let i = last + 1; i <= end; i++) rest += AYAH_WEIGHTS[i];
    if (rest > 0 && rest < want / 3) last = end;
    out.push([g, last]);
    if (last < end || c.way === 'down') g = last + 1;
    else if (s === 1) break;
    else g = SURAS[s - 2].start;
  }
  return out;
}

/** The plan laid on the days: a portion each time, and before it what he memorised last. Holidays are passed over. */
export function planItems(c: PlanChoice, today: string, off: readonly Pick<Holiday, 'from' | 'to'>[] = []): PlanItem[] {
  const days = classDays(c.days, off, today, c.weeks * 7);
  const parts = portions(c, days.length);
  const out: PlanItem[] = [];
  parts.forEach(([a, b], i) => {
    const due = days[i];
    if (c.review && i > 0) {
      // Only what stands together in the mushaf: going up, the portions of the last sura, never a gap he has not memorised.
      const back = parts.slice(Math.max(0, i - c.review), i);
      const [, end] = back.at(-1)!;
      let start = back.at(-1)![0];
      for (const [x, y] of [...back].reverse().slice(1)) {
        if (y + 1 !== start) break;
        start = x;
      }
      out.push({ kind: 'review', from: place(start), to: place(end), due });
    }
    out.push({ kind: 'new', from: place(a), to: place(b), due });
  });
  return out.slice(0, PLAN_MOST);
}
