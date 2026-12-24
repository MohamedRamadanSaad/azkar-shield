/** The sheikh and the manager: who asks to join, the students, what waits to be heard, the wird and the marks. */
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { SAHABA } from '../../data/sahaba';
import { ageOn, clockOf, EXTRA_MAX, HIFZ_MAX, totalOf, validRange, type Ayah, type Circle, type CircleStudent, type ResultRow, type SchoolYear, type StaffPlace } from '../../domain/academy';
import { toWesternDigits } from '../../domain/arabic';
import { dateKey } from '../../domain/sessions';
import { addDaysToKey } from '../../domain/wird';
import { inLangDigits } from '../../i18n/format';
import { sahabiName, withRad } from '../../data/sahabaI18n';
import { academyText as A, MUTUN } from '../../i18n/academy';
import { useApp } from '../../state/AppState';
import { BottomSheet } from '../components/BottomSheet';
import { Icon } from '../components/Icon';
import { Segmented } from '../components/Segmented';
import { useBackStep } from '../backSteps';
import { useUi } from '../useUi';
import { PickSheet, SahabiStory } from './join';
import { Asking, Avatar, Button, Card, Check, Chips, dayText, Field, Heading, Hint, HUES, Input, Numbers, Page, Pill, rangeText, Row, SheetBody, styles as k, Tile, Wrong } from './kit';
import { RangePicker } from './RangePicker';
import { pageStyles as p } from './sheets';
import { academy, currentStaff, useAcademy, useAsk, useWork } from './store';
import { AccountSheet } from './account';
import type { AcademyNav } from './views';

type Tab = 'look' | 'requests' | 'students' | 'tasmee' | 'questions';

