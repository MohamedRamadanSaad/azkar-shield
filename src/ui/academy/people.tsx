/** Who teaches and who helps, and who asks to join and who is in: the manager's lists (Mohamed, 25 Dec). */
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { ageOn, birthOf, EMPTY_FORM, fullPhone, joinProblems, phoneProblem, tidyName, type JoinForm } from '../../domain/academy';
import { APP_PAGE, PLAY_PAGE } from '../../domain/store';
import { IPHONE } from '../../phone';
import { circlesFor, PERMS, type ManagedStudent, type Panel, type Perm, type StaffMember } from '../../domain/academyManage';
import { dateKey } from '../../domain/sessions';
import { academyText as A } from '../../i18n/academy';
import { useApp } from '../../state/AppState';
import { BottomSheet } from '../components/BottomSheet';
import { Segmented } from '../components/Segmented';
import { useBackStep } from '../backSteps';
import { useUi } from '../useUi';
import { MorphButton, MorphForm, useFormMorph } from './morph';
import { usePanel, wordOfError } from './circles';
import { byAge, byCircle, byGender, byJuz, byTeacher, Filtered, type FilterGroup } from './filter';
import { IdentityFields, PickSheet } from './join';
import { Asking, Avatar, Button, Card, Chips, dayText, Field, Hint, HUES, Input, Page, Pill, Row, SheetBody, styles as k, Tile, Wrong } from './kit';
import { countryOf, PhoneField } from './phoneField';
import { AskRemoval, PersonSettings } from './removals';
import { Report } from './safety';
import { useAcademy, useWork } from './store';
import { openWhatsApp } from './whatsapp';

const segColors = (c: ReturnType<typeof useUi>['tokens']) => ({ track: c.cardAlt, active: c.accent, activeInk: c.onAccent, ink: c.ink });

// ---- teachers and supervisors --------------------------------------------------------------------

export function StaffPage({ role }: { role: 'teacher' | 'super' }) {
  const { f } = useUi();
  const { staff, data, error, reload } = usePanel();
  const [adding, setAdding] = useState(false);
  const [shown, setShown] = useState<string | null>(null);
  const morph = useFormMorph();
  const show = (on: boolean) => morph.turn(on, () => setAdding(on));
  useBackStep(adding, () => show(false));
  const t = A.manage.staff;
  if (!data) return <Page testID={`academy-${role}s`}><Asking error={error} onRetry={reload} /></Page>;
  const list = data.staff.filter((x) => x.role === role);
  const sub = (x: StaffMember) => (role === 'super' ? x.perms.map((p) => t.permNames[p]).join(A.comma) : [...data.circles.filter((y) => y.teacherId === x.id).map((y) => y.name), x.count ? A.students(x.count, f.num(x.count)) : ''].filter(Boolean).join(A.comma) || `${t.who}: ${t.whoAll[x.students || 'all']}`);
  return (
    <Page testID={`academy-${role}s`} footer={adding ? undefined : <MorphButton morph={morph}><Button testID="staff-new" icon="plus" text={t.add[role]} onPress={() => show(true)} /></MorphButton>}>
      {adding ? <MorphForm morph={morph}><StaffForm role={role} data={data} staff={staff.id} onDone={async () => {
        await reload();
        show(false);
      }} onCancel={() => show(false)} /></MorphForm> : null}
      {list.length ? (
        <Filtered id={role} items={list} nameOf={(x) => x.name} groups={[
          { id: 'role', label: A.more.filter.role, quick: true, options: (['all', 'm', 'f'] as const).map((v) => ({ value: v, label: t.whoAll[v] })), has: (x, v) => role === 'teacher' && (x.students || 'all') === v },
          { id: 'state', label: A.more.filter.state, options: [{ value: 'on', label: A.more.filter.working }, { value: 'off', label: t.stopped }], has: (x, v) => x.active === (v === 'on') },
        ]}>
          {(some) => (
            <Card>
              {some.map((x, i) => <Row key={x.id} testID={`staff-${x.id}`} last={i === some.length - 1} lead={<Avatar name={x.name} />} title={x.name} sub={sub(x)} end={x.removing ? <Pill hue={HUES.red} text={A.gone.pending} /> : x.active ? undefined : <Pill hue={HUES.red} text={t.stopped} />} onPress={() => setShown(x.id)} />)}
            </Card>
          )}
        </Filtered>
      ) : adding ? null : <Hint center>{t.none[role]}</Hint>}
      <StaffSheet key={shown} member={list.find((x) => x.id === shown) ?? null} data={data} staff={staff.id} reload={reload} onClose={() => setShown(null)} />
    </Page>
  );
}

