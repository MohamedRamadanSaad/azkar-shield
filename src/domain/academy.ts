/**
 * «الأكاديميات» (Mohamed, 22 Dec 2026; board «المسابقات والأكاديميات», spec in the project's
 * muslim-shield-academies-spec): what the phone and the server say to each other, and the rules the
 * screens need. Pure. The server checks everything again (academies/ in the sabil-elmomneen repository).
 */
import { ARAB_COUNTRIES, OTHER_COUNTRIES, type Country } from '../data/countries';
import { SURAS } from '../data/quranMeta';
import { toWesternDigits } from './arabic';
import { azkarWindow } from './azkarTime';
import type { CameCount, Child, Drift, Holiday, News } from './academyFollow';
import type { Exam, HonorRow } from './academyShine';
import type { AcademyKind, CircleInfo, Links, Perm, Rating } from './academyManage';
import type { BookPart } from './bookPart';
import type { SessionRecord } from './stats';
import type { DayTimes, PrayerId } from './types';
import { ayahIndex, pageOf } from './wird';

/** The academies' server, which lives with the site. */
export const ACADEMY_URL: string | null = 'https://sabil-elmomneen.org/academies';

export type AcademyRole = 'student' | 'teacher' | 'admin';
export interface Academy {
  readonly id: string;
  readonly name: string;
  readonly place: string;
  readonly look?: AcademyLook;
  readonly kind?: AcademyKind;
  /** ISO code, or empty. */
  readonly country?: string;
  readonly links?: Links;
  /** In the app: «النشطون». */
  readonly members?: number;
  /** All it has, by its manager's own word: «المسجّلون»; 0 until he writes it. */
  readonly registered?: number;
  readonly rating?: Rating;
}
/** How an academy's card looks, chosen by the owner on the site: `logo` names its picture on the server, empty when it has none. */
export interface AcademyLook {
  readonly color: string;
  readonly motion: 'stars' | 'waves' | 'light' | 'still';
  readonly logo: string;
}
/** An academy with no look yet (an answer kept from before), and what stands in for a value this build does not know. */
export const PLAIN_LOOK: AcademyLook = { color: '#0E7A53', motion: 'stars', logo: '' };
export function lookOf(look: AcademyLook | undefined): AcademyLook {
  if (!look) return PLAIN_LOOK;
  return {
    color: /^#[0-9A-Fa-f]{6}$/.test(look.color) ? look.color : PLAIN_LOOK.color,
    motion: ['stars', 'waves', 'light', 'still'].includes(look.motion) ? look.motion : 'still',
    logo: /^[0-9a-f]{32}$/.test(look.logo) ? look.logo : '',
  };
}
export type Ayah = readonly [sura: number, aya: number];
/** 'removing': stopped until his manager answers the request to delete him («طلبات الحذف», 27 Dec). */
export type StudentState = 'waiting' | 'accepted' | 'declined' | 'removing';

