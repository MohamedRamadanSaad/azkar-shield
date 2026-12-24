/** «المسابقات والأكاديميات»: the page of the route, or what the visitor must do before it. */
import { useEffect } from 'react';
import { setAcademyLang } from '../../i18n/academy';
import { useUi } from '../useUi';
import { Confirm, NotStaff, Phone, Start } from './entry';
import { Join, Join2, Sahaba, Waiting } from './join';
import { Asking, Page } from './kit';
import { CirclePage, RequestPage, ResultsPage, SetWird } from './staff';
import { academy, currentStaff, currentStudent, useAcademy, useWork } from './store';
import { ContestPage, Dhikr, PrayersPage, ScorePage, StudentPage } from './student';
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
  if (!ready) return <Page testID="academy-opening"><Asking error={null} onRetry={() => undefined} /></Page>;
  if (!st.session) return view.at === 'phone' ? <Phone nav={nav} /> : view.at === 'confirm' ? <Confirm nav={nav} /> : <Start nav={nav} />;
  if (!st.me) return <Page testID="academy-opening"><Asking error={error} onRetry={() => void run(academy.refresh)} /></Page>;
  if (st.session.role !== 'student') {
    if (!currentStaff(st)) return <NotStaff nav={nav} />;
    switch (view.at) {
      case 'request':
        return <RequestPage id={view.id} nav={nav} />;
      case 'wird':
        return <SetWird id={view.id} nav={nav} />;
      case 'review':
        return <Review id={view.id} nav={nav} />;
      case 'results':
        return <ResultsPage />;
      default:
        return <CirclePage nav={nav} />;
    }
  }
  if (view.at === 'join') return <Join nav={nav} />;
  if (view.at === 'join2') return <Join2 nav={nav} />;
  if (view.at === 'sahaba') return <Sahaba nav={nav} />;
  const student = currentStudent(st);
  if (!student) return <Join nav={nav} />;
  if (student.state !== 'accepted') return <Waiting student={student} nav={nav} />;
  switch (view.at) {
    case 'dhikr':
      return <Dhikr />;
    case 'prayers':
      return <PrayersPage />;
    case 'score':
      return <ScorePage />;
    case 'contest':
      return <ContestPage />;
    case 'send':
      return <Send view={view} nav={nav} />;
    case 'replies':
      return <Replies nav={nav} />;
    default:
      return <StudentPage key={student.id} student={student} nav={nav} />;
  }
}
