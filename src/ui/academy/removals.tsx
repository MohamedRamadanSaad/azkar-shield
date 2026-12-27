/**
 * «طلبات الحذف» (Mohamed, 27 Dec): nothing of a person is erased at a press. What erases all stands in the settings,
 * behind a warning he agrees to; then the account stops, and waits here for the manager, whose word erases it.
 */
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import type { Me } from '../../domain/academy';
import type { Removal } from '../../domain/academyManage';
import { dateKey } from '../../domain/sessions';
import { academyText as A } from '../../i18n/academy';
import { useApp } from '../../state/AppState';
import { useUi } from '../useUi';
import { wordOfError } from './circles';
import { Asking, Avatar, Button, Card, Check, dayText, Hint, HUES, Page, Pill, Row, styles as k, Tile, Wrong } from './kit';
import { AcademyMark } from './look';
import { academy, currentStudent, useAcademy, useAsk, useStaff, useWork } from './store';
import type { AcademyNav } from './views';
import { openWhatsApp } from './whatsapp';

/** The warning, his agreement, and only then the button. */
export function AskRemoval({ testID, warn, busy, error, onSend }: { testID: string; warn: string; busy: boolean; error: string | null; onSend: () => void }) {
  const [agreed, setAgreed] = useState(false);
  const t = A.gone;
  return (
    <>
      <Wrong testID={`${testID}-warn`}>{warn}</Wrong>
      <Pressable testID={`${testID}-agree`} accessibilityRole="checkbox" accessibilityState={{ checked: agreed }} accessibilityLabel={t.agree} onPress={() => setAgreed(!agreed)}>
        <Row last lead={<Check on={agreed} />} title={t.agree} />
      </Pressable>
      {error ? <Wrong>{wordOfError(error)}</Wrong> : null}
      <Button testID={`${testID}-send`} kind="danger" icon="trash" busy={busy} disabled={!agreed} text={t.send} onPress={onSend} />
    </>
  );
}

/** A person's settings, in the manager's sheet: what stops him for a while, and at the end what deletes him. */
export function PersonSettings({ testID, title, onAsk, children }: { testID: string; title: string; onAsk: () => void; children?: React.ReactNode }) {
  return (
    <>
      {children}
      <Card><Row last testID={testID} lead={<Tile icon="trash" hue={HUES.red} />} title={title} onPress={onAsk} /></Card>
    </>
  );
}

export function RemovalsPage({ nav }: { nav: AcademyNav }) {
  const { f } = useUi();
  const { now } = useApp();
  const { api } = useAcademy();
  const staff = useStaff();
  const { data, error, reload } = useAsk<{ removals: readonly Removal[] }>('removals', { staff: staff.id });
  const [sure, setSure] = useState<string | null>(null);
  const work = useWork();
  const t = A.gone;
  if (!data) return <Page testID="academy-removals"><Asking error={error} onRetry={reload} /></Page>;
  const today = dateKey(now);
  const answer = (x: Removal, word: 'remove' | 'keep') =>
    void work.run(async () => {
      try {
        await api.send('POST', `removals/${x.id}`, { staff: staff.id, answer: word });
      } finally {
        await reload();
      }
      setSure(null);
    });
  return (
    <Page testID="academy-removals">
      <Hint>{data.removals.length ? t.lead : t.none}</Hint>
      {work.error ? <Wrong>{wordOfError(work.error)}</Wrong> : null}
      {data.removals.map((x) => (
        <Card key={x.id} testID={`removal-${x.id}`}>
          <Row lead={<Avatar name={x.name} />} title={x.name} sub={[t.kinds[x.kind], x.phone && `\u2066+${x.phone}\u2069`].filter(Boolean).join(A.comma)} />
          {x.students.length > 1 ? <Row lead={<Tile icon="users" hue={HUES.green} />} title={A.students(x.students.length, f.num(x.students.length))} sub={x.students.join(A.comma)} /> : null}
          <Row last lead={<Tile icon="clock" hue={HUES.amber} />} title={x.own ? t.own : t.by(x.by)} sub={dayText(dateKey(new Date(x.at * 1000)), today, f)} />
          <View style={k.gap}>
            {x.own ? <Hint>{t.his}</Hint> : null}
            {x.teaches ? (
              <>
                <Wrong>{A.manage.errors.has_students}</Wrong>
                <Button testID={`removal-teachers-${x.id}`} kind="soft" icon="teacher" text={t.toTeachers} onPress={() => nav.go({ at: 'teachers' })} />
              </>
            ) : null}
            {sure === x.id ? <Wrong testID={`removal-sure-${x.id}`}>{t.sure}</Wrong> : null}
            <View style={[k.buttons, { flexWrap: 'wrap' }]}>
              {x.phone ? <Button testID={`removal-write-${x.id}`} flex kind="soft" icon="whatsapp" text={A.manage.students.write} onPress={() => openWhatsApp(x.phone, '')} /> : null}
              {x.own ? null : <Button testID={`removal-keep-${x.id}`} flex kind="soft" disabled={work.busy} text={t.keep} onPress={() => answer(x, 'keep')} />}
            </View>
            {x.teaches ? null : <Button testID={`removal-yes-${x.id}`} kind="danger" icon="trash" busy={work.busy && sure === x.id} text={sure === x.id ? t.yes : t.approve} onPress={() => (sure === x.id ? answer(x, 'remove') : setSure(x.id))} />}
          </View>
        </Card>
      ))}
    </Page>
  );
}

