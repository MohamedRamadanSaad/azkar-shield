/**
 * The third stage (Mohamed, 25 Dec 2026: «التميّز»): tests of a juz and their certificates, the board of who finished
 * one this month, the month's report, how the teachers answer, branches, the log and the academies' cup. What the phone
 * and the server (academies/src/Shine.php) say to each other about it, and the rules the screens need. Pure.
 */
import { AYAH_WEIGHTS } from '../data/quranMeta';
import type { Ayah, Grade } from './academy';
import type { CameState } from './academyFollow';
import { ayahIndex, TOTAL_PAGES } from './wird';

export interface Exam {
  readonly id: string;
  readonly juz: number;
  readonly day: string;
  readonly time: string;
  readonly committee: string;
  readonly state: 'set' | 'passed' | 'again';
  readonly grade: Grade | '';
  readonly note: string;
  /** The certificate's, once he passed. */
  readonly number: string;
  readonly doneAt: number;
}
export interface StaffExam extends Exam {
  readonly student: string;
}
/** His first two names and the juz: never a mark. */
export interface HonorRow {
  readonly name: string;
  readonly juz: readonly number[];
}

export interface ReportRow {
  readonly id: string;
  readonly name: string;
  readonly gender: 'm' | 'f';
  readonly circleId: string;
  readonly phone: string;
  readonly came: Readonly<Record<CameState, number>>;
  readonly done: readonly { readonly kind: 'new' | 'review'; readonly from: Ayah; readonly to: Ayah }[];
  readonly openDays: number;
  readonly azkarDays: number;
  readonly juz: readonly number[];
}
export interface Report {
  readonly month: string;
  readonly students: readonly ReportRow[];
}
const PAGE = AYAH_WEIGHTS.reduce((a, b) => a + b, 0) / TOTAL_PAGES;
/** Pages by the letters in them, to the half: a third of a page read three times is one page, not three. */
export function pagesDone(row: Pick<ReportRow, 'done'>, kind: 'new' | 'review'): number {
  let sum = 0;
  // What is out of a book is no page of the mushaf.
  for (const x of row.done) if (x.kind === kind && x.from[0]) for (let g = ayahIndex(...x.from); g <= ayahIndex(...x.to); g++) sum += AYAH_WEIGHTS[g];
  return Math.round((2 * sum) / PAGE) / 2;
}
/** Out of a hundred, of the times written; an excuse is not held against him. Null when nothing was written. */
export function cameShare(came: Readonly<Record<CameState, number>>): number | null {
  const all = came.here + came.late + came.away;
  return all ? Math.round((100 * (came.here + came.late)) / all) : null;
}
export function reportTotals(rows: readonly ReportRow[]) {
  const sum = (of: (r: ReportRow) => number) => rows.reduce((n, r) => n + of(r), 0);
  const came = { here: sum((r) => r.came.here), late: sum((r) => r.came.late), away: sum((r) => r.came.away), excused: sum((r) => r.came.excused) };
  return { students: rows.length, came: cameShare(came), fresh: sum((r) => pagesDone(r, 'new')), review: sum((r) => pagesDone(r, 'review')), juz: sum((r) => r.juz.length) };
}
/** This month and the five before it, the newest first. */
export const monthsBack = (today: string, n = 6): string[] =>
  Array.from({ length: n }, (_, i) => {
    const m = Number(today.slice(0, 4)) * 12 + Number(today.slice(5, 7)) - 1 - i;
    return `${Math.floor(m / 12)}-${String((m % 12) + 1).padStart(2, '0')}`;
  });

export interface TeacherWatch {
  readonly id: string;
  readonly name: string;
  readonly phone: string;
  readonly active: boolean;
  readonly students: number;
  readonly waiting: number;
  /** When the oldest waiting came; 0 when none waits. */
  readonly oldest: number;
  readonly answered: number;
  /** How long he takes to answer, on average. */
  readonly hours: number;
  readonly cameDays: number;
  readonly seenAt: number;
}
/** Something waits more than two days, or he has students and has not opened the app for a week. */
export const isBehind = (t: TeacherWatch, nowSecs: number) => t.active && ((t.oldest > 0 && nowSecs - t.oldest > 2 * 86400) || (t.students > 0 && nowSecs - t.seenAt > 7 * 86400));

export interface Branch {
  readonly id: string;
  readonly name: string;
  readonly city: string;
}

export interface LogLine {
  readonly id: string;
  readonly who: string;
  readonly act: string;
  readonly what: string;
  readonly how: string;
  readonly at: number;
}
/** The server's route and how it ended, as one of the words the log is told in. */
const ACTS = {
  'POST requests/*': 'accept', 'POST students': 'addStudent', 'POST students/*': 'moveStudent', 'POST staff': 'addStaff', 'POST staff/*': 'editStaff', 'POST circles': 'addCircle', 'POST circles/*': 'editCircle',
  'PUT academy': 'look', 'POST contests': 'contest', 'POST contests/*/results': 'results', 'POST holidays': 'holiday', 'DELETE holidays/*': 'dropHoliday', 'POST news': 'news', 'DELETE news/*': 'dropNews',
  'POST exams': 'setExam', 'POST exams/*': 'pass', 'DELETE exams/*': 'dropExam', 'POST branches': 'addBranch', 'POST branches/*': 'editBranch', 'PUT attendance': 'came', 'POST plans': 'plan', 'DELETE plans/*': 'dropPlan',
} as const;
const GONE = { 'POST students/*': 'dropStudent', 'POST staff/*': 'dropStaff', 'POST circles/*': 'dropCircle', 'POST branches/*': 'dropBranch' } as const;
export type LogWord = (typeof ACTS)[keyof typeof ACTS] | (typeof GONE)[keyof typeof GONE] | 'remove' | 'keep' | 'decline' | 'stop' | 'resume' | 'again' | 'other';
export function logWord(l: Pick<LogLine, 'act' | 'how'>): LogWord {
  if (l.how === 'gone') return GONE[l.act as keyof typeof GONE] ?? 'other';
  if (l.act === 'POST removals/*') return l.how === 'keep' ? 'keep' : 'remove';
  if (l.how === 'decline' || l.how === 'stop' || l.how === 'resume') return l.how;
  if (l.act === 'POST exams/*' && l.how === 'repeat') return 'again';
  return ACTS[l.act as keyof typeof ACTS] ?? 'other';
}

/** A contest between the academies, by how many of their students take part. */
export interface Cup {
  readonly id: string;
  readonly name: string;
  readonly prize: string;
  readonly from: string;
  readonly to: string;
  readonly done: boolean;
  readonly entrants: number;
  readonly entered: boolean;
  readonly board: readonly { readonly name: string; readonly share: number }[];
  /** 0 when it does not stand on the board yet. */
  readonly place: number;
  readonly share: number;
}