const invite = (name: string, phone: string, role: 'teacher' | 'super', academy: string) => openWhatsApp(phone, A.manage.staff.inviteText(name, academy, A.manage.staff.roles[role], IPHONE ? APP_PAGE : PLAY_PAGE));

function Who({ value, onChange }: { value: '' | 'm' | 'f'; onChange: (v: '' | 'm' | 'f') => void }) {
  const { tokens: c } = useUi();
  const t = A.manage.staff;
  return <Field label={t.who}><Segmented testID="staff-who" fill label={t.who} value={value || 'all'} onChange={(v) => onChange(v === 'all' ? '' : v)} options={(['all', 'm', 'f'] as const).map((v) => ({ value: v, label: t.whoAll[v] }))} colors={segColors(c)} /></Field>;
}
function Perms({ value, onChange }: { value: readonly Perm[]; onChange: (v: Perm[]) => void }) {
  const t = A.manage.staff;
  return <Field label={t.perms}><Chips testID="staff-perms" label={t.perms} options={PERMS.map((p) => ({ value: p, label: t.permNames[p] }))} value={value} onPick={(p) => onChange(value.includes(p) ? value.filter((x) => x !== p) : [...value, p])} /></Field>;
}

function StaffForm({ role, data, staff, onDone, onCancel }: { role: 'teacher' | 'super'; data: Panel; staff: string; onDone: () => Promise<void>; onCancel: () => void }) {
  const st = useAcademy();
  const [name, setName] = useState('');
  const [country, setCountry] = useState(data.academy.country || st.country);
  const [phone, setPhone] = useState('');
  const [students, setStudents] = useState<'' | 'm' | 'f'>('');
  const [perms, setPerms] = useState<Perm[]>(['students']);
  const [tried, setTried] = useState(false);
  const { busy, error, run } = useWork();
  const t = A.manage.staff;
  const code = countryOf(country)[1];
  const badName = tidyName(name).length < 2;
  const badPhone = phoneProblem(code, phone);
  const save = () => {
    setTried(true);
    if (badName || badPhone || (role === 'super' && !perms.length)) return;
    void run(async () => {
      const full = fullPhone(code, phone);
      await st.api.send('POST', 'staff', { staff, role, name: tidyName(name), phone: full, students, perms });
      await onDone();
      // He knows nothing of it until he is told: the message is ready, and the manager presses send.
      if (!st.api.demo) invite(tidyName(name), full, role, data.academy.name);
    });
  };
  return (
    <Card testID="staff-form">
      <View style={k.gap}>
        <Field label={t.name} wrong={tried && badName && A.manage.apply.problems.boss}><Input testID="staff-name" value={name} onChangeText={setName} maxLength={80} accessibilityLabel={t.name} bad={tried && badName} /></Field>
        <Field label={t.phone} wrong={tried && badPhone && A.phone.problems[badPhone]}><PhoneField testID="staff-phone" country={country} phone={phone} onCountry={setCountry} onPhone={setPhone} bad={tried && !!badPhone} label={t.phone} /></Field>
        {role === 'teacher' ? <Who value={students} onChange={setStudents} /> : <Perms value={perms} onChange={setPerms} />}
        {error ? <Wrong>{wordOfError(error)}</Wrong> : null}
        <View style={k.buttons}>
          <Button testID="staff-save" flex busy={busy} text={t.save} onPress={save} />
          <Button testID="staff-cancel" flex kind="soft" text={A.cancel} onPress={onCancel} />
        </View>
      </View>
    </Card>
  );
}

