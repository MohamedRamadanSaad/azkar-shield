/** Tests of a juz: set and decided by the teacher or the manager, and their certificates and the board of honour. */
import { useRef, useState, type Ref } from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View, type HostInstance } from 'react-native';
import * as Sharing from 'expo-sharing';
import { captureRef } from 'react-native-view-shot';
import { GRADES, lookOf, type AcademyLook, type Grade } from '../../domain/academy';
import type { Exam, HonorRow, StaffExam } from '../../domain/academyShine';
import { dateKey } from '../../domain/sessions';
import { addDaysToKey } from '../../domain/wird';
import { academyText as A } from '../../i18n/academy';
import type { Fmt } from '../../i18n/format';
import { useApp } from '../../state/AppState';
import { BottomSheet } from '../components/BottomSheet';
import { useBackStep } from '../backSteps';
import { FONTS } from '../theme';
import { useUi } from '../useUi';
import { MorphButton, MorphForm, useFormMorph } from './morph';
import { clockAt, SLOTS, wordOfError } from './circles';
import { DayPicker } from './DayPicker';
import { byCircle, byGender, Filtered } from './filter';
import { PickSheet } from './join';
import { Asking, Avatar, Button, Card, Check, Chips, dayOf, dayText, Field, Heading, Hint, HUES, Input, Opener, Page, Pill, Row, SheetBody, styles as k, Tile, whole, Wrong } from './kit';
import { AcademyMark } from './look';
import { useCircle } from './staff';
import { useAcademy, useAsk, useStaff, useStudent, useWork } from './store';

export const examWhen = (x: Pick<Exam, 'day' | 'time'>, today: string, f: Fmt) => `${dayText(x.day, today, f)}${x.time ? `${A.comma}${clockAt(x.time, f)}` : ''}`;
const juzName = (n: number, f: Fmt) => A.shine.exams.juzN(f.num(n));

export function ExamsPage() {
  const { f } = useUi();
  const { now } = useApp();
  const staff = useStaff();
  const today = dateKey(now);
  const circle = useCircle();
  const { data, error, reload } = useAsk<{ exams: readonly StaffExam[] }>('exams', { staff: staff.id });
  const [adding, setAdding] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const t = A.shine.exams;
  const morph = useFormMorph();
  const show = (on: boolean) => morph.turn(on, () => setAdding(on));
  useBackStep(adding, () => show(false));
  if (!data || !circle.data) return <Page testID="academy-exams"><Asking error={error ?? circle.error} onRetry={() => (void reload(), void circle.reload())} /></Page>;
  const students = circle.data.students;
  const nameOf = (id: string) => students.find((x) => x.id === id)?.name ?? '';
  const who = (x: StaffExam) => students.find((s) => s.id === x.student);
  const line = (x: StaffExam, i: number, all: readonly StaffExam[]) => (
    <Row
      key={x.id}
      testID={`exam-${x.id}`}
      last={i === all.length - 1}
      lead={<Avatar name={nameOf(x.student)} />}
      title={nameOf(x.student)}
      sub={`${juzName(x.juz, f)}${A.comma}${examWhen(x, today, f)}`}
      end={x.state === 'set' ? <Pill hue={HUES.blue} text={t.grade} /> : <Pill hue={x.state === 'passed' ? HUES.green : HUES.amber} text={A.grade[x.grade as Grade]} />}
      onPress={() => setOpen(x.id)}
    />
  );
  return (
    <Page testID="academy-exams" footer={adding || !students.length ? undefined : <MorphButton morph={morph}><Button testID="exam-new" icon="plus" text={t.add} onPress={() => show(true)} /></MorphButton>}>
      {adding ? <MorphForm morph={morph}><ExamForm staff={staff.id} students={students} today={today} onDone={() => reload().then(() => show(false))} onCancel={() => show(false)} /></MorphForm> : null}
      {data.exams.length || adding ? null : <Hint center>{t.none}</Hint>}
      <Filtered id="exams" items={data.exams} nameOf={(x) => nameOf(x.student)} groups={[
        { id: 'state', label: A.more.filter.state, quick: true, options: [{ value: 'set', label: t.coming }, ...GRADES.map((g) => ({ value: g, label: A.grade[g] }))], has: (x, v) => (x.state === 'set' ? 'set' : x.grade) === v },
        { id: 'juz', label: t.juz, options: Array.from({ length: 30 }, (_, i) => ({ value: String(30 - i), label: juzName(30 - i, f) })), has: (x, v) => x.juz === Number(v) },
        byCircle<StaffExam>(circle.data.circles ?? [], (x) => who(x)?.circleId ?? ''),
        { ...byGender<{ gender: string }>(), has: (x, v) => who(x)?.gender === v },
      ]}>{(some) => {
        const coming = some.filter((x) => x.state === 'set');
        const past = some.filter((x) => x.state !== 'set').sort((a, b) => b.doneAt - a.doneAt);
        return (
          <>
            {coming.length ? <><Heading>{t.coming}</Heading><Card>{coming.map(line)}</Card></> : null}
            {past.length ? <><Heading>{t.past}</Heading><Card>{past.map(line)}</Card></> : null}
          </>
        );
      }}</Filtered>
      <DecideSheet key={open ?? 'none'} exam={data.exams.find((x) => x.id === open) ?? null} name={nameOf(data.exams.find((x) => x.id === open)?.student ?? '')} onClose={() => setOpen(null)} onDone={reload} />
    </Page>
  );
}

