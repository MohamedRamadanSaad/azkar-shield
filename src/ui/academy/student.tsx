/** The student: his day (board «أ», the wird first), the extra dhikr, the prayers, his marks and the contest. */
import { useEffect, useState } from 'react';
import { Linking, Pressable, Text, View } from 'react-native';
import { ageOn, answered, byContest, contestName, contestStage, EMPTY_FORM, HAS_SUNNAH, PRAYER_IDS, type DayLog, type JoinForm, type OwnStudent, type PrayerAnswer, type Prayers, type StudentHome, type TeacherWird } from '../../domain/academy';
import { classDays, classesOf, holidayOn } from '../../domain/academyFollow';
import { computeDayTimes } from '../../domain/prayerTimes';
import { dateKey } from '../../domain/sessions';
import { addDaysToKey, ayahIndex } from '../../domain/wird';
import { academyText as A } from '../../i18n/academy';
import { zikrCountHaptic } from '../../services/haptics';
import { useApp } from '../../state/AppState';
import { Icon } from '../components/Icon';
import { SwitchRow } from '../components/SettingsKit';
import { useUi } from '../useUi';
import { MeButton } from './account';
import { circleWhen, clockAt } from './circles';
import { AzkarRows, ContestCard } from './contest';
import { RateCard } from './rate';
import { fresher, useAzkarDay } from './daySync';
import { ExamCard, HonorCard } from './exams';
import { CameCard, ChildrenCard, GuardianSheet, refreshMe } from './family';
import { AcademyCard, AcademyMark } from './look';
import { Asking, Button, Card, Check, dayOf, dayText, GREEN, Heading, Hint, HUES, NAVY, Page, Pill, amountText, Row, StarCard, styles as k, Tile, Wrong, whole } from './kit';
import { pageStyles as p } from './sheets';
import { academy, useAcademy, useAsk, useStudent, useWork } from './store';
import { StudentNow } from './next';
import type { AcademyNav } from './views';

function WirdCard({ wird, today, nav, onDone }: { wird: TeacherWird; today: string; nav: AcademyNav; onDone: () => void }) {
  const { f } = useUi();
  const { api } = useAcademy();
  const { busy, run } = useWork();
  const fresh = wird.kind === 'new';
  const color = fresh ? NAVY : GREEN;
  const done = wird.state === 'done';
  return (
    <StarCard color={color} testID={`wird-${wird.id}`}>
      <View style={p.line}>
        <Icon name={wird.book || fresh ? 'book' : 'repeat'} size={26} color="#FFFFFF" />
        <View style={k.words}>
          <Text style={k.onColor}>{whole(fresh ? A.home.new : A.home.review)}</Text>
          <Text style={k.onColorSub}>{whole(amountText(wird, f))}</Text>
        </View>
        <Text maxFontSizeMultiplier={1} style={p.duePill}>{fresh ? A.home.due(dayText(wird.due, today, f)) : dayText(wird.due, today, f)}</Text>
      </View>
      {done ? (
        <Text style={k.onColorSub}>{whole(A.home.finished)}</Text>
      ) : (
        <View style={k.buttons}>
          <Pressable testID={`wird-open-${wird.id}`} accessibilityRole="button" onPress={() => (wird.book ? nav.go({ at: 'part', part: wird.book, wird: wird.id }) : nav.openMushaf(ayahIndex(...wird.from)))} style={({ pressed }) => [p.wirdButton, pressed && k.pressed]}>
            <Text style={[p.wirdButtonText, { color }]}>{whole(wird.book ? A.parts.see : fresh ? A.home.openNew : A.home.openReview)}</Text>
          </Pressable>
          <Pressable
            testID={`wird-done-${wird.id}`}
            accessibilityRole="button"
            disabled={busy}
            onPress={() => void run(async () => {
              await api.send('POST', `wirds/${wird.id}`);
              onDone();
            })}
            style={({ pressed }) => [p.wirdButton, p.wirdButtonSoft, (pressed || busy) && k.pressed]}
          >
            <Text style={[p.wirdButtonText, { color: '#FFFFFF' }]}>{whole(A.home.finish)}</Text>
          </Pressable>
        </View>
      )}
    </StarCard>
  );
}

