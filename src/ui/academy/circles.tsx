/** The circles of an academy: made, changed and shared by its manager, and seen by their teacher (Mohamed, 25 Dec). */
import qrcode from 'qrcode-generator';
import { useMemo, useRef, useState } from 'react';
import { Share, StyleSheet, Text, View } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';
import { tidyName } from '../../domain/academy';
import { INVITE_URL, may, type CircleInfo, type Panel } from '../../domain/academyManage';
import { academyText as A } from '../../i18n/academy';
import type { Fmt } from '../../i18n/format';
import { BottomSheet } from '../components/BottomSheet';
import { Segmented } from '../components/Segmented';
import { useBackStep } from '../backSteps';
import { softLayout } from '../motion';
import { FONTS } from '../theme';
import { useUi } from '../useUi';
import { MorphButton, MorphForm, useFormMorph } from './morph';
import { byTeacher, Filtered } from './filter';
import { PickSheet } from './join';
import { Asking, Button, Card, Chips, Field, Hint, HUES, Input, Opener, Page, Pill, Row, SheetBody, Stepper, styles as k, Tile, whole, Wrong } from './kit';
import { useAcademy, useAsk, useStaff, useWork } from './store';
import type { AcademyNav } from './views';

/** All a manager's pages ask one question, so a change on one shows on the others. */
export function usePanel() {
  const staff = useStaff();
  return { staff, ...useAsk<Panel>('manage', { staff: staff.id }) };
}
/** The manager's panel for a page a teacher may open too: he is not asked for what he may not see. */
export function usePanelIf(on: boolean): Panel | null {
  const staff = useStaff();
  return useAsk<Panel>(on ? 'manage' : null, { staff: staff.id }).data;
}
export const clockAt = (time: string, f: Fmt) => f.clock(new Date(2026, 0, 1, Number(time.slice(0, 2)), Number(time.slice(3))));
/** «السبت، الاثنين، ٥:٣٠ ص». The 4th of January 2026 was a Sunday. */
export const circleWhen = (x: Pick<CircleInfo, 'days' | 'time'>, f: Fmt) => [...(x.days.length === 7 ? [A.next.daily] : x.days.map((d) => f.weekday(new Date(2026, 0, 4 + d)))), ...(x.time ? [clockAt(x.time, f).replace(' ', '\u00A0')] : [])].join(A.comma);

/** A saved change is read back before its form closes, so the list never shows the old one. */
export const wordOfError = (error: string) => A.manage.errors[error] ?? A.error(error);

export function CirclesPage({ nav }: { nav: AcademyNav }) {
  const { f } = useUi();
  const { staff, data, error, reload } = usePanel();
  /** The one open for changes: its id, or 'new'. */
  const [open, setOpen] = useState<string | null>(null);
  const [invite, setInvite] = useState<CircleInfo | null>(null);
  const morph = useFormMorph();
  /** One changed in its own place only makes room; the new one comes out of its button. */
  const show = (id: string | null) => {
    if (id === null || id === 'new') return morph.turn(id !== null, () => setOpen(id));
    softLayout();
    setOpen(id);
  };
  useBackStep(open !== null, () => show(null));
  if (!data) return <Page testID="academy-circles"><Asking error={error} onRetry={reload} /></Page>;
  const t = A.manage.circles;
  const mayEdit = may(staff, 'circles');
  return (
    <Page testID="academy-circles" footer={open === null && mayEdit ? <MorphButton morph={morph}><Button testID="circle-new" icon="plus" text={t.add} onPress={() => show('new')} /></MorphButton> : undefined}>
      {open === 'new' ? <MorphForm morph={morph}><CircleForm data={data} staff={staff.id} onDone={() => reload().then(() => show(null))} onCancel={() => show(null)} /></MorphForm> : null}
      {data.circles.length || open === 'new' ? null : <Hint center>{t.none}</Hint>}
      <Filtered id="circles" items={data.circles} nameOf={(x) => x.name} groups={[
        byTeacher<CircleInfo>(data.staff.filter((s) => s.role === 'teacher'), (x) => x.teacherId),
        { id: 'way', label: t.way, quick: true, options: (['in', 'on'] as const).map((v) => ({ value: v, label: t.ways[v] })), has: (x, v) => x.way === v },
        { id: 'who', label: t.who, quick: true, options: (['all', 'm', 'f'] as const).map((v) => ({ value: v, label: A.manage.staff.whoAll[v] })), has: (x, v) => (x.students || 'all') === v },
        { id: 'branch', label: A.shine.branches.pick, options: (data.branches ?? []).map((b) => ({ value: b.id, label: b.name })), has: (x, v) => x.branch === v },
      ]}>{(some) => some.map((x) =>
        open === x.id ? (
          <CircleForm key={x.id} data={data} staff={staff.id} start={x} onDone={() => reload().then(() => show(null))} onCancel={() => show(null)} />
        ) : (
          <Card key={x.id}>
            <Row
              last
              testID={`circle-${x.id}`}
              lead={<Tile icon="users" hue={HUES.green} />}
              title={x.name}
              sub={[x.teacher || t.noTeacher, circleWhen(x, f)].filter(Boolean).join('\n')}
              end={!x.count && !x.seats ? undefined : <Pill hue={x.seats && x.count >= x.seats ? HUES.amber : HUES.green} text={t.count(f.num(x.count), x.seats ? f.num(x.seats) : '')} />}
              onPress={mayEdit ? () => show(x.id) : undefined}
            />
            <Button testID={`circle-invite-${x.id}`} kind="soft" icon="share" text={t.invite} onPress={() => setInvite(x)} />
          </Card>
        ),
      )}</Filtered>
      <InviteSheet circle={invite} academy={data.academy.name} onClose={() => setInvite(null)} />
      {data.staff.some((x) => x.role === 'teacher') || !may(staff, 'teachers') ? null : <Button testID="circles-teachers" kind="soft" icon="teacher" text={A.manage.staff.add.teacher} onPress={() => nav.go({ at: 'teachers' })} />}
    </Page>
  );
}