const useStaff = (): StaffPlace => currentStaff(useAcademy())!;
const useCircle = () => {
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
  const admin = staff.role === 'admin';
  const tab = useAcademy().tab as Tab;
  const [account, setAccount] = useState(false);
  const setTab = (t: Tab) => academy.set({ tab: t });
  useBackStep(tab !== 'look', () => setTab('look'));
  if (!data) return <Page testID="academy-circle"><Asking error={error} onRetry={reload} /></Page>;
  const tasmee = data.inbox.filter((x) => x.kind === 'tasmee');
  const questions = data.inbox.filter((x) => x.kind === 'question');
  const opened = data.students.filter((x) => x.openedToday).length;
  const nameOf = (id: string) => data.students.find((x) => x.id === id)?.name ?? '';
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
  return (
    <Page testID="academy-circle">
      <Chips testID="circle-tab" label={staff.circle || staff.academy} options={tabs} value={tab} onPick={setTab} />
      {error ? <Wrong>{A.error(error)}</Wrong> : null}
      {tab === 'look' ? (
        <>
          <Numbers items={[{ n: f.num(data.students.length), text: A.circle.all }, { n: f.num(opened), text: A.circle.opened }, { n: f.num(data.students.length - opened), text: A.circle.notOpened }]} />
          <Card>
            {data.requests.length ? <Row testID="look-requests" lead={<Tile icon="userCheck" hue={HUES.amber} />} title={A.circle.requests} end={<Pill hue={HUES.amber} text={f.num(data.requests.length)} />} onPress={() => setTab('requests')} /> : null}
            {tasmee.length ? <Row testID="look-tasmee" lead={<Tile icon="mic" hue={HUES.green} />} title={A.circle.tasmee} end={<Pill text={f.num(tasmee.length)} />} onPress={() => setTab('tasmee')} /> : null}
            {questions.length ? <Row testID="look-questions" lead={<Tile icon="ask" hue={HUES.blue} />} title={A.circle.questions} end={<Pill hue={HUES.blue} text={f.num(questions.length)} />} onPress={() => setTab('questions')} /> : null}
            <Row testID="look-results" lead={<Tile icon="trophy" hue={HUES.violet} />} title={A.circle.results} sub={A.circle.resultsHint} onPress={() => nav.go({ at: 'results' })} />
            <Row last testID="academy-account-row" lead={<Tile icon="userCircle" hue={HUES.blue} />} title={A.home.account} sub={staff.name} onPress={() => setAccount(true)} />
          </Card>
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
          <Card>
            {data.requests.map((x, i) => <Row key={x.id} testID={`request-${x.id}`} last={i === data.requests.length - 1} lead={<Avatar name={x.name} />} title={x.name} sub={holds(x)} end={<Pill hue={HUES.amber} text={A.circle.fresh} />} onPress={() => nav.go({ at: 'request', id: x.id })} />)}
          </Card>
        ) : <Hint center>{A.circle.noRequests}</Hint>
      ) : null}
      {tab === 'students' ? (
        data.students.length ? (
          <Card>
            {data.students.map((x, i) => <Row key={x.id} testID={`student-${x.id}`} last={i === data.students.length - 1} lead={<Avatar name={x.name} />} title={x.name} sub={`${x.lastWird ? A.circle.lastWird(rangeText(x.lastWird.from, x.lastWird.to, f)) : A.circle.noWird}\n${A.circle.azkar(f.num(x.azkarDays))}`} end={<Pill text={A.circle.setWird} />} onPress={() => nav.go({ at: 'wird', id: x.id })} />)}
          </Card>
        ) : <Hint center>{A.circle.noStudents}</Hint>
      ) : null}
      {tab === 'tasmee' || tab === 'questions' ? (
        (tab === 'tasmee' ? tasmee : questions).length ? (
          <Card>
            {(tab === 'tasmee' ? tasmee : questions).map((x, i, all) => <Row key={x.id} testID={`inbox-${x.id}`} last={i === all.length - 1} lead={<Avatar name={nameOf(x.student)} />} title={nameOf(x.student)} sub={x.kind === 'tasmee' ? rangeText(x.from, x.to, f) : x.body} end={x.kind === 'tasmee' ? <Pill text={f.num(clockOf(x.secs))} /> : undefined} onPress={() => nav.go({ at: 'review', id: x.id })} />)}
          </Card>
        ) : <Hint center>{tab === 'tasmee' ? A.circle.noTasmee : A.circle.noQuestions}</Hint>
      ) : null}
      <AccountSheet visible={account} onClose={() => setAccount(false)} nav={nav} />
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
            <Button testID="request-decline" kind="danger" text={A.request.decline} disabled={busy} onPress={() => setSheet('no')} />
          </View>
        </>
      }
    >
      <Card>
        <View style={k.gap}>
          <Row last testID="request-who" lead={<Avatar name={x.name} />} title={x.name} sub={A.request.example(sahabi ? withRad(sahabiName(sahabi.name, lang), A.sahaba.rad(sahabi.woman), lang) : x.sahabi)} onPress={sahabi ? () => setSheet('sahabi') : undefined} />
          <View style={[p.line, p.small, { backgroundColor: c.accentSoft, borderColor: 'transparent', justifyContent: 'flex-start' }]}>
            <Icon name="userCheck" size={20} color={c.ink} />
            <Text testID="request-phone-latin" maxFontSizeMultiplier={1.15} style={[k.words, p.latin, { color: c.ink, fontSize: 15 }]}>{`+${x.phone}`}</Text>
            <Text style={[k.pillText, { color: c.ink }]}>{A.request.checked}</Text>
          </View>
        </View>
      </Card>
      <Card>
        {fact(A.request.age, A.years(age, f.num(age)))}
        {fact(A.request.grade, A.join.grades[x.grade as SchoolYear] ?? '')}
        {fact(A.request.holds, A.juz(x.juz, f.num(x.juz)))}
        {fact(A.request.mutun, x.mutun.map((m) => A.join.matn[(MUTUN as readonly string[]).indexOf(m)] ?? m).join(A.comma) || A.request.noMutun, !x.guardian)}
        {x.guardian ? fact(A.request.guardian, A.request.agreed(x.guardian), true) : null}
      </Card>
      {staff.role === 'admin' ? (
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
function startRange(x: CircleStudent | undefined): { from: Ayah; to: Ayah } {
  const last = x?.lastWird;
  return last ? { from: last.from, to: last.to } : { from: [78, 1], to: [78, 40] };
}

/** A day on its own button starts with a capital: «lundi» is a word inside a sentence. */
const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export function SetWird({ id, nav }: { id: string; nav: AcademyNav }) {
  const { data, error, reload } = useCircle();
  if (!data) return <Page testID="academy-wird"><Asking error={error} onRetry={reload} /></Page>;
  const student = data.students.find((x) => x.id === id);
  return student ? <WirdForm student={student} all={data.students} nav={nav} /> : <Page testID="academy-wird"><Hint center>{A.circle.noStudents}</Hint></Page>;
}

function WirdForm({ student, all, nav }: { student: CircleStudent; all: readonly CircleStudent[]; nav: AcademyNav }) {
  const { tokens: c, rtl, f } = useUi();
  const { now } = useApp();
  const { api } = useAcademy();
  const today = dateKey(now);
  const [kind, setKind] = useState<'new' | 'review'>('new');
  const [range, setRange] = useState(() => startRange(student));
  const [due, setDue] = useState(addDaysToKey(today, 1));
  const [weekly, setWeekly] = useState<'once' | 'weekly'>('once');
  const [others, setOthers] = useState<readonly string[]>([]);
  const [open, setOpen] = useState(false);
  const { busy, error, run } = useWork();
  const good = validRange(range.from, range.to);
  const colors = { track: c.cardAlt, active: c.accent, activeInk: c.onAccent, ink: c.ink };
  return (
    <Page
      testID="academy-wird"
      footer={
        <>
          {error ? <Wrong>{A.error(error)}</Wrong> : null}
          <Button testID="wird-send" text={A.wird.send} busy={busy} disabled={!good} onPress={() => void run(async () => {
            await api.send('POST', 'wirds', { students: [student.id, ...others], kind, from: range.from, to: range.to, due, weeks: weekly === 'weekly' ? 4 : 1 });
            nav.back();
          })} />
        </>
      }
    >
      <Card><Row last lead={<Avatar name={student.name} />} title={student.name} sub={student.lastWird ? A.circle.lastWird(rangeText(student.lastWird.from, student.lastWird.to, f)) : A.circle.noWird} /></Card>
      <Heading>{A.wird.kind}</Heading>
      <Segmented testID="wird-kind" fill label={A.wird.kind} options={[{ value: 'new', label: A.home.new }, { value: 'review', label: A.home.review }]} value={kind} onChange={setKind} colors={colors} />
      <RangePicker from={range.from} to={range.to} onChange={(from, to) => setRange({ from, to })} />
      {good ? null : <Wrong>{A.wird.bad}</Wrong>}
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

const AGES: readonly [number, number][] = [[0, 9], [10, 12], [13, 15], [16, 200]];

export function ResultsPage() {
  const { tokens: c, f } = useUi();
  const { now } = useApp();
  const staff = useStaff();
  const { data, error, reload } = useAsk<{ results: ResultRow[] }>('results', { staff: staff.id, day: dateKey(now) });
  const [age, setAge] = useState('all');
  const [open, setOpen] = useState<string | null>(null);
  if (!data) return <Page testID="academy-results"><Asking error={error} onRetry={reload} /></Page>;
  const rows = data.results
    .filter((r) => age === 'all' || (r.age >= AGES[Number(age)][0] && r.age <= AGES[Number(age)][1]))
    .sort((a, b) => totalOf(b) + (b.extra ?? 0) - totalOf(a) - (a.extra ?? 0) || a.name.localeCompare(b.name, 'ar'));
  const used = AGES.map((_, i) => i).filter((i) => data.results.some((r) => r.age >= AGES[i][0] && r.age <= AGES[i][1]));
  const n = (x: number | null) => (x === null ? '-' : f.num(x));
  const row = data.results.find((r) => r.id === open);
  return (
    <Page testID="academy-results">
      {used.length > 1 ? <Chips testID="results-age" label={A.request.age} options={[{ value: 'all', label: A.results.all }, ...used.map((i) => ({ value: String(i), label: A.results.ages[i] }))]} value={age} onPick={setAge} /> : null}
      {rows.length ? (
        <Card>
          <View style={[p.table, { minHeight: 30, borderBottomWidth: 1, borderBottomColor: c.line }]}>
            <View style={k.words} />
            {(['hifz', 'azkar', 'extra', 'total'] as const).map((h) => <Text key={h} maxFontSizeMultiplier={1} style={[p.headCell, { color: c.muted }]}>{A.results.head[h]}</Text>)}
          </View>
          {rows.map((r, i) => (
            <Pressable key={r.id} testID={`result-${r.id}`} accessibilityRole="button" accessibilityLabel={`${r.name}${A.comma}${A.results.head.hifz} ${n(r.hifz)}${A.comma}${A.results.head.azkar} ${n(r.azkar)}${A.comma}${A.results.head.extra} ${n(r.extra)}`} onPress={() => setOpen(r.id)} style={({ pressed }) => [p.table, i < rows.length - 1 && { borderBottomWidth: 1, borderBottomColor: c.line }, pressed && k.pressed]}>
              <View style={k.words}>
                <Text style={[k.rowTitle, { color: c.ink, fontSize: 14 }]}>{r.name}</Text>
                <Text style={[k.rowSub, { color: c.muted }]}>{A.years(r.age, f.num(r.age))}</Text>
              </View>
              {[r.hifz, r.azkar, r.extra].map((x, j) => <Text key={j} maxFontSizeMultiplier={1.2} style={[p.cell, { color: c.ink }]}>{n(x)}</Text>)}
              <Text maxFontSizeMultiplier={1.2} style={[p.cell, { color: c.ink, fontSize: 16 }]}>{n(totalOf(r) + (r.extra ?? 0))}</Text>
            </Pressable>
          ))}
        </Card>
      ) : <Hint center>{A.results.none}</Hint>}
      {row ? <MarkSheet key={row.id} row={row} admin={staff.role === 'admin'} onClose={() => setOpen(null)} onSaved={reload} /> : null}
    </Page>
  );
}

function MarkSheet({ row, admin, onClose, onSaved }: { row: ResultRow; admin: boolean; onClose: () => void; onSaved: () => Promise<void> }) {
  const { tokens: c, rtl, f } = useUi();
  const { api } = useAcademy();
  const [hifz, setHifz] = useState(row.hifz === null ? '' : String(row.hifz));
  const [extra, setExtra] = useState<string | null>(row.extra === null ? null : String(row.extra));
  const { busy, error, run } = useWork();
  const bad = hifz !== '' && Number(toWesternDigits(hifz)) > HIFZ_MAX;
  return (
    <BottomSheet visible onClose={onClose} background={c.bg} rtl={rtl} testID="mark-sheet">
      <Text style={[k.sheetTitle, { color: c.ink }]}>{row.name}</Text>
      <SheetBody>
        <Field label={`${A.results.hifz}${A.comma}${A.score.of(f.num(HIFZ_MAX))}`} wrong={bad && A.score.of(f.num(HIFZ_MAX))}>
          <Input testID="mark-hifz" value={inLangDigits(hifz, f.num)} onChangeText={(v) => setHifz(inLangDigits(v, String))} keyboardType="number-pad" maxLength={2} accessibilityLabel={A.results.hifz} bad={bad} />
        </Field>
        {admin ? (
          <>
            <Field label={A.results.extra}>
              <Chips testID="mark-extra" label={A.results.extra} options={Array.from({ length: EXTRA_MAX + 1 }, (_, i) => ({ value: String(i), label: f.num(i) }))} value={extra} onPick={setExtra} />
            </Field>
            <Numbers items={[{ n: f.num(row.dhikr), text: A.results.his }, { n: f.num(row.median), text: A.results.median }]} />
            <Hint testID="mark-suggest">{A.results.suggest(f.num(row.suggest))}</Hint>
          </>
        ) : <Hint>{A.results.onlyAdmin}</Hint>}
      </SheetBody>
      {error ? <Wrong>{A.error(error)}</Wrong> : null}
      <Button testID="mark-save" busy={busy} disabled={bad || (hifz === '' && extra === null)} text={A.results.save} onPress={() => void run(async () => {
        await api.send('PUT', 'results', { student: row.id, ...(hifz === '' ? {} : { hifz: Number(hifz) }), ...(admin && extra !== null ? { extra: Number(extra) } : {}) });
        await onSaved();
        onClose();
      })} />
    </BottomSheet>
  );
}
