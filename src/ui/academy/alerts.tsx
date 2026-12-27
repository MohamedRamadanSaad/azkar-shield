/**
 * «الإشعارات» (Mohamed, 27 Dec): everything that reached him from his academies, whether he is a manager, a teacher
 * or a student, the new above the old; a press opens the thing itself, in the place it reached.
 */
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { AcademyAlert, AlertKind } from '../../domain/academy';
import { isManager } from '../../domain/academyManage';
import { dateKey } from '../../domain/sessions';
import { academyText as A } from '../../i18n/academy';
import { academyFeed, alertWords } from '../../services/academyAlerts';
import { useApp } from '../../state/AppState';
import { BELL_RED } from '../components/HomeBell';
import { Icon, type IconName } from '../components/Icon';
import { FONTS, MIN_TOUCH } from '../theme';
import { useUi } from '../useUi';
import { Asking, Card, dayText, Heading, Hint, HUES, Page, Row, Tile } from './kit';
import { academy, currentStaff, useAcademy, useWork } from './store';
import type { AcademyNav, AcademyView } from './views';

const LOOK: Readonly<Record<AlertKind, { icon: IconName; hue: string }>> = {
  accepted: { icon: 'userCheck', hue: HUES.green },
  declined: { icon: 'close', hue: HUES.red },
  news: { icon: 'broadcast', hue: HUES.violet },
  contest: { icon: 'trophy', hue: HUES.amber },
  result: { icon: 'trophy', hue: HUES.amber },
  wird: { icon: 'book', hue: HUES.blue },
  reply: { icon: 'headphones', hue: HUES.violet },
  exam: { icon: 'school', hue: HUES.blue },
  examDone: { icon: 'school', hue: HUES.green },
  request: { icon: 'userCheck', hue: HUES.amber },
  joined: { icon: 'users', hue: HUES.green },
  tasmee: { icon: 'mic', hue: HUES.green },
  question: { icon: 'ask', hue: HUES.blue },
  wirdDone: { icon: 'check', hue: HUES.green },
  entry: { icon: 'trophy', hue: HUES.blue },
  application: { icon: 'school', hue: HUES.amber },
  removal: { icon: 'trash', hue: HUES.red },
  moved: { icon: 'users', hue: HUES.green },
  sheikh: { icon: 'teacher', hue: HUES.blue },
  circle: { icon: 'users', hue: HUES.green },
  time: { icon: 'clock', hue: HUES.amber },
  away: { icon: 'userCheck', hue: HUES.red },
  late: { icon: 'clock', hue: HUES.amber },
  heard: { icon: 'check', hue: HUES.green },
  holiday: { icon: 'calendar', hue: HUES.violet },
  examOff: { icon: 'close', hue: HUES.red },
  examSet: { icon: 'school', hue: HUES.blue },
  hisExam: { icon: 'school', hue: HUES.green },
  hisResult: { icon: 'trophy', hue: HUES.amber },
  rated: { icon: 'star', hue: HUES.amber },
  back: { icon: 'userCheck', hue: HUES.green },
};

/** Its first line already says who it is about. */
const NAMED: readonly AlertKind[] = ['accepted', 'declined', 'away', 'late'];

/** Turns the academy to the place it reached, and says which page it opens; null when that place is not his any more. */
export async function openAlert(x: AcademyAlert): Promise<AcademyView | null> {
  await academy.open().catch(() => undefined);
  const { me, session } = academy.get();
  if (!me || !session) return null;
  if (x.kind === 'application') {
    academy.set({ choosing: 'academy' });
    return { at: 'home' };
  }
  if (x.child) return me.children?.some((y) => y.id === x.child) ? { at: 'child', id: x.child } : null;
  if (x.staff) {
    const place = me.staff.find((s) => s.id === x.staff);
    if (!place) return null;
    await academy.change({ role: place.role === 'teacher' ? 'teacher' : 'admin', academyId: place.academyId, student: undefined });
    const now = currentStaff(academy.get());
    switch (x.kind) {
      case 'request':
        return now && isManager(now) ? { at: 'pupils' } : { at: 'request', id: x.ref };
      case 'tasmee':
      case 'question':
        return { at: 'review', id: x.ref };
      case 'joined':
      case 'wirdDone':
        return { at: 'wird', id: x.ref };
      case 'entry':
      case 'contest':
        return { at: 'contest', id: x.ref };
      case 'removal':
        return { at: 'removals' };
      case 'examSet':
      case 'hisExam':
        return { at: 'exams' };
      case 'holiday':
        return { at: 'table' };
      case 'circle':
      case 'time':
      case 'rated':
        return { at: 'home' };
      default:
        return x.ref ? { at: 'contest', id: x.ref } : { at: 'news' };
    }
  }
  const s = me.students.find((y) => y.id === x.student);
  if (!s) return null;
  await academy.change({ role: 'student', academyId: s.academyId, student: s.id });
  switch (x.kind) {
    case 'news':
      return x.ref ? { at: 'contest', id: x.ref } : { at: 'news' };
    case 'contest':
    case 'result':
      return { at: 'contest', id: x.ref };
    case 'reply':
      return { at: 'replies' };
    case 'examDone':
      return x.title === 'passed' ? { at: 'certs' } : { at: 'home' };
    default:
      return { at: 'home' };
  }
}

