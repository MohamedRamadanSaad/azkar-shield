/** The sheikh and the manager: who asks to join, the students, what waits to be heard, and the wird. */
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { SAHABA } from '../../data/sahaba';
import { ageOn, clockOf, type Circle, type CircleStudent, type SchoolYear } from '../../domain/academy';
import { isManager } from '../../domain/academyManage';
import type { Amount } from '../../domain/bookPart';
import { classDays, holidayOn, lostWhy } from '../../domain/academyFollow';
import { dateKey } from '../../domain/sessions';
import { addDaysToKey } from '../../domain/wird';
import { sahabiName, withRad } from '../../data/sahabaI18n';
import { academyText as A, MUTUN } from '../../i18n/academy';
import { useApp } from '../../state/AppState';
import { BottomSheet } from '../components/BottomSheet';
import { Icon } from '../components/Icon';
import { Segmented } from '../components/Segmented';
import { useBackStep } from '../backSteps';
import { useLibrary } from '../library/useLibrary';
import { useUi } from '../useUi';
import { PickSheet, SahabiStory } from './join';
import { openWhatsApp } from './whatsapp';
import { Asking, Avatar, Button, Card, Check, Chips, dayText, Field, Heading, Hint, HUES, Input, Numbers, Page, Pill, amountText, Row, styles as k, Tile, Wrong } from './kit';
import { amountBody, AmountPicker, goodAmount } from './parts';
import { pageStyles as p } from './sheets';
import { Report } from './safety';
import { academy, useAcademy, useAsk, useStaff, useWork } from './store';
import { circleWhen, MyCircles } from './circles';
import { byAge, byCircle, byGender, byJuz, Filtered, type FilterGroup } from './filter';
import { GuardianSheet } from './family';
import { NextClass } from './next';
import type { AcademyNav } from './views';

type Tab = 'look' | 'requests' | 'students' | 'tasmee' | 'questions';

export const useCircle = () => {
  const { now } = useApp();
  const staff = useStaff();
  return useAsk<Circle>('circle', { staff: staff.id, day: dateKey(now) });
};

