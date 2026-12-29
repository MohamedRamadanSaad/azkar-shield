/** The academies' pages, one route each (routes.ts «academy»), and what a page may ask the shell for. */
import type { Ayah } from '../../domain/academy';
import type { BookPart } from '../../domain/bookPart';
import type { SessionKind } from '../../domain/types';
import { academyText as A } from '../../i18n/academy';
import { currentStaff, currentStudent, type AcademyState } from './store';

export type AcademyView =
  | { at: 'home' }
  /** One academy: who he is in it, then signing in or a new account. */
  | { at: 'enter' }
  /** «+»: his academy asks to join. */
  | { at: 'apply' }
  /** «حسابي»: whoever is in. */
  | { at: 'account' }
  | { at: 'phone' }
  | { at: 'confirm' }
  | { at: 'join' }
  | { at: 'join2' }
  | { at: 'sahaba' }
  | { at: 'dhikr' }
  | { at: 'prayers' }
  | { at: 'contests' }
  /** The student's own contest, or for staff who is in it. */
  | { at: 'contest'; id: string }
  | { at: 'send'; kind: 'tasmee' | 'question'; from?: Ayah; to?: Ayah; book?: BookPart }
  /** A portion of a book: the student learns it here; `wird` is the one it was set in. */
  | { at: 'part'; part: BookPart; wird?: string }
  | { at: 'replies' }
  | { at: 'request'; id: string }
  | { at: 'wird'; id: string }
  | { at: 'review'; id: string }
  | { at: 'contestEdit'; id?: string }
  /** «فروع المسابقة» for its manager, by any of them; and one of them, or a new one beside `id`. */
  | { at: 'contestParts'; id: string }
  | { at: 'contestPart'; id: string; part?: string }
  /** «إدخال الدرجات»: everyone in it, with a box for the recitation beside each. */
  | { at: 'marks'; id: string }
  /** «الإشعارات»: everything that reached him, whoever he is. */
  | { at: 'alerts' }
  | { at: 'judge'; id: string; student: string }
  /** The manager's parts, each out of its tile. */
  | { at: 'follow' }
  | { at: 'teachers' }
  | { at: 'supers' }
  | { at: 'circles' }
  | { at: 'pupils' }
  /** «طلبات الحذف». */
  | { at: 'removals' }
  | { at: 'look' }
  /** Following from day to day (the second stage). */
  | { at: 'attendance' }
  | { at: 'lost' }
  | { at: 'table' }
  | { at: 'news' }
  | { at: 'plan'; id: string }
  /** The third stage: tests, certificates, the report, and the manager's quieter parts. */
  | { at: 'exams' }
  | { at: 'certs' }
  | { at: 'report' }
  | { at: 'watch' }
  | { at: 'branches' }
  | { at: 'log' }
  | { at: 'cups' }
  /** A guardian looks at one of his children. */
  | { at: 'child'; id: string };

export interface AcademyNav {
  /** Opens a page; back returns here. */
  go: (view: AcademyView) => void;
  /** Back to the page this one was opened from. */
  back: () => void;
  /** A flow is over: the academy's first page, with nothing of the flow behind it. */
  home: () => void;
  openMushaf: (g: number) => void;
  /** A book of the library, on the phone already, at a page or a chapter. */
  openBook: (id: number, at: number) => void;
  openAzkar: (kind: SessionKind) => void;
}

export function academyTitle(view: AcademyView, s: AcademyState): string {
  switch (view.at) {
    case 'home': {
      if (s.session && s.choosing === 'role') return A.enter.title;
      if (!s.session || s.choosing) return A.title;
      const staff = s.session.role !== 'student' ? currentStaff(s) : null;
      // His request is before him, not an academy of his yet.
      if (!staff && s.signUp && !currentStudent(s)) return A.manage.apply.title;
      // The section's own name for whoever is in; the badge under it says who (Mohamed, 27 Dec).
      return A.title;
    }
    case 'enter':
      return A.enter.title;
    case 'account':
      return A.home.account;
    case 'apply':
      return A.manage.apply.title;
    case 'follow':
      return A.manage.panel.follow;
    case 'teachers':
      return A.manage.panel.teachers;
    case 'supers':
      return A.manage.panel.supers;
    case 'circles':
      return A.manage.panel.circles;
    case 'pupils':
      return A.manage.panel.students;
    case 'look':
      return A.gone.place;
    case 'removals':
      return A.gone.title;
    case 'exams':
      return A.shine.exams.title;
    case 'certs':
      return A.shine.cert.title;
    case 'report':
      return A.shine.report.title;
    case 'watch':
      return A.shine.watch.title;
    case 'branches':
      return A.shine.branches.title;
    case 'log':
      return A.shine.log.title;
    case 'cups':
      return A.shine.cup.title;
    case 'attendance':
      return A.follow.came.title;
    case 'lost':
      return A.follow.lost.title;
    case 'table':
      return A.follow.table.title;
    case 'news':
      return A.follow.news.title;
    case 'plan':
      return A.follow.plan.title;
    case 'child':
      return s.me?.children?.find((x) => x.id === view.id)?.name ?? A.follow.child.title;
    case 'phone':
      return A.phone.title;
    case 'confirm':
      return A.confirm.title;
    case 'join':
      return A.manage.apply.title;
    case 'join2':
      return A.manage.join.cardTitle;
    case 'sahaba':
      return A.sahaba.title;
    case 'dhikr':
      return A.dhikr.title;
    case 'prayers':
      return A.prayers.title;
    case 'contests':
      return A.contest.list;
    case 'contest':
      return A.contest.title;
    case 'send':
      return A.send.title;
    case 'replies':
      return A.replies.title;
    case 'request':
      return A.request.title;
    case 'wird':
      return A.wird.title;
    case 'review':
      return A.review.title;
    case 'contestEdit':
      return view.id ? A.committee.edit : A.committee.fresh;
    case 'contestParts':
      return A.parts.branches;
    case 'contestPart':
      return view.part ? A.parts.editTitle : A.parts.add;
    case 'part':
      return A.parts.title;
    case 'alerts':
      return A.alerts.title;
    case 'marks':
      return A.committee.marks;
    case 'judge':
      return A.committee.judge;
  }
}