function ExamForm({ staff, students, today, onDone, onCancel }: { staff: string; students: readonly { id: string; name: string }[]; today: string; onDone: () => Promise<void>; onCancel: () => void }) {
  const { f } = useUi();
  const { api } = useAcademy();
  const [x, setX] = useState({ students: [] as string[], juz: 30, day: addDaysToKey(today, 1), time: '', committee: '' });
  const [sheet, setSheet] = useState<'juz' | 'time' | 'who' | null>(null);
  const { busy, error, run } = useWork();
  const t = A.shine.exams;
  const edit = (change: Partial<typeof x>) => setX({ ...x, ...change });
  const picked = students.filter((s) => x.students.includes(s.id)).map((s) => s.name).join(A.comma);
  return (
    <Card testID="exam-form">
      <View style={k.gap}>
        <Field label={t.who}><Opener testID="exam-who" label={t.who} hint={t.who} text={picked || null} onPress={() => setSheet('who')} /></Field>
        <Field label={t.juz}><Opener testID="exam-juz" label={t.juz} hint={t.juz} text={juzName(x.juz, f)} onPress={() => setSheet('juz')} /></Field>
        <Field label={t.day}><DayPicker testID="exam-day" label={t.day} value={x.day} min={today} onPick={(day) => edit({ day })} /></Field>
        <Field label={t.time}><Opener testID="exam-time" label={t.time} hint={t.noTime} text={x.time ? clockAt(x.time, f) : null} onPress={() => setSheet('time')} /></Field>
        <Field label={t.committee}><Input testID="exam-committee" value={x.committee} onChangeText={(committee) => edit({ committee })} maxLength={200} accessibilityLabel={t.committee} /></Field>
        {error ? <Wrong>{wordOfError(error)}</Wrong> : null}
        <View style={k.buttons}>
          <Button testID="exam-save" flex busy={busy} disabled={!x.students.length} text={t.save} onPress={() => void run(async () => {
            await api.send('POST', 'exams', { staff, ...x, committee: x.committee.trim() });
            await onDone();
          })} />
          <Button testID="exam-cancel" flex kind="soft" text={A.cancel} onPress={onCancel} />
        </View>
      </View>
      <PickSheet testID="exam-juz-list" visible={sheet === 'juz'} onClose={() => setSheet(null)} title={t.juz} options={Array.from({ length: 30 }, (_, i) => ({ value: String(30 - i), label: juzName(30 - i, f) }))} value={String(x.juz)} onPick={(v) => edit({ juz: Number(v) })} />
      <PickSheet testID="exam-time-list" visible={sheet === 'time'} onClose={() => setSheet(null)} title={t.time} options={[{ value: '', label: t.noTime }, ...SLOTS.map((v) => ({ value: v, label: clockAt(v, f) }))]} value={x.time} onPick={(time) => edit({ time })} />
      <WhoSheet visible={sheet === 'who'} onClose={() => setSheet(null)} students={students} picked={x.students} onPick={(list) => edit({ students: list })} />
    </Card>
  );
}

function WhoSheet({ visible, onClose, students, picked, onPick }: { visible: boolean; onClose: () => void; students: readonly { id: string; name: string }[]; picked: readonly string[]; onPick: (ids: string[]) => void }) {
  const { tokens: c, rtl } = useUi();
  return (
    <BottomSheet visible={visible} onClose={onClose} background={c.bg} rtl={rtl} maxHeight="80%" testID="exam-who-sheet">
      <Text accessibilityRole="header" style={[k.sheetTitle, { color: c.ink }]}>{A.shine.exams.who}</Text>
      <SheetBody>
        <Card>
          {students.map((s, i) => {
            const on = picked.includes(s.id);
            return (
              <Pressable key={s.id} testID={`who-${s.id}`} accessibilityRole="checkbox" accessibilityState={{ checked: on }} accessibilityLabel={s.name} onPress={() => onPick(on ? picked.filter((y) => y !== s.id) : [...picked, s.id])}>
                <Row last={i === students.length - 1} lead={<Avatar name={s.name} />} title={s.name} end={<Check on={on} />} />
              </Pressable>
            );
          })}
        </Card>
      </SheetBody>
      <Button testID="who-done" text={A.done} onPress={onClose} />
    </BottomSheet>
  );
}