export function CirclePage({ nav }: { nav: AcademyNav }) {
  const { f } = useUi();
  const { now } = useApp();
  const staff = useStaff();
  const today = dateKey(now);
  const { data, error, reload } = useCircle();
  const admin = isManager(staff);
  const tab = useAcademy().tab as Tab;
  const setTab = (t: Tab) => academy.set({ tab: t });
  useBackStep(tab !== 'look', () => setTab('look'));
  if (!data) return <Page testID="academy-circle"><Asking error={error} onRetry={reload} /></Page>;
  const tasmee = data.inbox.filter((x) => x.kind === 'tasmee');
  const questions = data.inbox.filter((x) => x.kind === 'question');
  const opened = data.students.filter((x) => x.openedToday).length;
  const nameOf = (id: string) => data.students.find((x) => x.id === id)?.name ?? '';
  const lost = data.students.filter((x) => lostWhy(x, today, now.getTime() / 1000).length).length;
  // The first of his circles to meet, so the row says when; a holiday says its name.
  const off = holidayOn(data.holidays ?? [], today);
  const meets = (data.circles ?? []).filter((x) => classDays(x.days, data.holidays ?? [], today, 1).length);
  const nextCircle = off ? A.follow.came.holiday(off.name) : meets.map((x) => circleWhen({ days: [], time: x.time }, f) ? `${x.name}${A.comma}${circleWhen({ days: [], time: x.time }, f)}` : x.name).slice(0, 2).join('\n') || undefined;
  const tabs: { value: Tab; label: string }[] = [
    { value: 'look', label: A.circle.look },
    { value: 'requests', label: data.requests.length ? `${A.circle.requests} ${f.num(data.requests.length)}` : A.circle.requests },
    { value: 'students', label: A.circle.students },
    { value: 'tasmee', label: tasmee.length ? `${A.circle.tasmee} ${f.num(tasmee.length)}` : A.circle.tasmee },
    { value: 'questions', label: questions.length ? `${A.circle.questions} ${f.num(questions.length)}` : A.circle.questions },
  ];
  const holds = (x: { birth: string; juz: number }) => {
    const age = ageOn(x.birth, today);
    return `${A.years(age, f.num(age))}${A.comma}${A.juz(x.juz, f.num(x.juz))}`;
  };
  type Pupil = Circle['requests'][number] | CircleStudent;
  const groups: FilterGroup<Pupil>[] = [byCircle(data.circles ?? [], (x) => x.circleId ?? ''), byGender(), byAge((x) => ageOn(x.birth, today)), byJuz((x) => x.juz)];
  const opens: FilterGroup<CircleStudent> = { id: 'open', label: A.more.filter.day, quick: true, options: [{ value: 'yes', label: A.more.filter.opened }, { value: 'no', label: A.more.filter.notOpened }], has: (x, v) => x.openedToday === (v === 'yes') };
  const sender = (x: { student: string }) => data.students.find((y) => y.id === x.student);
  const inbox = tab === 'tasmee' ? tasmee : questions;
  return (
    <Page testID="academy-circle">
      {tab === 'look' && !admin ? <NextClass data={data} nav={nav} reload={reload} onAll={() => setTab('students')} /> : null}
      <Chips testID="circle-tab" label={staff.circle || staff.academy} options={tabs} value={tab} onPick={setTab} />
      {error ? <Wrong>{A.error(error)}</Wrong> : null}
      {tab === 'look' ? (
        <>
          <Numbers items={[{ n: f.num(data.students.length), text: A.circle.all }, { n: f.num(opened), text: A.circle.opened }, { n: f.num(data.students.length - opened), text: A.circle.notOpened }]} />
          <Card>
            {data.requests.length ? <Row testID="look-requests" lead={<Tile icon="userCheck" hue={HUES.amber} />} title={A.circle.requests} end={<Pill hue={HUES.amber} text={f.num(data.requests.length)} />} onPress={() => setTab('requests')} /> : null}
            {tasmee.length ? <Row testID="look-tasmee" lead={<Tile icon="mic" hue={HUES.green} />} title={A.circle.tasmee} end={<Pill text={f.num(tasmee.length)} />} onPress={() => setTab('tasmee')} /> : null}
            {questions.length ? <Row testID="look-questions" lead={<Tile icon="ask" hue={HUES.blue} />} title={A.circle.questions} end={<Pill hue={HUES.blue} text={f.num(questions.length)} />} onPress={() => setTab('questions')} /> : null}
            <Row testID="look-attendance" lead={<Tile icon="userCheck" hue={HUES.green} />} title={A.follow.came.title} sub={nextCircle} onPress={() => nav.go({ at: 'attendance' })} />
            {lost ? <Row testID="look-lost" lead={<Tile icon="careHeart" hue={HUES.red} />} title={A.follow.lost.title} end={<Pill hue={HUES.red} text={f.num(lost)} />} onPress={() => nav.go({ at: 'lost' })} /> : null}
            <Row testID="look-news" lead={<Tile icon="broadcast" hue={HUES.violet} />} title={A.follow.news.title} onPress={() => nav.go({ at: 'news' })} />
            <Row testID="look-exams" lead={<Tile icon="school" hue={HUES.violet} />} title={A.shine.exams.title} onPress={() => nav.go({ at: 'exams' })} />
            <Row testID="look-report" lead={<Tile icon="stats" hue={HUES.green} />} title={A.shine.report.title} onPress={() => nav.go({ at: 'report' })} />
            <Row testID="look-table" lead={<Tile icon="calendar" hue={HUES.blue} />} title={A.follow.table.title} onPress={() => nav.go({ at: 'table' })} />
            <Row testID="look-contests" lead={<Tile icon="trophy" hue={HUES.violet} />} title={A.circle.contests} sub={A.circle.contestsHint} onPress={() => nav.go({ at: 'contests' })} />
            <Row last testID="academy-account-row" lead={<Tile icon="userCircle" hue={HUES.blue} />} title={A.home.account} sub={staff.name} onPress={() => nav.go({ at: 'account' })} />
          </Card>
          {admin ? null : <MyCircles circles={data.circles ?? []} academy={staff.academy} />}
          {admin ? (
            <>
              <Heading>{A.circle.teachers}</Heading>
              <Card>
                {data.teachers.map((x, i) => {
                  const n = data.students.filter((s) => s.teacherId === x.id).length;
                  const waits = data.inbox.filter((b) => data.students.find((s) => s.id === b.student)?.teacherId === x.id).length;
                  return <Row key={x.id} last={i === data.teachers.length - 1} lead={<Avatar name={x.name} />} title={x.name} sub={n ? `${x.circle}${A.comma}${A.students(n, f.num(n))}` : x.circle} end={waits ? <Pill hue={HUES.amber} text={f.num(waits)} /> : undefined} />;
                })}
              </Card>
            </>
          ) : null}
        </>
      ) : null}
      {tab === 'requests' ? (
        data.requests.length ? (
          <Filtered key="requests" id="requests" items={data.requests} nameOf={(x) => x.name} groups={groups}>{(some) => <Card>
            {some.map((x, i) => <Row key={x.id} testID={`request-${x.id}`} last={i === some.length - 1} lead={<Avatar name={x.name} id={x.id} photo={x.photo} />} title={x.name} sub={holds(x)} end={<Pill hue={HUES.amber} text={A.circle.fresh} />} onPress={() => nav.go({ at: 'request', id: x.id })} />)}
          </Card>}</Filtered>
        ) : <Hint center>{A.circle.noRequests}</Hint>
      ) : null}
      {tab === 'students' ? (
        data.students.length ? (
          <Filtered key="students" id="students" items={data.students} nameOf={(x) => x.name} groups={[opens, ...groups]}>{(some) => <Card>
            {some.map((x, i) => <Row key={x.id} testID={`student-${x.id}`} last={i === some.length - 1} lead={<Avatar name={x.name} id={x.id} photo={x.photo} />} title={x.name} sub={`${x.lastWird ? A.circle.lastWird(amountText(x.lastWird, f)) : A.circle.noWird}\n${A.circle.azkar(f.num(x.azkarDays))}`} end={<Pill text={A.circle.setWird} />} onPress={() => nav.go({ at: 'wird', id: x.id })} />)}
          </Card>}</Filtered>
        ) : <Hint center>{A.circle.noStudents}</Hint>
      ) : null}
      {tab === 'tasmee' || tab === 'questions' ? (
        inbox.length ? (
          <Filtered key={tab} id={tab} items={inbox} nameOf={(x) => nameOf(x.student)} groups={[
            byCircle<(typeof inbox)[number]>(data.circles ?? [], (x) => sender(x)?.circleId ?? ''),
            { ...byGender<{ gender: string }>(), has: (x, v) => sender(x)?.gender === v },
          ]}>{(some) => <Card>
            {some.map((x, i, all) => <Row key={x.id} testID={`inbox-${x.id}`} last={i === all.length - 1} lead={<Avatar name={nameOf(x.student)} />} title={nameOf(x.student)} sub={x.kind === 'tasmee' ? amountText(x, f) : x.body} end={x.kind === 'tasmee' ? <Pill text={f.num(clockOf(x.secs))} /> : undefined} onPress={() => nav.go({ at: 'review', id: x.id })} />)}
          </Card>}</Filtered>
        ) : <Hint center>{tab === 'tasmee' ? A.circle.noTasmee : A.circle.noQuestions}</Hint>
      ) : null}
    </Page>
  );
}