export interface Student {
  readonly id: string;
  readonly academyId: string;
  readonly teacherId: string;
  readonly name: string;
  /** YYYY-MM-DD */
  readonly birth: string;
  readonly gender: 'm' | 'f';
  readonly grade: string;
  readonly juz: number;
  readonly mutun: readonly string[];
  readonly sahabi: string;
  readonly guardian: string;
  /** What he wrote with his request (27 Dec): the number to write to him on, digits only, and his message. */
  readonly contact?: string;
  readonly message?: string;
  readonly circleId?: string;
  /** The name of his picture, '' for none; absent from a server before it. */
  readonly photo?: string;
  readonly state: StudentState;
  /** Unix seconds, like every moment from the server. */
  readonly createdAt: number;
  readonly decidedAt: number;
}
export interface OwnStudent extends Student {
  readonly academy: string;
  readonly look?: AcademyLook;
  readonly teacher: string;
  readonly reason: string;
  readonly circle?: CircleInfo | null;
  /** Digits; '' until it is written. */
  readonly guardianPhone?: string;
  /** What he himself gave this academy, 1 to 5; 0 before he does. */
  readonly stars?: number;
  /** Asked to be deleted: since when, and whether he asked himself (then he may take it back). */
  readonly removing?: { readonly at: number; readonly own: boolean } | null;
  readonly blocks?: readonly Blocked[];
}
export interface StaffPlace {
  readonly id: string;
  /** 'super': a supervisor, who does what `perms` says. */
  readonly role: 'admin' | 'super' | 'teacher';
  readonly perms?: readonly Perm[];
  readonly name: string;
  readonly circle: string;
  readonly academyId: string;
  readonly academy: string;
  readonly look?: AcademyLook;
  /** As a student's; null in a place the owner only looks from. */
  readonly photo?: string | null;
  readonly blocks?: readonly Blocked[];
}
/** Someone he does not want to hear from, nor to write to. */
export interface Blocked {
  readonly id: string;
  readonly name: string;
}
export interface Me {
  /** He agreed to the terms; false until he does (a server before 28 Dec 2026 does not say). */
  readonly terms?: boolean;
  readonly phone: string;
  /** The app's owner: he answers who asks to join. */
  readonly owner?: boolean;
  readonly students: readonly OwnStudent[];
  readonly staff: readonly StaffPlace[];
  /** Children whose guardian's number is this phone's, and who sign in with another. */
  readonly children?: readonly Child[];
  /** His whole account is stopped, until every academy he was in has agreed to delete it. */
  readonly removing?: { readonly at: number; readonly name: string } | null;
}
export interface Teacher {
  readonly id: string;
  readonly name: string;
  readonly circle: string;
  /** Boys or girls only; '' for both. */
  readonly students: '' | 'm' | 'f';
}
export interface TeacherWird {
  readonly id: string;
  readonly kind: 'new' | 'review';
  readonly from: Ayah;
  readonly to: Ayah;
  /** Out of a book of the library, and then the ayahs are 0. The same in a contest and a recitation. */
  readonly book?: BookPart;
  readonly due: string;
  readonly state: 'open' | 'done';
  readonly doneAt: number;
}
/** 0 not said, 1 late or in part, 2 whole and in its time. */
export type AzkarMark = 0 | 1 | 2;
export type PrayerAnswer = 'm' | 'h' | 'm+' | 'h+';
export interface Prayers extends Partial<Record<PrayerId, PrayerAnswer>> {
  readonly excused?: true;
}
export interface DayLog {
  readonly day: string;
  readonly morning: AzkarMark;
  readonly evening: AzkarMark;
  /** «لا إله إلا الله وحده لا شريك له…» said that day: in the extra tahlil, and on the misbaha. */
  readonly dhikr: number;
  readonly beads: number;
  readonly prayers: Prayers;
}
/**
 * A contest an academy announces (Mohamed, 25 Dec; board «مسابقات الأكاديميات ودرجاتها»). The days count from
 * `start` up to the day before `test`. `weights` (the Quran, the azkar, the prayers) make a hundred; `jabr` is what a
 * thousand of the dhikr suggest. Every mark here is in tenths, as the server keeps them.
 */
