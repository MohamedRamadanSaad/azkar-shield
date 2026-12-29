/**
 * What waits for whoever opens his academy (Mohamed, 27 Dec: «عاوز البرنامج يكون active مع اليوزر مش مجرد عرض
 * بيانات»). The sheikh: his next class, when it is, and what each of its students recites, marked heard in its place.
 * The student and the manager: «الآن», the one step before them, and the button that does it.
 */
import { useState } from 'react';
import { Linking, Text, View } from 'react-native';
import { answered, byContest, contestName, contestStage, PRAYER_IDS, type Circle, type CircleStudent, type DayLog, type MyContest, type StaffContest, type TeacherWird } from '../../domain/academy';
import type { CircleInfo } from '../../domain/academyManage';
import { classDays, type Holiday } from '../../domain/academyFollow';
import { azkarWindow } from '../../domain/azkarTime';
import { computeDayTimes } from '../../domain/prayerTimes';
import { dateKey } from '../../domain/sessions';
import { academyText as A } from '../../i18n/academy';
import { useApp } from '../../state/AppState';
import { LiveCountdown } from '../components/LiveCountdown';
import { useUi } from '../useUi';
import { clockAt } from './circles';
import type { Finished } from './daySync';
import { Avatar, BROWN, Button, Card, dayOf, dayText, GREEN, Pill, amountText, Row, StarCard, styles as k, Tile, HUES, whole, Wrong } from './kit';
import { pageStyles as p } from './sheets';
import { useAcademy, useWork } from './store';
import type { AcademyNav } from './views';

/** A class is still on this long after its time: nobody writes when it ends. */
export const CLASS_MIN = 90;
/** The students shown before «كل الطلاب». */
const SHOWN = 6;

export interface NextMeet<T> {
  readonly circle: T;
  readonly day: string;
  readonly at: Date;
  readonly on: boolean;
}
/** The first class from now among these circles, or the one that is on. A circle with no hour counts from the day's start to its end. */
export function nextMeet<T extends Pick<CircleInfo, 'days' | 'time'>>(circles: readonly T[], off: readonly Holiday[], now: Date): NextMeet<T> | null {
  const today = dateKey(now);
  const all = circles.flatMap((circle) =>
    classDays(circle.days, off, today).map((day) => {
      const at = dayOf(day);
      if (circle.time) at.setHours(Number(circle.time.slice(0, 2)), Number(circle.time.slice(3)));
      const end = circle.time ? at.getTime() + CLASS_MIN * 60_000 : at.getTime() + 86_400_000;
      return { circle, day, at, end };
    }),
  );
  const first = all.filter((x) => x.end > now.getTime()).sort((a, b) => a.at.getTime() - b.at.getTime())[0];
  return first ? { circle: first.circle, day: first.day, at: first.at, on: !!first.circle.time && first.at.getTime() <= now.getTime() } : null;
}

const wirdOf = (x: CircleStudent): TeacherWird | null => (x.openWird !== undefined ? x.openWird : x.lastWird?.state === 'open' ? x.lastWird : null);

export function NextClass({ data, nav, reload, onAll }: { data: Circle; nav: AcademyNav; reload: () => Promise<void>; onAll: () => void }) {
  const { f } = useUi();
  const { now, clock } = useApp();
  const { api } = useAcademy();
  const { busy, error, run } = useWork();
  const [marking, setMarking] = useState<string | null>(null);
  const circles = data.circles ?? [];
  const meet = nextMeet(circles, data.holidays ?? [], now);
  const t = A.next;
  if (!data.students.length) return null;
  // Who recites comes first, in the order of their day; then who has nothing set yet.
  const here = (meet ? data.students.filter((x) => x.circleId === meet.circle.id) : data.students)
    .map((x) => ({ x, w: wirdOf(x) }))
    .sort((a, b) => Number(!a.w) - Number(!b.w) || (a.w && b.w ? a.w.due.localeCompare(b.w.due) : 0) || a.x.name.localeCompare(b.x.name, 'ar'));
  const today = dateKey(now);
  const heard = (id: string) => {
    setMarking(id);
    void run(async () => {
      await api.send('POST', `wirds/${id}`);
      await reload();
    });
  };
  return (
    <>
      <StarCard color={GREEN} testID="next-class">
        <Text style={k.onColorSub}>{whole(meet?.on ? t.on : meet ? t.title : t.mine)}</Text>
        {meet ? (
          <>
            <Text accessibilityRole="header" style={[k.onColor, { fontSize: 21, lineHeight: 33 }]}>{whole(meet.circle.name)}</Text>
            <View style={p.scoreHead}>
              <Text testID="next-class-when" style={k.onColor}>{whole(`${dayText(meet.day, today, f)}${meet.circle.time ? `${A.comma}${clockAt(meet.circle.time, f)}` : ''}`)}</Text>
              {meet.circle.time && !meet.on && meet.at.getTime() - now.getTime() < 86_400_000 ? <LiveCountdown testID="next-class-left" show="phrase" targetMs={meet.at.getTime()} clock={clock} f={f} style={k.onColorSub} /> : null}
            </View>
          </>
        ) : <Text style={k.onColorSub}>{whole(t.noTime)}</Text>}
      </StarCard>
      {here.length ? (
        <Card testID="next-students">
          {here.slice(0, SHOWN).map(({ x, w }, i) => (
            <Row
              key={x.id}
              testID={`next-${x.id}`}
              last={i === Math.min(here.length, SHOWN) - 1 && here.length <= SHOWN}
              lead={<Avatar name={x.name} id={x.id} photo={x.photo} />}
              title={x.name}
              sub={w ? (w.kind === 'review' ? t.reviews : t.recites)(amountText(w, f)) : t.nothing}
              onPress={() => nav.go({ at: 'wird', id: x.id })}
              end={w ? <Button testID={`heard-${x.id}`} kind="soft" icon="check" busy={busy && marking === w.id} text={t.heard} onPress={() => heard(w.id)} /> : <Pill text={t.give} />}
            />
          ))}
          {here.length > SHOWN ? <Row last testID="next-all" lead={<Tile icon="users" hue={HUES.green} />} title={t.all(f.num(here.length))} onPress={onAll} /> : null}
        </Card>
      ) : null}
      {error ? <Wrong>{A.error(error)}</Wrong> : null}
      {meet && meet.day === today ? (
        <View style={k.buttons}>
          <Button testID="next-attendance" flex icon="userCheck" text={t.came} onPress={() => nav.go({ at: 'attendance' })} />
          {meet.circle.meet ? <Button testID="next-enter" flex kind="soft" icon="external" text={A.manage.circles.enter} onPress={() => void Linking.openURL(meet.circle.meet).catch(() => undefined)} /> : null}
        </View>
      ) : null}
    </>
  );
}