export function RequestPage({ id, nav }: { id: string; nav: AcademyNav }) {
  const { tokens: c, rtl, f, lang } = useUi();
  const { now } = useApp();
  const { api } = useAcademy();
  const staff = useStaff();
  const { data, error, reload } = useCircle();
  const [teacher, setTeacher] = useState<string | null>(null);
  const [sheet, setSheet] = useState<'teacher' | 'no' | 'sahabi' | null>(null);
  const [reason, setReason] = useState('');
  const { busy, error: failed, run } = useWork();
  if (!data) return <Page testID="academy-request"><Asking error={error} onRetry={reload} /></Page>;
  const x = data.requests.find((r) => r.id === id);
  if (!x) return <Page testID="academy-request"><Hint center>{A.request.gone}</Hint></Page>;
  const age = ageOn(x.birth, dateKey(now));
  const into = data.teachers.find((t) => t.id === (teacher ?? x.teacherId));
  const sahabi = SAHABA.find((s) => s.name === x.sahabi) ?? null;
  const answer = (yes: boolean) =>
    void run(async () => {
      await api.send('POST', `requests/${id}`, { answer: yes ? 'accept' : 'decline', reason: reason.trim(), ...(teacher ? { teacher } : {}) });
      setSheet(null);
      nav.back();
    });
  const fact = (label: string, value: string, last = false) => (
    <View key={label} style={[p.scoreHead, { minHeight: 42, paddingVertical: 8 }, !last && { borderBottomWidth: 1, borderBottomColor: c.line }]}>
      <Text style={[k.rowSub, { color: c.muted, alignSelf: 'center' }]}>{label}</Text>
      <Text style={[k.rowTitle, { color: c.ink, flexShrink: 1, alignSelf: 'center' }]}>{value}</Text>
    </View>
  );
  return (
    <Page
      testID="academy-request"
      footer={
        <>
          {failed ? <Wrong>{A.error(failed)}</Wrong> : null}
          <View style={k.buttons}>
            <Button testID="request-accept" flex text={A.request.accept} busy={busy && sheet === null} onPress={() => answer(true)} />
            <Button testID="request-decline" flex kind="danger" text={A.request.decline} disabled={busy} onPress={() => setSheet('no')} />
          </View>
        </>
      }
    >
      <Card>
        <View style={k.gap}>
          <Row last testID="request-who" lead={<Avatar name={x.name} />} title={x.name} sub={sahabi ? A.request.example(withRad(sahabiName(sahabi.name, lang), A.sahaba.rad(sahabi.woman), lang)) : undefined} onPress={sahabi ? () => setSheet('sahabi') : undefined} />
          <View style={[p.line, p.small, { backgroundColor: c.accentSoft, borderColor: 'transparent', justifyContent: 'flex-start' }]}>
            <Icon name="userCheck" size={20} color={c.ink} />
            <Text testID="request-phone-latin" maxFontSizeMultiplier={1.15} style={[k.words, p.latin, { color: c.ink, fontSize: 15 }]}>{`+${x.phone}`}</Text>
            <Text style={[k.pillText, { color: c.ink }]}>{A.request.checked}</Text>
          </View>
        </View>
      </Card>
      {x.message ? (
        <Field label={A.request.message}>
          <Card><Text testID="request-message" selectable style={[k.rowTitle, { color: c.ink, paddingVertical: 8 }]}>{x.message}</Text></Card>
        </Field>
      ) : null}
      <Report kind="student" id={x.id} name={x.name} />
      {x.contact ? <Button testID="request-write" kind="soft" icon="whatsapp" text={A.manage.students.write} onPress={() => openWhatsApp(x.contact!, '')} /> : null}
      <Card>
        {fact(A.request.age, A.years(age, f.num(age)))}
        {x.grade ? fact(A.request.grade, A.join.grades[x.grade as SchoolYear] ?? '') : null}
        {fact(A.request.holds, A.juz(x.juz, f.num(x.juz)))}
        {fact(A.request.mutun, x.mutun.map((m) => A.join.matn[(MUTUN as readonly string[]).indexOf(m)] ?? m).join(A.comma) || A.request.noMutun, !x.guardian)}
        {x.guardian ? fact(A.request.guardian, A.request.agreed(x.guardian), true) : null}
      </Card>
      {isManager(staff) ? (
        <>
          <Heading>{A.request.circle}</Heading>
          <Card><Row last testID="request-circle" lead={<Tile icon="users" hue={HUES.blue} />} title={into?.circle || into?.name || ''} sub={into?.name} end={<Pill text={A.join.change} />} onPress={() => setSheet('teacher')} /></Card>
        </>
      ) : null}
      <PickSheet testID="request-teacher" visible={sheet === 'teacher'} onClose={() => setSheet(null)} title={A.request.circle} options={data.teachers.filter((t) => !t.students || t.students === x.gender).map((t) => ({ value: t.id, label: t.name, sub: t.circle }))} value={into?.id ?? ''} onPick={setTeacher} />
      <BottomSheet visible={sheet === 'sahabi'} onClose={() => setSheet(null)} background={c.bg} rtl={rtl} testID="request-sahabi">{sahabi ? <SahabiStory x={sahabi} /> : null}</BottomSheet>
      <BottomSheet visible={sheet === 'no'} onClose={() => setSheet(null)} background={c.bg} rtl={rtl} testID="request-no">
        <Field label={A.request.reason}><Input testID="request-reason" multiline value={reason} onChangeText={setReason} maxLength={300} accessibilityLabel={A.request.reason} /></Field>
        {failed ? <Wrong>{A.error(failed)}</Wrong> : null}
        <Button testID="request-decline-yes" kind="danger" busy={busy} text={A.request.declineYes} onPress={() => answer(false)} />
        <Button testID="request-decline-no" kind="soft" text={A.cancel} onPress={() => setSheet(null)} />
      </BottomSheet>
    </Page>
  );
}