function StaffSheet({ member: x, data, staff, reload, onClose }: { member: StaffMember | null; data: Panel; staff: string; reload: () => Promise<void>; onClose: () => void }) {
  const { tokens: c, rtl } = useUi();
  const { api } = useAcademy();
  const [students, setStudents] = useState(x?.students ?? '');
  const [perms, setPerms] = useState<Perm[]>([...(x?.perms ?? [])]);
  const [moving, setMoving] = useState(false);
  /** Stopping and deleting him are a page further in: his settings, then the warning. */
  const [view, setView] = useState<'main' | 'settings' | 'remove'>('main');
  const { busy, error, run, clear } = useWork();
  const t = A.manage.staff;
  const to = (next: typeof view) => {
    clear();
    setView(next);
  };
  useBackStep(!!x && view !== 'main', () => to(view === 'remove' ? 'settings' : 'main'));
  const send = (body: object, close = true) =>
    void run(async () => {
      await api.send('POST', `staff/${x!.id}`, { staff, ...body });
      await reload();
      if (close) onClose();
    });
  const others = data.staff.filter((s) => s.role === 'teacher' && s.active && s.id !== x?.id);
  const has = !!x && (x.count > 0 || data.circles.some((y) => y.teacherId === x.id));
  const changed = !!x && (students !== x.students || perms.length !== x.perms.length || perms.some((p) => !x.perms.includes(p)));
  return (
    <BottomSheet visible={!!x} onClose={onClose} background={c.bg} rtl={rtl} maxHeight="88%" testID="staff-sheet">
      {x ? (
        <>
          <SheetBody>
            <Card><Row last lead={<Avatar name={x.name} />} title={x.name} sub={`\u2066+${x.phone}\u2069`} end={x.active ? undefined : <Pill hue={HUES.red} text={t.stopped} />} /></Card>
            {x.removing ? <Hint>{A.gone.staffPending}</Hint> : null}
            {view === 'main' ? (
              <>
                {x.removing ? null : x.role === 'teacher' ? <Who value={students} onChange={setStudents} /> : <Perms value={perms} onChange={setPerms} />}
                {changed ? <Button testID="staff-change" busy={busy} disabled={x.role === 'super' && !perms.length} text={t.save} onPress={() => send(x.role === 'teacher' ? { students } : { perms })} /> : null}
                {x.removing ? null : <Button testID="staff-invite" kind="soft" icon="whatsapp" text={t.invite} onPress={() => invite(x.name, x.phone, x.role as 'teacher' | 'super', data.academy.name)} />}
                {has && others.length ? <Button testID="staff-move" kind="soft" icon="users" text={t.move} onPress={() => setMoving(true)} /> : null}
                {x.removing ? null : <Button testID="staff-settings" kind="soft" icon="settings" text={A.gone.settings} onPress={() => to('settings')} />}
              </>
            ) : view === 'settings' ? (
              <PersonSettings testID="staff-remove" title={A.gone.pupil} onAsk={() => to('remove')}>
                <Button testID="staff-stop" kind="soft" icon={x.active ? 'pause' : 'play'} busy={busy} text={x.active ? t.stop : t.resume} onPress={() => send({ active: !x.active })} />
                {x.active ? <Hint>{t.stopHint}</Hint> : null}
              </PersonSettings>
            ) : (
              <AskRemoval testID="staff-remove" warn={A.gone.staffAsk} busy={busy} error={error} onSend={() => send({ gone: true })} />
            )}
            {view === 'main' ? null : <Button testID="staff-back" kind="soft" text={A.cancel} onPress={() => to(view === 'remove' ? 'settings' : 'main')} />}
          </SheetBody>
          {error && view !== 'remove' ? <Wrong>{wordOfError(error)}</Wrong> : null}
          <PickSheet testID="staff-move-to" visible={moving} onClose={() => setMoving(false)} title={t.move} options={others.map((s) => ({ value: s.id, label: s.name }))} value="" onPick={(moveTo) => send({ moveTo }, false)} />
        </>
      ) : null}
    </BottomSheet>
  );
}

// ---- students ------------------------------------------------------------------------------------

