/** «المسابقات والأكاديميات»: the page of the route, or what the visitor must do before it. */
import { useEffect } from 'react';
import { setAcademyLang } from '../../i18n/academy';
import { useApp } from '../../state/AppState';
import { useUi } from '../useUi';
import { ContestEdit, ContestTable, Judge, StaffContests } from './committee';
import { MarksPage } from './marks';
import { ContestPage, ContestsPage } from './contest';
import { isManager } from '../../domain/academyManage';
import { AlertsPage } from './alerts';
import { AccountPage } from './account';
import { ApplyPage } from './apply';
import { AttendancePage, LostPage, TimetablePage } from './attendance';
import { CirclesPage } from './circles';
import { CertsPage, ExamsPage } from './exams';
import { ChildPage } from './family';
import { Confirm, Enter, NoStudent, NotStaff, Phone } from './entry';
import { Start } from './find';
import { Join, Join2, Sahaba, Waiting } from './join';
import { Asking, Page } from './kit';
import { LookPage, ManagePage } from './manage';
import { NewsPage, StudentNews } from './news';
import { PlanPage } from './plan';
import { PupilsPage, StaffPage } from './people';
import { TermsGate } from './safety';
import { RemovalsPage, Stopped } from './removals';
import { ReportPage } from './report';
import { BranchesPage, CupsPage, LogPage, WatchPage } from './run';
import { ContestPart, ContestParts } from './branches';
import { PartPage } from './parts';
import { CirclePage, RequestPage, SetWird } from './staff';
import { academy, currentStaff, currentStudent, useAcademy, useWork } from './store';
import { Dhikr, PrayersPage, StudentPage } from './student';
import { Replies, Review, Send } from './talk';
import type { AcademyNav, AcademyView } from './views';

export function AcademyScreen({ view, nav }: { view: AcademyView; nav: AcademyNav }) {
  setAcademyLang(useUi().lang);
  const st = useAcademy();
  const { error, run } = useWork();
  const { ready } = st;
  useEffect(() => {
    if (!ready) void run(academy.open);
  }, [ready, run]);
  // Out of every circle, no circle is reminded of.
  const { settings, updateSettings } = useApp();
  const none = ready && settings.classes.list.length > 0 && (!st.session || (!!st.me && !st.me.students.some((x) => x.state === 'accepted' && x.circle?.time)));
  useEffect(() => {
    if (none) updateSettings((s) => ({ ...s, classes: { ...s.classes, list: [] } }));
  }, [none, updateSettings]);
  if (!ready) return <Page testID="academy-opening"><Asking error={null} onRetry={() => undefined} /></Page>;
  if (view.at === 'apply') return <ApplyPage nav={nav} />;
  if (!st.session) return view.at === 'phone' ? <Phone nav={nav} /> : view.at === 'confirm' ? <Confirm nav={nav} /> : view.at === 'enter' && st.academy ? <Enter nav={nav} /> : <Start nav={nav} />;
  if (!st.me) return <Page testID="academy-opening"><Asking error={error} onRetry={() => void run(academy.refresh)} /></Page>;
  if (st.me.removing) return <Stopped nav={nav} />;
  if (st.me.terms === false) return <TermsGate />;
  if (view.at === 'child') return <ChildPage id={view.id} />;
  if (view.at === 'alerts') return <AlertsPage nav={nav} />;
  if (st.choosing) return st.choosing === 'academy' ? <Start nav={nav} /> : <Enter nav={nav} />;
  if (st.session.role !== 'student') {
    const place = currentStaff(st);
    if (!place) return <NotStaff nav={nav} />;
    if (view.at === 'account') return <AccountPage nav={nav} />;
    switch (view.at) {
      case 'request':
        return <RequestPage id={view.id} nav={nav} />;
      case 'wird':
        return <SetWird id={view.id} nav={nav} />;
      case 'review':
        return <Review id={view.id} nav={nav} />;
      case 'contests':
        return <StaffContests nav={nav} />;
      case 'contest':
        return <ContestTable id={view.id} nav={nav} />;
      case 'contestEdit':
        return <ContestEdit id={view.id} nav={nav} />;
      case 'contestParts':
        return <ContestParts id={view.id} nav={nav} />;
      case 'contestPart':
        return <ContestPart id={view.id} part={view.part} nav={nav} />;
      case 'marks':
        return <MarksPage id={view.id} />;
      case 'judge':
        return <Judge id={view.id} student={view.student} nav={nav} />;
      case 'follow':
        return <CirclePage nav={nav} />;
      case 'teachers':
        return <StaffPage role="teacher" />;
      case 'supers':
        return <StaffPage role="super" />;
      case 'circles':
        return <CirclesPage nav={nav} />;
      case 'pupils':
        return <PupilsPage />;
      case 'look':
        return <LookPage />;
      case 'removals':
        return <RemovalsPage nav={nav} />;
      case 'exams':
        return <ExamsPage />;
      case 'report':
        return <ReportPage />;
      case 'watch':
        return <WatchPage />;
      case 'branches':
        return <BranchesPage />;
      case 'log':
        return <LogPage />;
      case 'cups':
        return <CupsPage />;
      case 'attendance':
        return <AttendancePage />;
      case 'lost':
        return <LostPage nav={nav} />;
      case 'table':
        return <TimetablePage nav={nav} />;
      case 'news':
        return <NewsPage />;
      case 'plan':
        return <PlanPage id={view.id} nav={nav} />;
      default:
        return isManager(place) ? <ManagePage nav={nav} /> : <CirclePage nav={nav} />;
    }
  }
  if (view.at === 'join') return <Join nav={nav} />;
  if (view.at === 'sahaba') return <Sahaba nav={nav} />;
  const student = currentStudent(st);
  if (!student) return st.signUp ? <Join nav={nav} /> : <NoStudent nav={nav} />;
  if (view.at === 'account') return <AccountPage nav={nav} />;
  if (student.state === 'removing') return <Stopped nav={nav} />;
  if (student.state !== 'accepted') return <Waiting student={student} nav={nav} />;
  switch (view.at) {
    case 'join2':
      return <Join2 nav={nav} />;
    case 'dhikr':
      return <Dhikr />;
    case 'prayers':
      return <PrayersPage />;
    case 'contests':
      return <ContestsPage nav={nav} />;
    case 'contest':
      return <ContestPage id={view.id} nav={nav} />;
    case 'send':
      return <Send view={view} nav={nav} />;
    case 'part':
      return <PartPage view={view} nav={nav} />;
    case 'certs':
      return <CertsPage />;
    case 'news':
      return <StudentNews />;
    case 'replies':
      return <Replies nav={nav} />;
    default:
      return <StudentPage key={student.id} student={student} nav={nav} />;
  }
}