export interface Contest {
  readonly id: string;
  readonly name: string;
  readonly from: Ayah;
  readonly to: Ayah;
  readonly book?: BookPart;
  /**
   * «فروع المسابقة» (29 Dec 2026): each branch is a contest of its own, and `group`, the same in all of them, says they
   * are one, with one name, days and weights. '' and absent: it has no branches. `ages`: full years on the test's day, 0 for no limit.
   */
  readonly group?: string;
  readonly branch?: string;
  readonly ages?: readonly [from: number, to: number];
  readonly start: string;
  readonly test: string;
  readonly days: number;
  readonly weights: readonly [number, number, number];
  /** What every `per` times of the dhikr add, in tenths of a mark. */
  readonly jabr: number;
  /** None from the server of before 27 December: a thousand. */
  readonly per?: number;
  /** How many places are told, the first ones. */
  readonly winners?: number;
  readonly done: boolean;
}
export interface ContestResult {
  /** His place among the winners, 1 and on; 0 for the others, who are told their marks alone. */
  readonly place?: number;
  readonly total: number;
  readonly quran: number | null;
  readonly azkar: number;
  readonly prayers: number;
  readonly jabr: number;
  /** Azkar whole and in time, out of how many. */
  readonly said: number;
  readonly of: number;
  readonly dhikr: number;
}
/** As the student sees it: his number once he is in it, his result once it is announced. */
export interface MyContest extends Contest {
  readonly number: string | null;
  readonly result: ContestResult | null;
  /** How many are in it, said of a branch. */
  readonly entrants?: number;
}
/** A day of the contest: 'off' is out of the count (an excuse only she sees). */
export type DayState = 'full' | 'part' | 'none' | 'off';
export interface ContestDay {
  readonly contest: MyContest;
  readonly today: DayLog;
  readonly dhikr: number;
  readonly states: readonly DayState[];
}
export interface StaffContest extends Contest {
  readonly entrants: number;
}
export interface Contestant {
  readonly id: string;
  readonly name: string;
  readonly age: number;
  readonly number: string;
  readonly quran: number | null;
  readonly azkar: number;
  /** What the committee put right, else what the app counted. */
  readonly prayers: number;
  readonly counted: number;
  readonly dhikr: number;
  readonly beads: number;
  readonly suggest: number;
  /** What the manager wrote; null while the contest's rule gives it (`gives`, what counts now). */
  readonly jabr: number | null;
  readonly gives?: number;
  readonly total: number;
}
export interface StudentHome {
  readonly wirds: readonly TeacherWird[];
  readonly day: DayLog;
  /** Answers of the teacher not read yet. */
  readonly replies: number;
  readonly contests: readonly MyContest[];
  /** Absent from a server before the follow-up stage. */
  readonly came?: CameCount;
  readonly holidays?: readonly Holiday[];
  readonly news?: readonly News[];
  readonly exams?: readonly Exam[];
  readonly honor?: readonly HonorRow[];
}
export type Grade = 'mutqin' | 'jayyid2' | 'jayyid' | 'repeat';
export const GRADES: readonly Grade[] = ['mutqin', 'jayyid2', 'jayyid', 'repeat'];
export interface Note {
  /** Second of the recording. */
  readonly at: number;
  readonly text: string;
}
export interface Submission {
  readonly id: string;
  readonly student: string;
  readonly kind: 'tasmee' | 'question';
  readonly from: Ayah;
  readonly to: Ayah;
  readonly book?: BookPart;
  readonly body: string;
  readonly audio: boolean;
  readonly secs: number;
  readonly state: 'new' | 'done';
  readonly grade: Grade | '';
  readonly reply: string;
  readonly notes: readonly Note[];
  readonly replyAudio: boolean;
  readonly replySecs: number;
  readonly createdAt: number;
  readonly repliedAt: number;
  readonly seen: boolean;
}
export interface CircleStudent extends Student, Drift {
  readonly guardianPhone?: string;
  /** Where his news is told: his guardian's number, or his own. */
  readonly phone?: string;
  readonly openedToday: boolean;
  /** Days of the last seven with both azkar whole and in time. */
  readonly azkarDays: number;
  readonly lastDoneAt: number;
  readonly lastWird: TeacherWird | null;
  /** The first still open: what he recites next. Not said by a server before 27 December. */
  readonly openWird?: TeacherWird | null;
}
export interface Circle {
  readonly requests: readonly (Student & { readonly phone: string })[];
  readonly students: readonly CircleStudent[];
  readonly inbox: readonly Submission[];
  readonly teachers: readonly Teacher[];
  /** Absent from a server before the circles. */
  readonly circles?: readonly CircleInfo[];
  readonly holidays?: readonly Holiday[];
}
/** Tenths of a mark: the dhikr gives ten marks at most (Mohamed, 25 Dec). */
export const JABR_MAX = 100;
export const DEFAULT_WEIGHTS: Contest['weights'] = [70, 15, 15];
export const DEFAULT_JABR = 10;
export const DEFAULT_PER = 1000;
export const DEFAULT_WINNERS = 3;

/** «١٫٥» as tenths, or null for what is no mark from 0 to 10. */
export function tenthsOf(text: string): number | null {
  const s = toWesternDigits(text).trim().replace(/[٫,،]/, '.');
  if (!/^\d{1,2}(\.\d?)?$/.test(s)) return null;
  const n = Math.round(Number(s) * 10);
  return n <= JABR_MAX ? n : null;
}

/** The winners among these, by the server's Rules::places: equal totals share a place, and nothing has no place. */
export function winnersOf<T extends { readonly quran: number | null; readonly total: number }>(rows: readonly T[], winners: number, judged: boolean): { readonly row: T; readonly place: number }[] {
  const in_ = rows.filter((r) => r.total > 0 && !(judged && r.quran === null));
  return in_
    .map((row) => ({ row, place: 1 + in_.filter((r) => r.total > row.total).length }))
    .filter((x) => x.place <= winners)
    .sort((a, b) => a.place - b.place);
}

/** What he is called: the first of his names, which is two words in «عبد الله», «أبو بكر» and «نور الدين». */
export function firstName(name: string): string {
  const [a = '', b] = name.trim().split(/\s+/);
  return b && (/^(عبد|أبو|ابو|أم|ام|آل)$/.test(a) || b === 'الله' || b === 'الدين' || b === 'الإسلام') ? `${a} ${b}` : a;
}