function DecideSheet({ exam, name, onClose, onDone }: { exam: StaffExam | null; name: string; onClose: () => void; onDone: () => Promise<void> }) {
  const { tokens: c, rtl, f } = useUi();
  const { now } = useApp();
  const { api } = useAcademy();
  const [grade, setGrade] = useState<Grade | ''>(exam?.grade ?? '');
  const [note, setNote] = useState(exam?.note ?? '');
  const [sure, setSure] = useState(false);
  const { busy, error, run } = useWork();
  const t = A.shine.exams;
  const end = (work: () => Promise<unknown>) =>
    void run(async () => {
      await work();
      await onDone();
      onClose();
    });
  return (
    <BottomSheet visible={!!exam} onClose={onClose} background={c.bg} rtl={rtl} maxHeight="88%" testID="exam-sheet">
      {exam ? (
        <>
          <Text accessibilityRole="header" style={[k.sheetTitle, { color: c.ink }]}>{name}</Text>
          <Hint center>{`${juzName(exam.juz, f)}${A.comma}${examWhen(exam, dateKey(now), f)}`}</Hint>
          {exam.committee ? <Hint center>{t.with(exam.committee)}</Hint> : null}
          <SheetBody>
            <Field label={t.grade}><Chips testID="exam-grade" label={t.grade} options={GRADES.map((g) => ({ value: g, label: A.grade[g] }))} value={grade || null} onPick={setGrade} /></Field>
            <Field label={t.note}><Input testID="exam-note" value={note} onChangeText={setNote} maxLength={500} accessibilityLabel={t.note} /></Field>
            {error ? <Wrong>{wordOfError(error)}</Wrong> : null}
          </SheetBody>
          <Button testID="exam-send" busy={busy && !sure} disabled={!grade} text={exam.state === 'set' ? t.send : t.change} onPress={() => end(() => api.send('POST', `exams/${exam.id}`, { grade, note: note.trim() }))} />
          {exam.state === 'set' ? <Button testID="exam-remove" kind="danger" busy={busy && sure} text={sure ? t.removeYes : t.remove} onPress={() => (sure ? end(() => api.send('DELETE', `exams/${exam.id}`)) : setSure(true))} /> : null}
        </>
      ) : null}
    </BottomSheet>
  );
}

// ---- the student's -------------------------------------------------------------------------------

export function ExamCard({ exams }: { exams: readonly Exam[] }) {
  const { f } = useUi();
  const { now } = useApp();
  const today = dateKey(now);
  const next = exams.filter((x) => x.state === 'set' && x.day >= today).sort((a, b) => a.day.localeCompare(b.day));
  if (!next.length) return null;
  return (
    <Card testID="exam-next">
      {next.map((x, i) => (
        <Row key={x.id} last={i === next.length - 1} lead={<Tile icon="school" hue={HUES.violet} />} title={`${A.shine.exams.mine}${A.comma}${juzName(x.juz, f)}`} sub={[examWhen(x, today, f), x.committee && A.shine.exams.with(x.committee)].filter(Boolean).join('\n')} />
      ))}
    </Card>
  );
}

export function HonorCard({ rows }: { rows: readonly HonorRow[] }) {
  const { f } = useUi();
  const t = A.shine.honor;
  if (!rows.length) return null;
  return (
    <Field label={t.title}>
      <Card testID="honor-card">
        {rows.map((x, i) => (
          <Row key={`${x.name}${i}`} last={i === rows.length - 1} lead={<Tile icon="star" hue={HUES.amber} />} title={x.name} sub={x.juz.map((n) => juzName(n, f)).join(A.comma)} />
        ))}
      </Card>
      <Hint>{`${t.hint}. ${t.pray}`}</Hint>
    </Field>
  );
}

export interface CertData {
  readonly exam: Exam;
  readonly name: string;
  readonly gender: 'm' | 'f';
  readonly academyId: string;
  readonly academy: string;
  readonly look?: AcademyLook;
}

/** The student's certificates, the newest open and the others under it. */
export function CertsPage() {
  const { now } = useApp();
  const student = useStudent();
  const { data, error, reload } = useAsk<{ exams?: readonly Exam[] }>('home', { student: student.id, day: dateKey(now) });
  if (!data) return <Page testID="academy-certs"><Asking error={error} onRetry={reload} /></Page>;
  return <Certs exams={data.exams ?? []} of={{ name: student.name, gender: student.gender, academyId: student.academyId, academy: student.academy, look: student.look }} />;
}

