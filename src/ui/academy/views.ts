/** The academies' pages, one route each (routes.ts «academy»), and what a page may ask the shell for. */
import type { Ayah } from '../../domain/academy';
import type { SessionKind } from '../../domain/types';
import { academyText as A } from '../../i18n/academy';
import type { AcademyState } from './store';

export type AcademyView =
  | { at: 'home' }
  /** One academy: who he is in it, then signing in or a new account. */
  | { at: 'enter' }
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
  | { at: 'send'; kind: 'tasmee' | 'question'; from?: Ayah; to?: Ayah }
  | { at: 'replies' }
  | { at: 'request'; id: string }
  | { at: 'wird'; id: string }
  | { at: 'review'; id: string }
  | { at: 'contestEdit'; id?: string }
  | { at: 'judge'; id: string; student: string };

export interface AcademyNav {
  /** Opens a page; back returns here. */
  go: (view: AcademyView) => void;
  /** Back to the page this one was opened from. */
  back: () => void;
  /** A flow is over: the academy's first page, with nothing of the flow behind it. */
  home: () => void;
  openMushaf: (g: number) => void;
  openAzkar: (kind: SessionKind) => void;
}

export function academyTitle(view: AcademyView, s: AcademyState): string {
  switch (view.at) {
    case 'home': {
      if (s.session && s.choosing === 'role') return A.enter.title;
      if (!s.session || s.choosing) return A.title;
      const staff = s.session.role !== 'student' ? s.me?.staff.find((x) => x.role === s.session!.role && x.academyId === s.session!.academyId) : null;
      return staff ? staff.circle || staff.academy : A.mine;
    }
    case 'enter':
      return A.enter.title;
    case 'phone':
      return A.phone.title;
    case 'confirm':
      return A.confirm.title;
    case 'join':
    case 'join2':
      return A.join.title;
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
    case 'judge':
      return A.committee.judge;
  }
}
