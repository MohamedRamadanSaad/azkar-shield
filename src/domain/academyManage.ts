/**
 * Running an academy from the app (Mohamed, 25 Dec 2026; board «نظام إدارة الأكاديميات», design أ): what the phone and
 * the server (academies/src/Manage.php) say to each other about it, and the rules the screens need. Pure.
 */
import type { Holiday } from './academyFollow';
import type { Branch } from './academyShine';
import { fold, initialOf, phoneProblem, tidyName, type Academy, type AcademyLook, type StaffPlace, type Student } from './academy';

export type AcademyKind = 'academy' | 'charity' | 'circle';
export const KINDS: readonly AcademyKind[] = ['academy', 'charity', 'circle'];
/** Its pages, by the server's short names. */
export const LINK_KEYS = ['web', 'fb', 'yt', 'ig', 'tg', 'wa', 'x', 'tt'] as const;
export type LinkKey = (typeof LINK_KEYS)[number];
export type Links = Partial<Record<LinkKey, string>>;
/** The average in tenths; both 0 until three have said theirs, so nobody is known by his. */
export interface Rating {
  readonly stars: number;
  readonly raters: number;
}
/** The colours a card may have: white words read well on each (the server's App::COLORS). */
export const CARD_COLORS = ['#0E7A53', '#1E3A66', '#17568D', '#0F6674', '#5B4190', '#8A2F3B', '#8A5A12', '#2F3A45'] as const;
export const MOTIONS: readonly AcademyLook['motion'][] = ['stars', 'waves', 'light', 'still'];

// ---- what a manager has --------------------------------------------------------------------------

/** What he may hand to a supervisor. */
export const PERMS = ['academy', 'teachers', 'circles', 'students', 'contests'] as const;
export type Perm = (typeof PERMS)[number];
export const isManager = (s: Pick<StaffPlace, 'role'>) => s.role === 'admin' || s.role === 'super';
/** A place from a server before supervisors has no list: its manager may do everything. */
export const may = (s: Pick<StaffPlace, 'role' | 'perms'>, p: Perm) => (s.role === 'admin' ? (s.perms?.includes(p) ?? true) : s.role === 'super' && !!s.perms?.includes(p));