/** Opens on the last wird, so the sheikh moves on from it; else on al-Naba. */
function startAmount(x: CircleStudent | undefined): Amount {
  const last = x?.lastWird;
  const naba = { from: [78, 1], to: [78, 40] } as const;
  return !last ? naba : last.book ? { ...naba, book: last.book } : { from: last.from, to: last.to };
}

/** A day on its own button starts with a capital: «lundi» is a word inside a sentence. */
const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export function SetWird({ id, nav }: { id: string; nav: AcademyNav }) {
  const { data, error, reload } = useCircle();
  if (!data) return <Page testID="academy-wird"><Asking error={error} onRetry={reload} /></Page>;
  const student = data.students.find((x) => x.id === id);
  return student ? <WirdForm student={student} all={data.students} nav={nav} reload={reload} /> : <Page testID="academy-wird"><Hint center>{A.circle.noStudents}</Hint></Page>;
}

function WirdForm({ student, all, nav, reload }: { student: CircleStudent; all: readonly CircleStudent[]; nav: AcademyNav; reload: () => Promise<void> }) {
  const [guardian, setGuardian] = useState(false);
  const { tokens: c, rtl, f } = useUi();
  const { now } = useApp();
  const { api } = useAcademy();
  const today = dateKey(now);
  const [kind, setKind] = useState<'new' | 'review'>('new');
  const [amount, setAmount] = useState(() => startAmount(student));
  const { books } = useLibrary();
  const [due, setDue] = useState(addDaysToKey(today, 1));
  const [weekly, setWeekly] = useState<'once' | 'weekly'>('once');
  const [others, setOthers] = useState<readonly string[]>([]);
  const [open, setOpen] = useState(false);
  const { busy, error, run } = useWork();
  const good = goodAmount(amount, books);
  const colors = { track: c.cardAlt, active: c.accent, activeInk: c.onAccent, ink: c.ink };
  return (
    <Page
      testID="academy-wird"
      footer={
        <>
          {error ? <Wrong>{A.error(error)}</Wrong> : null}
          <Button testID="wird-send" text={A.wird.send} busy={busy} disabled={!good} onPress={() => void run(async () => {
            await api.send('POST', 'wirds', { students: [student.id, ...others], kind, ...amountBody(amount), due, weeks: weekly === 'weekly' ? 4 : 1 });
            nav.back();
          })} />
        </>
      }
    >
      <Card>
        <Row lead={<Avatar name={student.name} />} title={student.name} sub={student.lastWird ? A.circle.lastWird(amountText(student.lastWird, f)) : A.circle.noWird} />
        <Row testID="wird-plan" lead={<Tile icon="calendar" hue={HUES.green} />} title={A.follow.plan.title} sub={A.follow.plan.row} onPress={() => nav.go({ at: 'plan', id: student.id })} />
        <Row last testID="wird-guardian" lead={<Tile icon="careHeart" hue={HUES.violet} />} title={A.follow.guardian.title} sub={student.guardianPhone ? `\u2066+${student.guardianPhone}\u2069` : A.follow.guardian.noneStaff} onPress={() => setGuardian(true)} />
      </Card>
      <GuardianSheet key={String(guardian)} student={student.id} phone={student.guardianPhone ?? ''} visible={guardian} onClose={() => setGuardian(false)} onSaved={reload} />
      <Heading>{A.wird.kind}</Heading>
      <Segmented testID="wird-kind" fill label={A.wird.kind} options={[{ value: 'new', label: A.home.new }, { value: 'review', label: A.home.review }]} value={kind} onChange={setKind} colors={colors} />
      <AmountPicker value={amount} onChange={setAmount} />
      {good || amount.book ? null : <Wrong>{A.wird.bad}</Wrong>}
      <Heading>{A.wird.when}</Heading>
      <Chips testID="wird-due" label={A.wird.when} options={Array.from({ length: 7 }, (_, i) => addDaysToKey(today, i)).map((d) => ({ value: d, label: capital(dayText(d, today, f)) }))} value={due} onPick={setDue} />
      <Heading>{A.wird.repeat}</Heading>
      <Segmented testID="wird-weekly" fill label={A.wird.repeat} options={[{ value: 'once', label: A.wird.once }, { value: 'weekly', label: A.wird.weekly }]} value={weekly} onChange={setWeekly} colors={colors} />
      {all.length > 1 ? <Card><Row last testID="wird-others" lead={<Tile icon="users" hue={HUES.blue} />} title={A.wird.others} sub={others.length ? A.wird.othersPicked(A.students(others.length, f.num(others.length))) : undefined} onPress={() => setOpen(true)} /></Card> : null}
      <BottomSheet visible={open} onClose={() => setOpen(false)} background={c.bg} rtl={rtl} maxHeight="80%" testID="others-sheet">
        <Text style={[k.sheetTitle, { color: c.ink }]}>{A.wird.others}</Text>
        <Page testID="others-list">
          <Card>
            {all.filter((x) => x.id !== student.id).map((x, i, list) => (
              <Pressable key={x.id} testID={`other-${x.id}`} accessibilityRole="checkbox" accessibilityState={{ checked: others.includes(x.id) }} accessibilityLabel={x.name} onPress={() => setOthers(others.includes(x.id) ? others.filter((y) => y !== x.id) : [...others, x.id])}>
                <Row last={i === list.length - 1} lead={<Avatar name={x.name} />} title={x.name} end={<Check on={others.includes(x.id)} />} />
              </Pressable>
            ))}
          </Card>
        </Page>
        <Button testID="others-done" text={A.done} onPress={() => setOpen(false)} />
      </BottomSheet>
    </Page>
  );
}