export function useFeed() {
  return useSyncExternalStore(academyFeed.subscribe, academyFeed.get, academyFeed.get);
}

/** In the header of whoever is in: how many are new, and the list behind it. */
export function AcademyBell({ onPress }: { onPress: () => void }) {
  const { tokens: c, f } = useUi();
  const { api, me, session } = useAcademy();
  const n = useFeed()?.filter((x) => x.fresh).length ?? 0;
  useEffect(() => {
    void academyFeed.load(api).catch(() => undefined);
    // Who he is was asked again, or he is in another place of his: so is what reached him.
  }, [api, me, session]);
  return (
    <Pressable testID="academy-bell" accessibilityRole="button" accessibilityLabel={n ? A.alerts.a11y(f.num(n)) : A.alerts.title} onPress={onPress} hitSlop={4} style={({ pressed }) => [l.bell, { backgroundColor: c.card }, pressed && { opacity: 0.65 }]}>
      <Icon name="bell" size={21} color={c.ink} strokeWidth={2.1} />
      {n ? <View testID="academy-bell-count" style={[l.badge, { borderColor: c.bg }]}><Text allowFontScaling={false} style={l.badgeText}>{f.num(n)}</Text></View> : null}
    </Pressable>
  );
}

export function AlertsPage({ nav }: { nav: AcademyNav }) {
  const { f } = useUi();
  const { now } = useApp();
  const { api, me } = useAcademy();
  const feed = useFeed();
  const { error, run } = useWork();
  /** What was new when he came in stays marked while he reads. */
  const [fresh, setFresh] = useState<readonly string[] | null>(null);
  const asked = useRef(false);
  const load = () =>
    void run(async () => {
      await academyFeed.load(api);
      setFresh((academyFeed.get() ?? []).filter((x) => x.fresh).map((x) => x.id));
      await academyFeed.seen(api).catch(() => undefined);
    });
  useEffect(() => {
    if (asked.current) return;
    asked.current = true;
    load();
  });
  if (!feed || !fresh) return <Page testID="academy-alerts"><Asking error={error} onRetry={load} /></Page>;
  // Where he has more than one place, each line says which it reached.
  const many = (me?.students.length ?? 0) + (me?.staff.length ?? 0) > 1;
  const sub = (x: AcademyAlert) => {
    const at = new Date(x.at * 1000);
    const when = `${dayText(dateKey(at), dateKey(now), f)}${A.comma}${f.clock(at).replace(' ', '\u00A0')}`;
    const { body } = alertWords(x, f);
    const whose = many ? (x.student && !NAMED.includes(x.kind) ? x.who : x.staff ? x.academyName : '') : '';
    // «الفائزون:» says nothing without the first of them.
    const [one, two] = body.split('\n');
    return [one?.endsWith(':') && two ? `${one} ${two}` : one, [whose, when].filter(Boolean).join(A.comma)].filter(Boolean).join('\n');
  };
  const open = (x: AcademyAlert) => void run(async () => {
    const view = await openAlert(x);
    if (!view) return;
    if (view.at === 'home') nav.home();
    else nav.go(view);
  });
  const part = (list: readonly AcademyAlert[]) => (
    <Card>
      {list.map((x, i) => <Row key={x.id} testID={`alert-${x.id}`} last={i === list.length - 1} lead={<Tile icon={LOOK[x.kind].icon} hue={LOOK[x.kind].hue} />} title={alertWords(x, f).title} sub={sub(x)} onPress={() => open(x)} />)}
    </Card>
  );
  const [news, old] = [feed.filter((x) => fresh.includes(x.id)), feed.filter((x) => !fresh.includes(x.id))];
  return (
    <Page testID="academy-alerts">
      {feed.length ? null : <Hint center testID="alerts-none">{A.alerts.none}</Hint>}
      {news.length ? <Heading>{A.alerts.fresh}</Heading> : null}
      {news.length ? part(news) : null}
      {news.length && old.length ? <Heading>{A.alerts.before}</Heading> : null}
      {old.length ? part(old) : null}
    </Page>
  );
}

const l = StyleSheet.create({
  bell: { width: MIN_TOUCH, height: MIN_TOUCH, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  badge: { position: 'absolute', top: -5, end: -5, minWidth: 21, height: 21, borderRadius: 11, borderWidth: 2, paddingHorizontal: 4, alignItems: 'center', justifyContent: 'center', backgroundColor: BELL_RED },
  badgeText: { fontFamily: FONTS.bold, fontSize: 11, lineHeight: 16, color: '#FFFFFF', textAlign: 'center' },
});