/** «الآن»: one step, and its button. */
function NowCard({ title, sub, button, onPress }: { title: string; sub: string; button: string; onPress: () => void }) {
  return (
    // Its own colour, whatever the academy's card above it wears.
    <StarCard color={BROWN} testID="now-card">
      <Text style={k.onColorSub}>{whole(A.next.now)}</Text>
      <Text testID="now-title" accessibilityRole="header" style={[k.onColor, { fontSize: 19, lineHeight: 30 }]}>{whole(title)}</Text>
      {sub ? <Text style={k.onColorSub}>{whole(sub)}</Text> : null}
      <Button testID="now-go" kind="soft" text={button} onPress={onPress} />
    </StarCard>
  );
}

/** The student's: his class when it is near, then the azkar of the hour, his wird, a prayer he has not recorded, and a contest open to him. */
export function StudentNow({ day, finished, wirds, circle, holidays, contests, nav }: { day: DayLog; finished: Finished; wirds: readonly TeacherWird[]; circle: CircleInfo | null | undefined; holidays: readonly Holiday[]; contests: readonly MyContest[]; nav: AcademyNav }) {
  const { t, f } = useUi();
  const { now, settings } = useApp();
  const today = dateKey(now);
  const n = A.next;
  const meet = circle ? nextMeet([circle], holidays, now) : null;
  if (meet?.circle.meet && meet.circle.time && (meet.on || meet.at.getTime() - now.getTime() < 30 * 60_000)) return <NowCard title={meet.circle.name} sub={meet.on ? n.on : n.today(clockAt(meet.circle.time, f))} button={A.manage.circles.enter} onPress={() => void Linking.openURL(meet.circle.meet).catch(() => undefined)} />;
  const times = computeDayTimes(dayOf(today), settings.location, settings.offsets, settings.method, settings.asr);
  for (const kind of ['m', 'e'] as const) {
    const w = azkarWindow(kind, times);
    const mark = day[kind === 'm' ? 'morning' : 'evening'];
    if (now >= w.start && now < w.end && mark !== 2 && !finished[kind]) return <NowCard title={kind === 'm' ? A.home.morning : A.home.evening} sub={n.until(f.clock(w.end))} button={mark === 1 ? A.home.more : A.home.begin} onPress={() => nav.openAzkar(kind)} />;
  }
  const wird = wirds.find((x) => x.state === 'open' && x.due <= today);
  if (wird) return <NowCard title={n.wird} sub={amountText(wird, f)} button={A.home.recite} onPress={() => nav.go({ at: 'send', kind: 'tasmee', ...(wird.book ? { book: wird.book } : { from: wird.from, to: wird.to }) })} />;
  const left = day.prayers.excused ? [] : PRAYER_IDS.filter((id) => now >= times[id] && !day.prayers[id]);
  if (left.length && answered(day.prayers) < 5) return <NowCard title={n.prayers} sub={left.map((id) => t.prayers[id]).join(A.comma)} button={n.record} onPress={() => nav.go({ at: 'prayers' })} />;
  const contest = byContest(contests).find((all) => all.every((x) => contestStage(x, today) === 'open'))?.[0];
  if (contest) return <NowCard title={contest.name} sub={A.contest.open} button={A.contest.enterNow} onPress={() => nav.go({ at: 'contest', id: contest.id })} />;
  return null;
}

/** The manager's: who waits to be let in, then a contest whose day has come. */
export function ManagerNow({ waiting, waitingText, contests, nav }: { waiting: number; waitingText: string; contests: readonly StaffContest[]; nav: AcademyNav }) {
  const { now } = useApp();
  if (waiting) return <NowCard title={waitingText} sub="" button={A.next.requests} onPress={() => nav.go({ at: 'pupils' })} />;
  const due = contests.find((x) => !x.done && x.entrants > 0 && x.test <= dateKey(now));
  return due ? <NowCard title={contestName(due)} sub={A.next.test} button={A.committee.marks} onPress={() => nav.go({ at: 'contest', id: due.id })} /> : null;
}