export interface StaffMember {
  readonly id: string;
  readonly role: 'admin' | 'super' | 'teacher';
  readonly name: string;
  readonly phone: string;
  readonly students: '' | 'm' | 'f';
  readonly active: boolean;
  readonly perms: readonly Perm[];
  readonly count: number;
  /** Asked to be deleted: he waits in «طلبات الحذف». */
  readonly removing?: boolean;
}
export interface CircleInfo {
  readonly id: string;
  readonly name: string;
  readonly teacherId: string;
  readonly teacher: string;
  /** 0 is Sunday. */
  readonly days: readonly number[];
  /** «05:30», or empty. */
  readonly time: string;
  /** 0: no limit. */
  readonly seats: number;
  readonly way: 'in' | 'on';
  readonly meet: string;
  readonly students: '' | 'm' | 'f';
  readonly code: string;
  readonly count: number;
  /** '' for none. */
  readonly branch?: string;
}
export interface ManagedStudent extends Student {
  readonly phone: string;
  readonly messagedAt: number;
}
/** An account that is stopped and waits for the manager's word. */
export interface Removal {
  readonly id: string;
  readonly kind: 'student' | 'staff' | 'account';
  readonly name: string;
  readonly phone: string;
  /** He asked himself: his right, so it is not refused. Else `by` asked. */
  readonly own: boolean;
  readonly by: string;
  readonly at: number;
  /** For a whole account: its students in this academy. */
  readonly students: readonly string[];
  /** Students still with him, who are moved to another teacher first. */
  readonly teaches: number;
}
/** How many the academy has: what its manager wrote, and never fewer than those in the app. */
export const registeredOf = (a: Pick<Academy, 'registered' | 'members'>) => (a.registered ? Math.max(a.registered, a.members ?? 0) : 0);
/** What the search and the order by size go by: the number its card shows, or those in the app when it has none. */
const sizeOf = (a: Academy) => registeredOf(a) || (a.members ?? 0);
export interface Panel {
  readonly academy: Academy;
  readonly powers: readonly Perm[];
  readonly staff: readonly StaffMember[];
  readonly circles: readonly CircleInfo[];
  readonly counts: { readonly students: number; readonly waiting: number };
  readonly students: readonly ManagedStudent[];
  readonly holidays?: readonly Holiday[];
  /** How many wait to be deleted; for the manager alone. */
  readonly removals?: number;
  /** Absent from a server before the third stage. */
  readonly branches?: readonly Branch[];
}
export interface Invite {
  readonly academy: string;
  readonly circle: Omit<CircleInfo, 'meet' | 'count' | 'teacherId'>;
  readonly full: boolean;
}
export const INVITE_URL = 'https://sabil-elmomneen.org/join/';
export const APP_URL = 'https://play.google.com/store/apps/details?id=com.mramadan.muslimshield';
/** A code as people type it: small letters, spaces, or the whole link pasted. */
export const inviteCode = (typed: string) => (typed.split(/\/join\//i).at(-1) ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
export const waLink = (phone: string, text: string) => `https://wa.me/${phone.replace(/\D/g, '')}?text=${encodeURIComponent(text)}`;
/** The circles this student may be put in: his, and with a place left. */
export const circlesFor = (circles: readonly CircleInfo[], s: Pick<Student, 'gender'>) => circles.filter((c) => (!c.students || c.students === s.gender) && (!c.seats || c.count < c.seats));

// ---- finding an academy --------------------------------------------------------------------------

export interface Find {
  readonly query: string;
  readonly kind: AcademyKind | '';
  readonly country: string;
  /** At least so many students, and so many tenths of a star. */
  readonly members: number;
  readonly stars: number;
  readonly sort: 'name' | 'members' | 'stars';
}
export const FIND_ALL: Find = { query: '', kind: '', country: '', members: 0, stars: 0, sort: 'name' };
export const MEMBER_STEPS = [0, 10, 50, 100] as const;
export const STAR_STEPS = [0, 30, 40, 45] as const;
export const findCount = (f: Find) => Number(!!f.kind) + Number(!!f.country) + Number(f.members > 0) + Number(f.stars > 0);
const starsOf = (a: Academy) => a.rating?.stars ?? 0;
export function findAcademies(list: readonly Academy[], f: Find): Academy[] {
  const q = fold(f.query);
  return list
    .filter((a) => (!q || fold(a.name).includes(q) || fold(a.place).includes(q)) && (!f.kind || (a.kind ?? 'academy') === f.kind) && (!f.country || a.country === f.country) && sizeOf(a) >= f.members && starsOf(a) >= f.stars)
    .sort((a, b) => (f.sort === 'members' ? sizeOf(b) - sizeOf(a) : f.sort === 'stars' ? starsOf(b) - starsOf(a) : 0) || a.name.localeCompare(b.name));
}
/** The letter that stands for one without a mark: «الفرقان» of «أكاديمية الفرقان» gives «ف». */
export const letterOf = (name: string) => initialOf(name.replace(/^(أكاديمية|اكاديمية|جمعية|حلقة|دار|معهد|مركز)\s+/, '').replace(/^ال(?=\S{2})/, ''));

// ---- asking to join («+») ------------------------------------------------------------------------

export interface ApplyForm {
  readonly kind: AcademyKind;
  readonly name: string;
  readonly country: string;
  readonly city: string;
  readonly boss: string;
  readonly way: 'in' | 'on' | 'both';
  readonly links: Links;
  readonly color: string;
}
export const EMPTY_APPLY: ApplyForm = { kind: 'academy', name: '', country: '', city: '', boss: '', way: 'both', links: {}, color: CARD_COLORS[1] };
export interface Application extends ApplyForm {
  readonly id: string;
  readonly phone: string;
  readonly state: 'waiting' | 'accepted' | 'declined';
  readonly reason: string;
  readonly createdAt: number;
}
export interface Applications {
  readonly mine: readonly Application[];
  /** Only for the app's owner: those waiting for his word. */
  readonly waiting: readonly Application[];
}
export type ApplyField = 'name' | 'country' | 'city' | 'boss' | 'phone';
export const APPLY_STEPS = 4;
/** What is still wrong on a step, in its order. The number is asked for only while it is not proved. */
export function applyProblems(f: ApplyForm, step: number, phone?: { readonly code: string; readonly typed: string }): ApplyField[] {
  if (step === 0) return (['name', 'country', 'city'] as const).filter((k) => tidyName(f[k]).length < 2);
  if (step === 1) return [...(tidyName(f.boss).length < 2 ? (['boss'] as const) : []), ...(phone && phoneProblem(phone.code, phone.typed) ? (['phone'] as const) : [])];
  return [];
}