export function PupilsPage() {
  const { tokens: c, f } = useUi();
  const { now } = useApp();
  const { staff, data, error, reload } = usePanel();
  const { api } = useAcademy();
  const [tab, setTab] = useState<'waiting' | 'all' | null>(null);
  const [adding, setAdding] = useState(false);
  const [shown, setShown] = useState<string | null>(null);
  const [accepting, setAccepting] = useState<ManagedStudent | null>(null);
  const [refusing, setRefusing] = useState<string | null>(null);
  const { busy, error: failed, run } = useWork();
  const morph = useFormMorph();
  const show = (on: boolean) => morph.turn(on, () => setAdding(on));
  useBackStep(adding, () => show(false));
  const t = A.manage.students;
  if (!data) return <Page testID="academy-pupils"><Asking error={error} onRetry={reload} /></Page>;
  const today = dateKey(now);
  const waiting = data.students.filter((x) => x.state === 'waiting').sort((a, b) => b.createdAt - a.createdAt);
  const all = data.students.filter((x) => x.state === 'accepted');
  const at = tab ?? (waiting.length ? 'waiting' : 'all');
  const circleOf = (x: ManagedStudent) => data.circles.find((y) => y.id === x.circleId)?.name ?? '';
  const teacherOf = (x: ManagedStudent) => data.staff.find((s) => s.id === x.teacherId)?.name ?? '';
  const age = (x: ManagedStudent) => A.years(ageOn(x.birth, today), f.num(ageOn(x.birth, today)));
  const answer = (id: string, body: object) =>
    void run(async () => {
      await api.send('POST', `requests/${id}`, body);
      await reload();
      setRefusing(null);
    });
  const write = (x: ManagedStudent) => {
    openWhatsApp(x.contact || x.phone, t.writeText(x.name, data.academy.name));
    // The other managers see that he was written to; a failure to say so changes nothing.
    void api.send('POST', `students/${x.id}`, { staff: staff.id, messaged: true }).then(reload).catch(() => undefined);
  };
  const student = data.students.find((x) => x.id === shown) ?? null;
  const groups: FilterGroup<ManagedStudent>[] = [byCircle(data.circles, (x) => x.circleId ?? '', true), byGender(), byAge((x) => ageOn(x.birth, today)), byTeacher(data.staff.filter((s) => s.role === 'teacher'), (x) => x.teacherId), byJuz((x) => x.juz)];
  return (
    <Page testID="academy-pupils" footer={adding ? undefined : <MorphButton morph={morph}><Button testID="pupil-new" icon="plus" kind={at === 'waiting' ? 'soft' : 'main'} text={t.add} onPress={() => show(true)} /></MorphButton>}>
      <Segmented testID="pupils-tab" fill label={A.manage.panel.students} value={at} onChange={setTab} options={[{ value: 'waiting', label: waiting.length ? `${t.waiting} ${f.num(waiting.length)}` : t.waiting }, { value: 'all', label: t.all }]} colors={segColors(c)} />
      {adding ? <MorphForm morph={morph}><PupilForm data={data} staff={staff.id} onDone={async () => {
        await reload();
        setTab('all');
        show(false);
      }} onCancel={() => show(false)} /></MorphForm> : null}
      {failed ? <Wrong>{wordOfError(failed)}</Wrong> : null}
      {at === 'waiting' ? (
        waiting.length ? (
          <Filtered key="waiting" id="waiting" items={waiting} nameOf={(x) => x.name} groups={groups}>{(some) => some.map((x) => (
            <Card key={x.id} testID={`waiting-${x.id}`}>
              <Row lead={<Avatar name={x.name} id={x.id} photo={x.photo} />} title={x.name} sub={[age(x), A.juz(x.juz, f.num(x.juz)), circleOf(x) && t.byCode(circleOf(x))].filter(Boolean).join(A.comma)} />
              <Row last lead={<Tile icon="userCheck" hue={HUES.green} />} title={`\u2066+${x.phone}\u2069`} sub={x.messagedAt ? t.written(dayText(dateKey(new Date(x.messagedAt * 1000)), today, f)) : t.checked} />
              {x.message ? <Hint testID={`message-${x.id}`}>{`«${x.message}»`}</Hint> : null}
              <View style={k.buttons}>
                <Button testID={`write-${x.id}`} flex kind={x.messagedAt ? 'soft' : 'main'} icon="whatsapp" text={t.write} onPress={() => write(x)} />
                <Button testID={`accept-${x.id}`} flex kind={x.messagedAt ? 'main' : 'soft'} text={t.accept} busy={busy && accepting?.id === x.id} onPress={() => setAccepting(x)} />
              </View>
              <View style={l.refuse}>
                <Button testID={`refuse-${x.id}`} kind="danger" busy={busy && refusing === x.id} text={refusing === x.id ? A.request.declineYes : t.decline} onPress={() => (refusing === x.id ? answer(x.id, { answer: 'decline' }) : setRefusing(x.id))} />
              </View>
            </Card>
          ))}</Filtered>
        ) : <Hint center>{t.noneWaiting}</Hint>
      ) : (
        <>
          {all.length ? (
            <Filtered key="pupils" id="pupils" items={all} nameOf={(x) => x.name} groups={groups}>{(some) => <Card>
              {some.map((x, i) => <Row key={x.id} testID={`pupil-${x.id}`} last={i === some.length - 1} lead={<Avatar name={x.name} id={x.id} photo={x.photo} />} title={x.name} sub={[circleOf(x), teacherOf(x)].filter(Boolean).join(A.comma)} onPress={() => setShown(x.id)} />)}
            </Card>}</Filtered>
          ) : adding ? null : <Hint center>{t.none}</Hint>}
        </>
      )}
      <PlaceSheet key={`a${accepting?.id}`} who={accepting} data={data} title={t.acceptIn} onClose={() => setAccepting(null)} onPick={(place) => accepting && answer(accepting.id, { answer: 'accept', ...place })} />
      <PupilSheet key={`s${shown}`} x={student} data={data} staff={staff.id} reload={reload} onClose={() => setShown(null)} />
    </Page>
  );
}