export const SLOTS = Array.from({ length: 48 }, (_, i) => `${String(Math.floor(i / 2)).padStart(2, '0')}:${i % 2 ? '30' : '00'}`);

function CircleForm({ data, staff, start, onDone, onCancel }: { data: Panel; staff: string; start?: CircleInfo; onDone: () => Promise<void>; onCancel: () => void }) {
  const { tokens: c, f } = useUi();
  const { api } = useAcademy();
  const [x, setX] = useState({ name: start?.name ?? '', teacher: start?.teacherId ?? '', days: start?.days ?? [], time: start?.time ?? '', seats: start?.seats ?? 0, way: start?.way ?? ('in' as 'in' | 'on'), meet: start?.meet ?? '', students: start?.students ?? ('' as '' | 'm' | 'f'), branch: start?.branch ?? '' });
  const [sheet, setSheet] = useState<'teacher' | 'time' | null>(null);
  const [sure, setSure] = useState(false);
  const { busy, error, run } = useWork();
  const t = A.manage.circles;
  const edit = (change: Partial<typeof x>) => setX({ ...x, ...change });
  const teachers = data.staff.filter((s) => s.role === 'teacher' && s.active);
  const colors = { track: c.cardAlt, active: c.accent, activeInk: c.onAccent, ink: c.ink };
  const send = (body: object) =>
    void run(async () => {
      await api.send('POST', start ? `circles/${start.id}` : 'circles', { staff, ...body });
      await onDone();
    });
  return (
    <Card testID="circle-form">
      <View style={k.gap}>
        <Field label={t.name}><Input testID="circle-name" value={x.name} onChangeText={(name) => edit({ name })} placeholder={t.example} maxLength={80} accessibilityLabel={t.name} /></Field>
        <Field label={t.teacher}>
          <Opener testID="circle-teacher" label={t.teacher} text={teachers.find((s) => s.id === x.teacher)?.name ?? (x.teacher ? (start?.teacher ?? null) : null)} hint={t.noTeacher} onPress={() => setSheet('teacher')} />
        </Field>
        <Field label={t.days}>
          <Chips testID="circle-days" label={t.days} options={[6, 0, 1, 2, 3, 4, 5].map((d) => ({ value: String(d), label: f.weekday(new Date(2026, 0, 4 + d)) }))} value={x.days.map(String)} onPick={(d) => edit({ days: x.days.includes(Number(d)) ? x.days.filter((y) => y !== Number(d)) : [...x.days, Number(d)] })} />
        </Field>
        <Field label={t.time}><Opener testID="circle-time" label={t.time} text={x.time ? clockAt(x.time, f) : null} hint={t.noTime} onPress={() => setSheet('time')} /></Field>
        <View style={l.seats}>
          <Text style={[k.label, k.words, { color: c.ink }]}>{whole(t.seats)}</Text>
          <Stepper testID="circle-seats" label={t.seats} value={x.seats} max={100} step={5} show={x.seats ? f.num(x.seats) : t.open} onChange={(seats) => edit({ seats })} />
        </View>
        <Field label={t.way}><Segmented testID="circle-way" fill label={t.way} value={x.way} onChange={(way) => (softLayout(), edit({ way }))} options={(['in', 'on'] as const).map((v) => ({ value: v, label: t.ways[v] }))} colors={colors} /></Field>
        {x.way === 'on' ? <Field label={t.meet}><Input testID="circle-meet" value={x.meet} onChangeText={(meet) => edit({ meet })} autoCapitalize="none" autoCorrect={false} keyboardType="url" maxLength={300} accessibilityLabel={t.meet} /></Field> : null}
        {data.branches?.length ? <Field label={A.shine.branches.pick}><Chips testID="circle-branch" label={A.shine.branches.pick} options={[{ value: '', label: A.shine.branches.noBranch }, ...data.branches.map((b) => ({ value: b.id, label: b.name }))]} value={x.branch} onPick={(branch) => edit({ branch })} /></Field> : null}
        <Field label={t.who}><Segmented testID="circle-who" fill label={t.who} value={x.students || 'all'} onChange={(v) => edit({ students: v === 'all' ? '' : v })} options={(['all', 'm', 'f'] as const).map((v) => ({ value: v, label: A.manage.staff.whoAll[v] }))} colors={colors} /></Field>
        {sure ? <Hint>{t.removeAsk}</Hint> : null}
        {error ? <Wrong>{wordOfError(error)}</Wrong> : null}
        {sure ? null : <Button testID="circle-save" busy={busy} disabled={tidyName(x.name).length < 2} text={t.save} onPress={() => send({ ...x, meet: x.way === 'on' ? x.meet.trim() : '' })} />}
        <View style={k.buttons}>
          <Button testID="circle-cancel" flex kind="soft" text={A.cancel} onPress={() => (sure ? setSure(false) : onCancel())} />
          {start ? <Button testID="circle-remove" flex kind="danger" busy={busy && sure} text={sure ? t.removeYes : t.remove} onPress={() => (sure ? send({ gone: true }) : setSure(true))} /> : null}
        </View>
      </View>
      <PickSheet testID="circle-teacher-list" visible={sheet === 'teacher'} onClose={() => setSheet(null)} title={t.teacher} options={[{ value: '', label: t.noTeacher }, ...teachers.map((s) => ({ value: s.id, label: s.name }))]} value={x.teacher} onPick={(teacher) => edit({ teacher })} />
      <PickSheet testID="circle-time-list" visible={sheet === 'time'} onClose={() => setSheet(null)} title={t.time} options={[{ value: '', label: t.noTime }, ...SLOTS.map((v) => ({ value: v, label: clockAt(v, f) }))]} value={x.time} onPick={(time) => edit({ time })} />
    </Card>
  );
}