/** What can reach a phone from its academies (the server's Alerts.php). */
export const ALERT_KINDS = [
  'accepted', 'declined', 'news', 'contest', 'result', 'wird', 'reply', 'exam', 'examDone', 'request', 'joined', 'tasmee', 'question', 'wirdDone', 'entry', 'application',
  'removal', 'moved', 'sheikh', 'circle', 'time', 'away', 'late', 'heard', 'holiday', 'examOff', 'examSet', 'hisExam', 'hisResult', 'rated', 'back',
] as const;
export type AlertKind = (typeof ALERT_KINDS)[number];
/** One line of «الإشعارات», and what the phone is told while the app is closed. */
export interface AcademyAlert {
  readonly id: string;
  readonly kind: AlertKind;
  /** Which of his places it reached: a student of his, or his own place in the academy. */
  readonly student: string;
  readonly staff: string;
  /** The child of a guardian it is about; '' or absent for his own places. */
  readonly child?: string;
  readonly academy: string;
  readonly academyName: string;
  /** Who it is about. */
  readonly who: string;
  /** What it opens: a contest, a request, a recitation, a student. */
  readonly ref: string;
  readonly title: string;
  readonly body: string;
  readonly place: number;
  readonly total: number;
  readonly n: number;
  readonly day: string;
  readonly at: number;
  /** Not in the list the last time he opened it. */
  readonly fresh: boolean;
}

/** Where a contest stands for a student today. */
export type ContestStage = 'open' | 'joined' | 'waiting' | 'result';
export const contestStage = (c: MyContest, today: string): ContestStage => (c.result ? 'result' : !c.number ? 'open' : today > c.test || c.done ? 'waiting' : 'joined');

/** How a day stands now, as the server says it of the days before (Rules::dayState). */
export function dayState(d: Pick<DayLog, 'morning' | 'evening' | 'prayers'>): DayState {
  if (d.prayers.excused) return 'off';
  const said = answered(d.prayers);
  if (d.morning === 2 && d.evening === 2 && said === 5) return 'full';
  return d.morning || d.evening || said ? 'part' : 'none';
}

export const PRAYER_IDS: readonly PrayerId[] = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];
/** Asr has no regular sunnah among the twelve. */
export const HAS_SUNNAH: Readonly<Record<PrayerId, boolean>> = { fajr: true, dhuhr: true, asr: false, maghrib: true, isha: true };
export const answered = (p: Prayers) => PRAYER_IDS.filter((id) => p[id]).length;

/** How many days in a row he did something, up to today; a day of excuse is passed over, and today is not missed while it lasts. */
export function streakOf(days: readonly DayLog[], today: string, before: (day: string) => string): number {
  const by = new Map(days.map((d) => [d.day, dayState(d)]));
  let n = 0;
  for (let day = today, i = 0; i < 366; day = before(day), i++) {
    const state = by.get(day) ?? 'none';
    if (state === 'none' && day !== today) return n;
    if (state === 'full' || state === 'part') n += 1;
  }
  return n;
}
/** How much of a day's azkar and prayers he did, 0 to 1; on a day of excuse the azkar alone. */
export function dayShare(d: DayLog): number {
  const said = (Number(d.morning > 0) + Number(d.evening > 0)) / 2;
  return d.prayers.excused ? said : (2 * said + answered(d.prayers) / 5) / 3;
}

/** School years: before school, primary, preparatory, secondary, university, finished. */
export const SCHOOL_YEARS = ['pre', 'kg', 'p1', 'p2', 'p3', 'p4', 'p5', 'p6', 'm1', 'm2', 'm3', 's1', 's2', 's3', 'uni', 'done'] as const;
export type SchoolYear = (typeof SCHOOL_YEARS)[number];

// ---- phone -------------------------------------------------------------------------------------

export const COUNTRIES: readonly Country[] = [...ARAB_COUNTRIES, ...OTHER_COUNTRIES];
export const flagOf = (iso: string) => String.fromCodePoint(...[...iso].map((c) => 127397 + c.charCodeAt(0)));