export function StudentPage({ student, nav }: { student: OwnStudent; nav: AcademyNav }) {
  const { tokens: c, f } = useUi();
  const { now, settings, updateSettings } = useApp();
  const { me } = useAcademy();
  const today = dateKey(now);
  const [guardian, setGuardian] = useState(false);
  const circle = student.circle;
  const { data, error, reload } = useAsk<StudentHome>('home', { student: student.id, day: today });
  const { today: mine, finished } = useAzkarDay(student.id);
  // The phone keeps the circles' times and holidays, to remind him with no network.
  const { classes } = settings;
  const off = data?.holidays;
  useEffect(() => {
    if (!off) return;
    const list = classesOf((me?.students ?? []).filter((x) => x.state === 'accepted'), student.academyId, off, classes.list);
    if (JSON.stringify(list) !== JSON.stringify(classes.list)) updateSettings((s) => ({ ...s, classes: { ...s.classes, list } }));
  }, [off, me, student.academyId, classes.list, updateSettings]);
  if (!data) return <Page testID="academy-home"><Asking error={error} onRetry={reload} /></Page>;
  const wirds = [...data.wirds].sort((a, b) => Number(a.state === 'done') - Number(b.state === 'done') || a.due.localeCompare(b.due) || (a.kind === 'new' ? -1 : 1)).slice(0, 4);
  const live = fresher(data.day, mine);
  const said = data.day.prayers.excused ? null : answered(data.day.prayers);
  // A server older than the contests says nothing of them.
  const contests = data.contests ?? [];
  const joined = contests.filter((x) => ['joined', 'waiting'].includes(contestStage(x, today)));
  const open = byContest(contests).filter((all) => all.every((x) => contestStage(x, today) === 'open')).length;
  // Today's circle counts until it begins.
  const clock = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  const nextDay = circle ? classDays(circle.days, data.holidays ?? [], today).find((d) => d > today || !circle.time || circle.time > clock) : undefined;
  const holiday = holidayOn(data.holidays ?? [], today);
  const passed = data.exams?.filter((x) => x.state === 'passed').length ?? 0;
  const unread = data.news?.filter((x) => !x.seen).length ?? 0;
  return (
    <Page testID="academy-home">
      <AcademyCard look={student.look} testID="academy-card">
        <View style={p.line}>
          <AcademyMark id={student.academyId} look={student.look} name={student.academy} />
          <View style={k.words}>
            <Text style={k.onColor}>{whole(student.academy)}</Text>
            <Text style={k.onColorSub}>{whole(A.home.teacher(student.teacher))}</Text>
          </View>
          <MeButton nav={nav} />
        </View>
      </AcademyCard>
      <StudentNow day={live} finished={finished} wirds={wirds} circle={circle} holidays={data.holidays ?? []} contests={contests} nav={nav} />
      {circle ? (
        <Card testID="my-circle">
          <Row last lead={<Tile icon="users" hue={HUES.green} />} title={circle.name} sub={circleWhen(circle, f) || undefined} end={circle.meet ? undefined : <Pill text={A.manage.circles.ways[circle.way]} />} />
          {circle.meet ? <Button testID="my-circle-enter" icon="external" kind="soft" text={A.manage.circles.enter} onPress={() => void Linking.openURL(circle.meet).catch(() => undefined)} /> : null}
          {data.holidays && nextDay ? <Hint testID="next-circle">{A.follow.table.next(`${dayText(nextDay, today, f)}${circle.time ? `${A.comma}${clockAt(circle.time, f)}` : ''}`)}</Hint> : null}
          {holiday ? <Hint>{`${A.follow.came.holiday(holiday.name)}${A.comma}${A.follow.table.span(f.dayMonth(dayOf(holiday.from)), f.dayMonth(dayOf(holiday.to)))}`}</Hint> : null}
          {data.holidays && circle.time ? <SwitchRow tokens={c} last testID="class-remind" title={A.follow.table.remind} hint={A.follow.table.remindHint} value={classes.on} onChange={(on) => updateSettings((s) => ({ ...s, classes: { ...s.classes, on } }))} /> : null}
        </Card>
      ) : null}
      {data.news?.length ? (
        <Card>
          <Row last testID="academy-news-row" lead={<Tile icon="broadcast" hue={HUES.violet} />} title={A.follow.news.title} sub={unread ? A.follow.news.fresh(unread, f.num(unread)) : data.news[0].title} end={unread ? <Pill hue={HUES.amber} text={f.num(unread)} /> : undefined} onPress={() => nav.go({ at: 'news' })} />
        </Card>
      ) : null}
      {/* His request was light: his year, what he holds and his example come now that he is in. */}
      {student.sahabi ? null : (
        <Card>
          <Row last testID="my-card" lead={<Tile icon="star" hue={HUES.amber} />} title={A.manage.join.cardTitle} sub={A.manage.join.cardHint} onPress={() => {
            academy.set({ form: { ...EMPTY_FORM, gender: student.gender, grade: student.grade as JoinForm['grade'], juz: student.juz || null, mutun: student.mutun } });
            nav.go({ at: 'join2' });
          }} />
        </Card>
      )}
      {wirds.length ? wirds.map((w) => <WirdCard key={w.id} wird={w} today={today} nav={nav} onDone={() => void reload()} />) : (
        <Card testID="academy-no-wird"><Row last lead={<Tile icon="book" hue={HUES.blue} />} title={A.home.noWird} sub={A.home.noWirdHint} /></Card>
      )}
      <View style={k.buttons}>
        <Button testID="academy-recite" flex kind="soft" icon="mic" text={A.home.recite} onPress={() => { const w = wirds.find((x) => x.state === 'open'); nav.go({ at: 'send', kind: 'tasmee', ...(w?.book ? { book: w.book } : { from: w?.from, to: w?.to }) }); }} />
        <Button testID="academy-ask" flex kind="soft" icon="ask" text={A.home.ask} onPress={() => nav.go({ at: 'send', kind: 'question' })} />
      </View>
      <ExamCard exams={data.exams ?? []} />
      {joined.map((x) => <ContestCard key={x.id} contest={x} today={today} onPress={() => nav.go({ at: 'contest', id: x.id })} />)}
      <Card>
        <Row last testID="academy-contests-row" lead={<Tile icon="trophy" hue={HUES.amber} />} title={A.home.contests} sub={open ? A.home.openContests(open, f.num(open)) : joined.map(contestName).join(A.comma) || A.home.noContests} end={open ? <Pill hue={HUES.amber} text={f.num(open)} /> : undefined} onPress={() => nav.go({ at: 'contests' })} />
      </Card>
      <Heading>{A.home.tasks}</Heading>
      <Card>
        <AzkarRows day={live} finished={finished} nav={nav} />
        <Row testID="academy-prayers-row" lead={<Tile icon="mosque" hue={HUES.green} />} title={A.home.prayers} sub={said === null ? A.home.excused : !said ? A.home.unanswered : A.home.answered(f.num(said), f.num(5))} end={said === 5 || said === null ? <Check /> : <Pill text={`${f.num(said)}/${f.num(5)}`} />} onPress={() => nav.go({ at: 'prayers' })} />
        <Row testID="academy-dhikr-row" last lead={<Tile icon="repeat" hue={HUES.blue} />} title={A.home.dhikr} sub={A.home.dhikrHint} end={<Pill hue={HUES.blue} text={f.num(live.dhikr)} />} onPress={() => nav.go({ at: 'dhikr' })} />
      </Card>
      <Card>
        <Row testID="academy-replies-row" lead={<Tile icon="headphones" hue={HUES.violet} />} title={A.home.replies} sub={data.replies ? A.home.newReplies(data.replies, f.num(data.replies)) : A.home.noReplies} end={data.replies ? <Pill hue={HUES.amber} text={f.num(data.replies)} /> : undefined} onPress={() => nav.go({ at: 'replies' })} />
        {data.exams ? <Row testID="academy-certs-row" lead={<Tile icon="school" hue={HUES.green} />} title={A.shine.cert.title} sub={passed ? A.shine.cert.some(passed, f.num(passed)) : A.shine.cert.none} onPress={() => nav.go({ at: 'certs' })} /> : null}
        {data.came ? <Row testID="academy-guardian-row" lead={<Tile icon="careHeart" hue={HUES.red} />} title={A.follow.guardian.title} sub={student.guardianPhone ? `\u2066+${student.guardianPhone}\u2069` : A.follow.guardian.none} onPress={() => setGuardian(true)} /> : null}
        <Row testID="academy-account-row" last lead={<Tile icon="userCircle" hue={HUES.blue} />} title={A.home.account} sub={A.home.accountHint} onPress={() => nav.go({ at: 'account' })} />
      </Card>
      {data.came?.days.length ? <CameCard title={A.follow.came.mine} came={data.came} gender={student.gender} /> : null}
      <HonorCard rows={data.honor ?? []} />
      <ChildrenCard nav={nav} />
      <RateCard student={student} />
      <GuardianSheet key={String(guardian)} student={student.id} phone={student.guardianPhone ?? ''} visible={guardian} onClose={() => setGuardian(false)} onSaved={refreshMe} />
      {error ? <Text style={[k.wrong, { color: c.muted }]}>{A.error(error)}</Text> : null}
    </Page>
  );
}