/** The invitation: its code to read out, its square to photograph, and its link to send. */
export function InviteSheet({ circle, academy, onClose }: { circle: CircleInfo | null; academy: string; onClose: () => void }) {
  const { tokens: c, rtl } = useUi();
  const kept = useRef(circle);
  if (circle) kept.current = circle;
  const x = circle ?? kept.current;
  const t = A.manage.circles;
  const link = x ? `${INVITE_URL}${x.code}` : '';
  return (
    <BottomSheet visible={!!circle} onClose={onClose} background={c.bg} rtl={rtl} maxHeight="88%" testID="invite-sheet">
      {x ? (
        <>
          <Text accessibilityRole="header" style={[k.sheetTitle, { color: c.ink }]}>{x.name}</Text>
          <SheetBody>
            <Hint center>{t.inviteHint}</Hint>
            <View style={l.qr}><Qr text={link} /></View>
            <Text testID="invite-code-latin" selectable maxFontSizeMultiplier={1.3} style={[l.code, { color: c.ink }]}>{x.code}</Text>
          </SheetBody>
          <Button testID="invite-share" icon="share" text={t.share} onPress={() => void Share.share({ message: t.shareText(x.name, academy, link, x.code) }).catch(() => undefined)} />
        </>
      ) : null}
    </BottomSheet>
  );
}

const QR_SIZE = 176;
function Qr({ text }: { text: string }) {
  const { path, n } = useMemo(() => {
    const qr = qrcode(0, 'M');
    qr.addData(text);
    qr.make();
    const count = qr.getModuleCount();
    let d = '';
    for (let y = 0; y < count; y++) for (let x = 0; x < count; x++) if (qr.isDark(y, x)) d += `M${x} ${y}h1v1h-1z`;
    return { path: d, n: count };
  }, [text]);
  return (
    <Svg testID="invite-qr" accessibilityLabel={A.manage.circles.inviteTitle} width={QR_SIZE} height={QR_SIZE} viewBox={`-3 -3 ${n + 6} ${n + 6}`}>
      <Rect x={-3} y={-3} width={n + 6} height={n + 6} fill="#FFFFFF" />
      <Path d={path} fill="#17202B" />
    </Svg>
  );
}

/** On a teacher's page: his own circles, and their invitations. */
export function MyCircles({ circles, academy }: { circles: readonly CircleInfo[]; academy: string }) {
  const { f } = useUi();
  const [invite, setInvite] = useState<CircleInfo | null>(null);
  if (!circles.length) return null;
  return (
    <Field label={A.manage.circles.mine}>
      <Card>
        {circles.map((x, i) => (
          <Row key={x.id} testID={`my-circle-${x.id}`} last={i === circles.length - 1} lead={<Tile icon="users" hue={HUES.green} />} title={x.name} sub={circleWhen(x, f) || undefined} end={<Pill text={A.manage.circles.invite} />} onPress={() => setInvite(x)} />
        ))}
      </Card>
      <InviteSheet circle={invite} academy={academy} onClose={() => setInvite(null)} />
    </Field>
  );
}

const l = StyleSheet.create({
  seats: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8 },
  qr: { alignSelf: 'center', borderRadius: 16, overflow: 'hidden' },
  code: { fontFamily: FONTS.bold, fontSize: 26, lineHeight: 40, letterSpacing: 5, textAlign: 'center', writingDirection: 'ltr' },
});