/** The circles with a teacher that take him. */
const circlesOpen = (data: Panel, who: Pick<ManagedStudent, 'gender' | 'circleId'>) => circlesFor(data.circles.filter((x) => x.teacherId), who);

/** Where a student goes: a circle that suits him, or straight to a teacher where there are no circles. */
function PlaceSheet({ who, data, title, onClose, onPick }: { who: (Pick<ManagedStudent, 'gender' | 'circleId'> & { readonly teacherId?: string }) | null; data: Panel; title: string; onClose: () => void; onPick: (x: { circle?: string; teacher?: string }) => void }) {
  const { f } = useUi();
  const circles = who ? circlesOpen(data, who) : [];
  const teachers = data.staff.filter((s) => s.role === 'teacher' && s.active && (!s.students || s.students === who?.gender));
  const options = [
    ...circles.map((x) => ({ value: `c:${x.id}`, label: x.name, sub: `${x.teacher}${A.comma}${A.manage.circles.count(f.num(x.count), x.seats ? f.num(x.seats) : '')}` })),
    ...(circles.length ? [] : teachers.map((x) => ({ value: `t:${x.id}`, label: x.name }))),
  ];
  return <PickSheet testID="place" visible={!!who} onClose={onClose} title={circles.length ? title : options.length ? A.manage.students.acceptWith : A.manage.students.needPlace} options={options} value={who?.circleId ? `c:${who.circleId}` : who?.teacherId ? `t:${who.teacherId}` : ''} onPick={(v) => onPick(v.startsWith('c:') ? { circle: v.slice(2) } : { teacher: v.slice(2) })} />;
}