export function Dhikr() {
  const { tokens: c, f } = useUi();
  const { addExtra } = useApp();
  const student = useStudent();
  const { today } = useAzkarDay(student.id);
  return (
    <Page testID="academy-dhikr">
      <Card><Text testID="dhikr-zikr-text" style={[p.dhikrText, { color: c.ink }]}>{A.dhikr.text}</Text>{A.dhikr.meaning ? <Hint center testID="dhikr-meaning">{A.dhikr.meaning}</Hint> : null}</Card>
      <Pressable
        testID="dhikr-tap"
        accessibilityRole="button"
        accessibilityLabel={`${A.dhikr.tap}${A.comma}${A.dhikr.today} ${f.num(today.dhikr)}`}
        onPress={() => {
          zikrCountHaptic();
          addExtra();
        }}
        style={({ pressed }) => [p.dhikrTap, { backgroundColor: c.accent }, pressed && { transform: [{ scale: 0.97 }] }]}
      >
        <Text testID="dhikr-count" maxFontSizeMultiplier={1.2} style={[p.dhikrN, { color: c.onAccent }]}>{f.num(today.dhikr)}</Text>
      </Pressable>
      <Hint center>{A.dhikr.tap}</Hint>
      <Hint center>{A.dhikr.note}</Hint>
    </Page>
  );
}