/** What the one who is stopped sees, in one academy or in all of them: why, since when, and his way back if he asked himself. */
export function Stopped({ nav }: { nav: AcademyNav }) {
  const { tokens: c, f } = useUi();
  const { now } = useApp();
  const st = useAcademy();
  const { busy, error, run } = useWork();
  const back = useWork();
  const student = currentStudent(st);
  const all = st.me?.removing ?? null;
  const own = !!all || !!student?.removing?.own;
  const at = all?.at ?? student?.removing?.at;
  const t = A.gone;
  return (
    <Page
      testID="academy-stopped"
      footer={
        <>
          {error || back.error ? <Wrong>{wordOfError((error ?? back.error)!)}</Wrong> : null}
          {own ? <Button testID="stopped-stay" busy={back.busy} text={t.stay} onPress={() => void back.run(async () => academy.set({ me: await st.api.send<Me>('POST', all ? 'me/stay' : `students/${student!.id}/stay`) }))} /> : null}
          <Button testID="stopped-check" kind="soft" icon="restart" busy={busy} text={t.check} onPress={() => void run(academy.refresh)} />
        </>
      }
    >
      <Card>
        <View style={[k.gap, { alignItems: 'center' }]}>
          {student ? <AcademyMark id={student.academyId} look={student.look} name={student.academy} size={92} /> : <Tile icon="pause" hue={HUES.red} size={64} />}
          <Text accessibilityRole="header" style={[k.big, { color: c.ink }]}>{t.stopped}</Text>
          {student ? <Pill hue={HUES.red} text={student.name} /> : null}
          <Hint center>{own ? t.stoppedOwn : t.stoppedBy}</Hint>
          {at ? <Hint center>{t.since(dayText(dateKey(new Date(at * 1000)), dateKey(now), f))}</Hint> : null}
        </View>
      </Card>
      {all ? (
        <Card><Row last testID="stopped-out" lead={<Tile icon="external" hue={HUES.blue} />} title={A.more.account.out} sub={A.more.account.outBody} onPress={() => void st.api.send('POST', 'logout').catch(() => undefined).then(() => academy.leave()).then(nav.home)} /></Card>
      ) : (
        <Card><Row last testID="academy-account-row" lead={<Tile icon="userCircle" hue={HUES.blue} />} title={student?.name ?? ''} sub={A.home.accountHint} onPress={() => nav.go({ at: 'account' })} /></Card>
      )}
    </Page>
  );
}