function PupilSheet({ x, data, staff, reload, onClose }: { x: ManagedStudent | null; data: Panel; staff: string; reload: () => Promise<void>; onClose: () => void }) {
  const { tokens: c, rtl, f } = useUi();
  const { now } = useApp();
  const { api } = useAcademy();
  const [moving, setMoving] = useState(false);
  const [view, setView] = useState<'main' | 'settings' | 'remove'>('main');
  const { busy, error, run, clear } = useWork();
  const t = A.manage.students;
  const to = (next: typeof view) => {
    clear();
    setView(next);
  };
  useBackStep(!!x && view !== 'main', () => to(view === 'remove' ? 'settings' : 'main'));
  const send = (body: object, close: boolean) =>
    void run(async () => {
      await api.send('POST', `students/${x!.id}`, { staff, ...body });
      await reload();
      if (close) onClose();
    });
  const age = x ? ageOn(x.birth, dateKey(now)) : 0;
  // With his teacher and in no circle, it is his teacher who is shown, never «بلا حلقة» (Mohamed, 26 Dec).
  const circle = data.circles.find((y) => y.id === x?.circleId)?.name;
  const teacher = data.staff.find((s) => s.id === x?.teacherId)?.name ?? '';
  return (
    <BottomSheet visible={!!x} onClose={onClose} background={c.bg} rtl={rtl} maxHeight="88%" testID="pupil-sheet">
      {x ? (
        <>
          <SheetBody>
            <Card>
              <Row lead={<Avatar name={x.name} id={x.id} photo={x.photo} />} title={x.name} sub={`${A.years(age, f.num(age))}${A.comma}${A.juz(x.juz, f.num(x.juz))}`} />
              <Row last lead={<Tile icon="users" hue={HUES.green} />} title={circle ?? teacher} sub={circle ? teacher : undefined} />
            </Card>
            {view === 'main' ? (
              <>
                {x.guardian ? <Hint>{`${A.request.guardian}: ${A.request.agreed(x.guardian)}`}</Hint> : null}
                {error ? <Wrong>{wordOfError(error)}</Wrong> : null}
                <Button testID="pupil-write" kind="soft" icon="whatsapp" text={t.write} onPress={() => openWhatsApp(x.contact || x.phone, '')} />
                <Button testID="pupil-move" kind="soft" icon="users" busy={busy} text={circle ? t.move : circlesOpen(data, x).length ? t.toCircle : t.toTeacher} onPress={() => setMoving(true)} />
                <Button testID="pupil-settings" kind="soft" icon="settings" text={A.gone.settings} onPress={() => to('settings')} />
                <Report kind="student" id={x.id} name={x.name} />
              </>
            ) : view === 'settings' ? (
              <PersonSettings testID="pupil-remove" title={A.gone.pupil} onAsk={() => to('remove')} />
            ) : (
              <AskRemoval testID="pupil-remove" warn={A.gone.pupilAsk} busy={busy} error={error} onSend={() => send({ gone: true }, true)} />
            )}
            {view === 'main' ? null : <Button testID="pupil-back" kind="soft" text={A.cancel} onPress={() => to(view === 'remove' ? 'settings' : 'main')} />}
          </SheetBody>
          <PlaceSheet who={moving ? x : null} data={data} title={t.acceptIn} onClose={() => setMoving(false)} onPick={(place) => send(place, false)} />
        </>
      ) : null}
    </BottomSheet>
  );
}

/** A student whose number the manager already has: he finds himself in with his first sign-in. */
function PupilForm({ data, staff, onDone, onCancel }: { data: Panel; staff: string; onDone: () => Promise<void>; onCancel: () => void }) {
  const st = useAcademy();
  const { now } = useApp();
  const [form, setForm] = useState<JoinForm>(EMPTY_FORM);
  const [country, setCountry] = useState(data.academy.country || st.country);
  const [phone, setPhone] = useState('');
  const [tried, setTried] = useState(false);
  const [placing, setPlacing] = useState(false);
  const { busy, error, run } = useWork();
  const t = A.manage.students;
  const code = countryOf(country)[1];
  const badPhone = phoneProblem(code, phone);
  const problems = joinProblems(form, dateKey(now), 1);
  return (
    <Card testID="pupil-form">
      <View style={k.gap}>
        <Hint>{t.addHint}</Hint>
        <Field label={t.phone} wrong={tried && badPhone && A.phone.problems[badPhone]}><PhoneField testID="pupil-phone" country={country} phone={phone} onCountry={setCountry} onPhone={setPhone} bad={tried && !!badPhone} label={t.phone} /></Field>
        <IdentityFields form={form} onChange={(x) => setForm({ ...form, ...x })} problems={tried ? problems : []} consent={t.guardianOk} who={t.gender} managed />
        {error ? <Wrong>{wordOfError(error)}</Wrong> : null}
        <View style={k.buttons}>
          <Button testID="pupil-next" flex busy={busy} text={A.join.next} onPress={() => {
            setTried(true);
            if (!badPhone && !problems.length) setPlacing(true);
          }} />
          <Button testID="pupil-cancel" flex kind="soft" text={A.cancel} onPress={onCancel} />
        </View>
      </View>
      <PlaceSheet who={placing ? { gender: form.gender as 'm' | 'f' } : null} data={data} title={t.acceptIn} onClose={() => setPlacing(false)} onPick={(place) => void run(async () => {
        await st.api.send('POST', 'students', { staff, phone: fullPhone(code, phone), name: tidyName(form.name), birth: birthOf(form), gender: form.gender, juz: form.juz ?? 0, guardian: tidyName(form.guardian), guardianOk: form.guardianOk, ...place });
        await onDone();
      })} />
    </Card>
  );
}

const l = StyleSheet.create({
  refuse: { paddingTop: 8 },
});