export function PrayersPage() {
  const { t, tokens: c, f } = useUi();
  const { now, settings } = useApp();
  const { api } = useAcademy();
  const student = useStudent();
  const today = dateKey(now);
  const from = addDaysToKey(today, -6);
  const girl = student.gender === 'f';
  const [day, setDay] = useState(today);
  const { data, error, reload } = useAsk<{ days: DayLog[] }>('days', { student: student.id, from, to: today });
  // What he just pressed shows at once; the server's word follows.
  const [local, setLocal] = useState<Record<string, Prayers>>({});
  const { error: failed, run } = useWork();
  if (!data) return <Page testID="academy-prayers"><Asking error={error} onRetry={reload} /></Page>;
  const prayers = local[day] ?? data.days.find((d) => d.day === day)?.prayers ?? {};
  const times = computeDayTimes(dayOf(day), settings.location, settings.offsets, settings.method, settings.asr);
  const save = (next: Prayers) => {
    setLocal((x) => ({ ...x, [day]: next }));
    void run(async () => {
      await api.send('PUT', 'days', { student: student.id, day, prayers: next });
      await reload();
    });
  };
  const drop = (id: (typeof PRAYER_IDS)[number]) => {
    const { [id]: _gone, ...rest } = prayers;
    save(rest);
  };
  const option = (on: boolean, text: string, press: () => void, id: string, tick = false) => (
    <Pressable key={id} testID={id} accessibilityRole={tick ? 'checkbox' : 'radio'} accessibilityState={tick ? { checked: on } : { selected: on }} accessibilityLabel={text} onPress={press} style={[p.small, p.choice, on ? { backgroundColor: c.accent, borderColor: c.accent } : { backgroundColor: c.cardAlt, borderColor: c.line }]}>
      {tick && on ? <Icon name="check" size={14} color={c.onAccent} strokeWidth={2.6} /> : null}
      <Text style={[p.smallText, { color: on ? c.onAccent : c.ink }]}>{whole(text)}</Text>
    </Pressable>
  );
  return (
    <Page testID="academy-prayers">
      <View style={[p.three, { gap: 3 }]}>
        {Array.from({ length: 7 }, (_, i) => addDaysToKey(from, i)).map((d) => (
          <Pressable key={d} testID={`prayers-day-${d}`} accessibilityRole="radio" accessibilityState={{ selected: d === day }} accessibilityLabel={f.gregorian(dayOf(d))} onPress={() => setDay(d)} style={[p.small, p.third, { paddingHorizontal: 2, backgroundColor: d === day ? c.accent : c.card, borderColor: d === day ? c.accent : c.line }]}>
            <Text maxFontSizeMultiplier={1.2} style={[p.smallText, { color: d === day ? c.onAccent : c.ink }]}>{f.num(dayOf(d).getDate())}</Text>
          </Pressable>
        ))}
      </View>
      {prayers.excused ? null : (
        <Card>
          {PRAYER_IDS.map((id, i) => {
            const a = prayers[id];
            const sunnah = !!a?.endsWith('+');
            const set = (place: 'm' | 'h', plus: boolean) => save({ ...prayers, [id]: `${place}${plus ? '+' : ''}` as PrayerAnswer });
            const come = now.getTime() >= times[id].getTime();
            return (
              <View key={id} style={[p.prayer, i < 4 && { borderBottomWidth: 1, borderBottomColor: c.line }]}>
                <Text maxFontSizeMultiplier={1} style={[p.prayerName, { color: c.ink }]}>{t.prayers[id]}</Text>
                {come ? (
                  <View style={p.prayerChoices}>
                    {girl ? null : option(a?.[0] === 'm', A.prayers.mosque, () => set('m', sunnah), `prayer-${id}-m`)}
                    {/* A girl's prayer at home is the best of hers: she is not asked where. */}
                    {option(a?.[0] === 'h', girl ? A.prayers.prayed : A.prayers.home, () => (girl && a ? drop(id) : set('h', sunnah)), `prayer-${id}-h`, girl)}
                    {HAS_SUNNAH[id] && a ? option(sunnah, A.prayers.sunnah, () => set(a[0] as 'm' | 'h', !sunnah), `prayer-${id}-s`, true) : null}
                  </View>
                ) : (
                  <Text style={[k.rowSub, { color: c.muted, flex: 1, alignSelf: 'center' }]}>{whole(A.prayers.later)}</Text>
                )}
              </View>
            );
          })}
        </Card>
      )}
      {girl ? <Card>
        <Row last testID="prayers-excused" lead={<Tile icon="careHeart" hue={HUES.violet} />} title={A.prayers.excused} sub={A.prayers.excusedHint} end={<Check on={!!prayers.excused} />} onPress={() => save(prayers.excused ? {} : { excused: true })} />
      </Card> : null}
      {failed ? <Wrong>{A.error(failed)}</Wrong> : null}
      <Hint>{A.prayers.note}</Hint>
      {/* Who presses cannot be known, so a young one answers beside his guardian. */}
      {ageOn(student.birth, today) < 12 ? <Hint testID="prayers-guardian">{A.prayers.guardian}</Hint> : null}
    </Page>
  );
}