export const fold = (s: string) =>
  toWesternDigits(s)
    .replace(/[\u064B-\u0652\u0670]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/عبد\s+/g, 'عبد')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase()
    // «Algérie» is found by «algerie», «‘Umar» by «umar».
    .normalize('NFD')
    .replace(/[\u0300-\u036f’‘'ʿ]/g, '');

/** By the number (٩٦٦, +966, 00966, or a whole number) or by the name. */
export function searchCountries(query: string, nameOf: (c: Country) => string = (c) => c[2]): readonly Country[] {
  const q = fold(query);
  if (!q) return COUNTRIES;
  const digits = q.replace(/[\s+()-]/g, '').replace(/^00/, '');
  if (/^\d+$/.test(digits))
    return COUNTRIES.filter(([, code]) => code.startsWith(digits) || digits.startsWith(code)).sort((a, b) => Number(b[1] === digits) - Number(a[1] === digits));
  return COUNTRIES.filter((c) => fold(c[2]).includes(q) || fold(nameOf(c)).includes(q));
}

/** Digits after the code; the home zero («٠١٠…») goes. Italy, San Marino and the Vatican keep theirs. */
export function fullPhone(code: string, typed: string): string {
  const digits = toWesternDigits(typed).replace(/\D/g, '');
  return `+${code}${['39', '378'].includes(code) ? digits : digits.replace(/^0+/, '')}`;
}

/** A whole number again as its country and the rest, for the field it is changed in; null where no country has it. */
export function splitPhone(phone: string): { readonly iso: string; readonly local: string } | null {
  const digits = phone.replace(/\D/g, '');
  const own = digits && COUNTRIES.filter(([, code]) => digits.startsWith(code)).sort((a, b) => b[1].length - a[1].length)[0];
  return own ? { iso: own[0], local: digits.slice(own[1].length) } : null;
}

export type PhoneProblem = 'empty' | 'short' | 'long' | null;
/** Lengths after the code where they are fixed; elsewhere the general rule (7 to 15 digits with the code). */
const PHONE_LENGTHS: Readonly<Record<string, readonly number[]>> = { 20: [10], 966: [9], 971: [9], 965: [8], 974: [8], 973: [8], 968: [8], 962: [9], 213: [9], 212: [9], 216: [8], 218: [9], 249: [9], 964: [10], 970: [9] };
export function phoneProblem(code: string, typed: string): PhoneProblem {
  const n = fullPhone(code, typed).length - 1 - code.length;
  if (n <= 0) return 'empty';
  const fixed = PHONE_LENGTHS[code];
  if (fixed) return fixed.includes(n) ? null : n < fixed[0] ? 'short' : 'long';
  return n + code.length < 8 ? 'short' : n + code.length > 15 ? 'long' : null;
}

// ---- the request to join -----------------------------------------------------------------------

export interface JoinForm {
  readonly name: string;
  readonly day: string;
  readonly month: string;
  readonly year: string;
  readonly gender: 'm' | 'f' | '';
  readonly grade: SchoolYear | '';
  readonly guardian: string;
  readonly guardianOk: boolean;
  /** The WhatsApp number the academy writes to: null until touched (the one he signs in with), and its country. */
  readonly contact: string | null;
  readonly contactIso: string;
  /** «رسالتك للأكاديمية»: he must say why he joins. */
  readonly message: string;
  /** null until chosen: «لا أحفظ بعد» is 0. */
  readonly juz: number | null;
  readonly mutun: readonly string[];
  readonly sahabi: string;
}
export const EMPTY_FORM: JoinForm = { name: '', day: '', month: '', year: '', gender: '', grade: '', guardian: '', guardianOk: false, contact: null, contactIso: '', message: '', juz: null, mutun: [], sahabi: '' };

export const isDayKey = (s: string) => {
  const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(s);
  if (!m) return false;
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  return d.getUTCFullYear() === +m[1] && d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[3];
};
export function birthOf(f: Pick<JoinForm, 'day' | 'month' | 'year'>): string | null {
  const n = (s: string) => toWesternDigits(s).replace(/\D/g, '');
  const key = `${n(f.year).padStart(4, '0')}-${n(f.month).padStart(2, '0')}-${n(f.day).padStart(2, '0')}`;
  return isDayKey(key) ? key : null;
}
export const ageOn = (birth: string, day: string) => Number(day.slice(0, 4)) - Number(birth.slice(0, 4)) - (day.slice(5) < birth.slice(5) ? 1 : 0);

/** Younger than this, no account of his own: his guardian's. */
export const GUARDIAN_AGE = 13;

export type JoinField = 'name' | 'birth' | 'gender' | 'grade' | 'guardian' | 'guardianOk' | 'juz' | 'sahabi' | 'contact' | 'message';
const NAME = /^[\p{L}\p{M}'’-]{2,}( [\p{L}\p{M}'’-]{2,}){2,}$/u;
export const tidyName = (s: string) => s.replace(/\s+/g, ' ').trim();

/** What is still wrong, in the order of the page: step 1 who he is, for his request; step 2 his card, once he is in. */
export function joinProblems(f: JoinForm, today: string, step: 1 | 2): JoinField[] {
  const out: JoinField[] = [];
  if (step === 2) {
    if (!f.grade) out.push('grade');
    if (f.juz === null) out.push('juz');
    if (!f.sahabi) out.push('sahabi');
    return out;
  }
  if (!NAME.test(tidyName(f.name))) out.push('name');
  const birth = birthOf(f);
  const age = birth ? ageOn(birth, today) : -1;
  if (age < 3 || age > 100) out.push('birth');
  if (!f.gender) out.push('gender');
  if (age >= 3 && age < 18) {
    if (tidyName(f.guardian).length < 2) out.push('guardian');
    if (!f.guardianOk) out.push('guardianOk');
  }
  return out;
}

/** A request to an academy: who he is, where it writes to him, and why he joins (Mohamed, 27 Dec: a must). */
export function askProblems(f: JoinForm, contact: { readonly code: string; readonly local: string }, today: string): JoinField[] {
  return [...joinProblems(f, today, 1), ...(phoneProblem(contact.code, contact.local) ? (['contact'] as const) : []), ...(f.message.trim().length < 3 ? (['message'] as const) : [])];
}

// ---- ayahs -------------------------------------------------------------------------------------

export const ayahsIn = (sura: number) => SURAS[sura - 1]?.ayas ?? 0;
export const validRange = (from: Ayah, to: Ayah) =>
  from[1] >= 1 && to[1] >= 1 && from[1] <= ayahsIn(from[0]) && to[1] <= ayahsIn(to[0]) && ayahIndex(...from) <= ayahIndex(...to);
export const ayahCount = (from: Ayah, to: Ayah) => ayahIndex(...to) - ayahIndex(...from) + 1;
export const pageCount = (from: Ayah, to: Ayah) => pageOf(ayahIndex(...to)) - pageOf(ayahIndex(...from)) + 1;

// ---- the day -----------------------------------------------------------------------------------

/** Below this the azkar were pressed through, not said. */
export const AZKAR_MIN_MS = 2 * 60_000;

/** Whole, finished inside its time (Fajr to sunrise, Asr to Maghrib) and not pressed through: 2. */
export function azkarMark(r: SessionRecord | undefined, times: DayTimes): AzkarMark {
  if (!r || r.taps === 0) return 0;
  if (r.completedAt === null) return 1;
  const w = azkarWindow(r.kind, times);
  const inTime = r.completedAt >= w.start.getTime() && r.completedAt <= w.end.getTime();
  return inTime && (!r.startedAt || r.completedAt - r.startedAt >= AZKAR_MIN_MS) ? 2 : 1;
}

/** Finished, yet not counted: after its time, or faster than anyone says it. Null while it is not finished, or counts. */
export function finishedAs(r: SessionRecord | undefined, times: DayTimes): 'late' | 'quick' | null {
  if (!r || r.completedAt === null || azkarMark(r, times) !== 1) return null;
  const w = azkarWindow(r.kind, times);
  return r.completedAt >= w.start.getTime() && r.completedAt <= w.end.getTime() ? 'quick' : 'late';
}

/** «٠:٥٢» in Western digits; the screen writes them the language's way. */
export const clockOf = (secs: number) => `${Math.floor(secs / 60)}:${String(Math.floor(secs % 60)).padStart(2, '0')}`;
export const initialOf = (name: string) => name.replace(/^(الشيخ|المعلمة|المعلّمة|الأستاذ|الأستاذة)\s+/, '').charAt(0);

/** «مسابقة رمضان: جزء عمّ» where it is a branch. */
export const contestName = (x: Contest): string => (x.branch ? `${x.name}: ${x.branch}` : x.name);
/** The branches of one contest together, each contest with no branches alone, in the order they came. */
export function byContest<T extends Contest>(list: readonly T[]): T[][] {
  const groups = new Map<string, T[]>();
  for (const x of list) {
    const key = x.group || x.id;
    const g = groups.get(key);
    if (g) g.push(x);
    else groups.set(key, [x]);
  }
  return [...groups.values()];
}
/** Whether his age on the day of the test lets him into this branch. */
export function mayEnter(x: Contest, birth: string): boolean {
  const [from, to] = x.ages ?? [0, 0];
  const age = ageOn(birth, x.test);
  return (!from || age >= from) && (!to || age <= to);
}