export function Certs({ exams, of }: { exams: readonly Exam[]; of: Omit<CertData, 'exam'> }) {
  const { f } = useUi();
  const passed = exams.filter((x) => x.state === 'passed');
  const [at, setAt] = useState<string | null>(null);
  const ref = useRef<HostInstance>(null);
  const { busy, run } = useWork();
  const cert = passed.find((x) => x.id === at) ?? passed[0];
  const t = A.shine.cert;
  if (!cert) return <Page testID="academy-certs"><Hint center>{t.none}</Hint></Page>;
  return (
    <Page
      testID="academy-certs"
      footer={
        <Button testID="cert-share" icon="share" busy={busy} text={t.share} onPress={() => void run(async () => {
          try {
            const uri = await captureRef(ref as never, { format: 'png', quality: 1, width: CERT_W, height: CERT_H, result: 'tmpfile' });
            if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(uri, { mimeType: 'image/png', dialogTitle: t.share });
          } catch {
            // Nothing to tell: the share sheet was closed or the phone has none.
          }
        })} />
      }
    >
      <Certificate ref={ref} x={{ ...of, exam: cert }} />
      <Hint center>{t.hint}</Hint>
      {passed.length > 1 ? (
        <Card>
          {passed.map((x, i) => (
            <Row key={x.id} testID={`cert-${x.id}`} last={i === passed.length - 1} lead={<Tile icon="school" hue={HUES.green} />} title={juzName(x.juz, f)} sub={f.dayMonth(dayOf(x.day))} end={x.id === cert.id ? <Check /> : undefined} onPress={() => setAt(x.id)} />
          ))}
        </Card>
      ) : null}
    </Page>
  );
}

const CERT_W = 1240;
const CERT_H = 1754;
/** The shape of a printed sheet (A4), at a size that is sharp on paper. */
function Certificate({ x, ref }: { x: CertData; ref: Ref<HostInstance> }) {
  const { f } = useUi();
  const window = useWindowDimensions();
  const w = Math.min(window.width - 32, 420);
  const { color } = lookOf(x.look);
  const t = A.shine.cert;
  const girl = x.gender === 'f';
  // On paper: its own colours in dark mode too, and its size does not follow the phone's text size.
  const line = (text: string, style: object) => <Text allowFontScaling={false} style={[l.text, style]}>{whole(text)}</Text>;
  return (
    <View ref={ref} collapsable={false} testID="certificate" style={[l.cert, { width: w, height: (w * CERT_H) / CERT_W, borderColor: color }]}>
      <View style={[l.inner, { borderColor: color }]}>
        <AcademyMark id={x.academyId} look={x.look} name={x.academy} color={color} size={58} />
        {line(x.academy, { fontFamily: FONTS.bold, fontSize: 16, lineHeight: 28, color })}
        <Text allowFontScaling={false} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6} style={[l.text, { fontFamily: FONTS.bold, fontSize: 24, lineHeight: 42 }]}>{whole(t.name)}</Text>
        <View style={[l.rule, { backgroundColor: color }]} />
        {line(girl ? t.givenGirl : t.given, { fontSize: 14, lineHeight: 26 })}
        {line(x.name, { fontFamily: FONTS.bold, fontSize: 21, lineHeight: 38, color })}
        {line((girl ? t.textGirl : t.text)(f.num(x.exam.juz), A.grade[x.exam.grade as Grade] ?? ''), { fontSize: 14.5, lineHeight: 28 })}
        {line(girl ? t.prayGirl : t.pray, { fontSize: 13, lineHeight: 24, color: '#4B5768' })}
        <View style={l.feet}>
          <View style={l.foot}>
            {line(f.gregorianFull(dayOf(x.exam.day)), l.small)}
            {x.exam.committee ? line(A.shine.exams.with(x.exam.committee), l.small) : null}
          </View>
          <View style={l.foot}>
            {line(t.number, l.small)}
            <Text testID="cert-number-latin" allowFontScaling={false} style={[l.text, l.small, l.number]}>{x.exam.number}</Text>
          </View>
        </View>
      </View>
    </View>
  );
}

const l = StyleSheet.create({
  cert: { alignSelf: 'center', backgroundColor: '#FFFEFA', borderWidth: 6, borderRadius: 14, padding: 7 },
  inner: { flex: 1, borderWidth: 1.5, borderRadius: 7, alignItems: 'center', justifyContent: 'space-evenly', paddingHorizontal: 16, paddingVertical: 10 },
  text: { fontFamily: FONTS.regular, color: '#17202B', textAlign: 'center', alignSelf: 'stretch' },
  rule: { width: 90, height: 2, borderRadius: 1 },
  feet: { flexDirection: 'row', alignSelf: 'stretch', gap: 10 },
  foot: { flex: 1 },
  small: { fontSize: 11, lineHeight: 19, color: '#4B5768' },
  number: { fontFamily: FONTS.bold, writingDirection: 'ltr' },
});
