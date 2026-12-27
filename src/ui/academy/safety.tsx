/**
 * What Google Play asks for where people write to each other (27 Dec 2026, for the public version): the terms before
 * anyone is in, «إبلاغ» beside what others wrote, and «حظر». A report reaches the site's owner, not the academy.
 */
import { useState } from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import type { Me } from '../../domain/academy';
import { academyText as A } from '../../i18n/academy';
import { BottomSheet } from '../components/BottomSheet';
import { Icon } from '../components/Icon';
import { ACADEMY_PRIVACY_URL, ACADEMY_TERMS_URL } from '../links';
import { useUi } from '../useUi';
import { Button, Card, Check, Chips, Field, Hint, HUES, Input, Page, Row, SheetBody, styles as k, Tile, whole, Wrong } from './kit';
import { academy, currentStaff, currentStudent, useAcademy, useWork } from './store';

const open = (url: string) => void Linking.openURL(url).catch(() => undefined);

/** The two pages, and the box he ticks. */
export function Terms({ on, onChange }: { on: boolean; onChange: (on: boolean) => void }) {
  const t = A.safe;
  return (
    <Card testID="terms">
      <Row lead={<Check on={on} />} testID="terms-agree" checked={on} title={t.agree} onPress={() => onChange(!on)} />
      <Row testID="terms-open" lead={<Tile icon="book" hue={HUES.blue} />} title={t.terms} onPress={() => open(ACADEMY_TERMS_URL)} />
      <Row last testID="terms-privacy" lead={<Tile icon="shield" hue={HUES.green} />} title={t.privacy} onPress={() => open(ACADEMY_PRIVACY_URL)} />
    </Card>
  );
}

/** Whoever came in before there were terms, or by another door: once, before anything else. */
export function TermsGate() {
  const { tokens: c } = useUi();
  const { api, me } = useAcademy();
  const [on, setOn] = useState(false);
  const { busy, error, run } = useWork();
  const t = A.safe;
  return (
    <Page
      testID="academy-terms"
      footer={
        <>
          {error ? <Wrong>{A.error(error)}</Wrong> : null}
          <Button testID="terms-enter" text={t.enter} busy={busy} disabled={!on} onPress={() => void run(async () => {
            await api.send('POST', 'me/terms');
            academy.set({ me: { ...me!, terms: true } });
          })} />
        </>
      }
    >
      <Card>
        <View style={k.gap}>
          <Text accessibilityRole="header" style={[k.big, { color: c.ink }]}>{t.gateTitle}</Text>
          {t.gate.map((x) => (
            <View key={x} style={l.rule}>
              <Icon name="check" size={18} color={c.accent} />
              <Text style={[k.rowTitle, k.words, { color: c.ink }]}>{whole(x)}</Text>
            </View>
          ))}
        </View>
      </Card>
      <Terms on={on} onChange={setOn} />
    </Page>
  );
}

export type ReportKind = keyof typeof A.safe.reportWhat;
type Why = keyof typeof A.safe.whys;
export interface ReportTarget {
  readonly kind: ReportKind;
  readonly id: string;
  /** Whose it is, when we know. */
  readonly name?: string;
}

/** «إبلاغ»: small and quiet, under what it is about. */
export function Report(x: ReportTarget) {
  const { tokens: c } = useUi();
  const [on, setOn] = useState(false);
  return (
    <>
      <Pressable
        testID={`report-${x.kind}-${x.id}`}
        accessibilityRole="button"
        accessibilityLabel={`${A.safe.report}${A.comma}${x.name ?? A.safe.reportWhat[x.kind]}`}
        hitSlop={8}
        onPress={() => setOn(true)}
        style={({ pressed }) => [l.report, pressed && k.pressed]}
      >
        <Icon name="flag" size={16} color={c.muted} />
        <Text style={[k.rowSub, l.reportText, { color: c.muted }]}>{A.safe.report}</Text>
      </Pressable>
      <ReportSheet visible={on} onClose={() => setOn(false)} about={[x]} />
    </>
  );
}

/** `about`: one thing, or a few to choose from («المحفّظ» or «الأكاديمية»). */
export function ReportSheet({ visible, onClose, about }: { visible: boolean; onClose: () => void; about: readonly ReportTarget[] }) {
  const { tokens: c, rtl } = useUi();
  return (
    <BottomSheet visible={visible} onClose={onClose} background={c.bg} rtl={rtl} maxHeight="88%" testID="report-sheet">
      {visible ? <ReportForm about={about} onClose={onClose} /> : null}
    </BottomSheet>
  );
}

function ReportForm({ about, onClose }: { about: readonly ReportTarget[]; onClose: () => void }) {
  const { tokens: c } = useUi();
  const st = useAcademy();
  const as = st.session?.role === 'student' ? currentStudent(st) : currentStaff(st);
  const [at, setAt] = useState(about[0].id);
  const [why, setWhy] = useState<Why | null>(null);
  const [note, setNote] = useState('');
  const [block, setBlock] = useState(false);
  const [sent, setSent] = useState(false);
  const { busy, error, run } = useWork();
  const t = A.safe;
  const x = about.find((y) => y.id === at) ?? about[0];
  const person = x.kind !== 'academy';
  if (sent)
    return (
      <>
        <View style={[k.gap, l.done]}>
          <Tile icon="check" hue={HUES.green} size={52} />
          <Text testID="report-sent" accessibilityRole="header" style={[k.big, { color: c.ink }]}>{t.sent}</Text>
          <Hint center>{t.sentBody}</Hint>
        </View>
        <Button testID="report-done" text={A.done} onPress={onClose} />
      </>
    );
  return (
    <>
      <Text accessibilityRole="header" style={[k.sheetTitle, { color: c.ink }]}>{t.reportTitle}</Text>
      <SheetBody>
        {about.length > 1 ? (
          <Field label={t.who}><Chips testID="report-who" label={t.who} options={about.map((y) => ({ value: y.id, label: y.name ?? t.reportWhat[y.kind] }))} value={x.id} onPick={setAt} /></Field>
        ) : <Hint center>{whole([t.reportWhat[x.kind], x.name].filter(Boolean).join(A.comma))}</Hint>}
        <Chips testID="report-why" label={t.reportTitle} options={(Object.keys(t.whys) as Why[]).map((value) => ({ value, label: t.whys[value] }))} value={why} onPick={setWhy} />
        <Input testID="report-note" multiline value={note} onChangeText={setNote} maxLength={500} placeholder={t.note} accessibilityLabel={t.note} />
        {person ? <Card><Row last testID="report-block" checked={block} lead={<Check on={block} />} title={t.block} onPress={() => setBlock(!block)} /></Card> : null}
        <Hint>{t.goes}</Hint>
      </SheetBody>
      {error ? <Wrong>{A.error(error)}</Wrong> : null}
      <Button testID="report-send" busy={busy} disabled={!why || !as} text={t.send} onPress={() => void run(async () => {
        await st.api.send('POST', 'reports', { as: as!.id, kind: x.kind, id: x.kind === 'academy' ? '' : x.id, why, note: note.trim(), block: person && block });
        if (person && block) await academy.refresh().catch(() => undefined);
        setSent(true);
      })} />
      <Button testID="report-no" kind="soft" text={A.cancel} onPress={onClose} />
    </>
  );
}

/** In the account's settings: whom he blocked, and the way back. */
export function Blocks() {
  const st = useAcademy();
  const as = st.session?.role === 'student' ? currentStudent(st) : currentStaff(st);
  const { busy, error, run } = useWork();
  if (!as?.blocks?.length) return null;
  return (
    <Field label={A.safe.blocked}>
      <Card testID="blocks">
        {as.blocks.map((x, i) => (
          <Row key={x.id} last={i === as.blocks!.length - 1} title={x.name} end={
            <Button testID={`unblock-${x.id}`} kind="soft" busy={busy} text={A.safe.unblock} onPress={() => void run(async () => {
              await st.api.send<Pick<Me, 'phone'>>('DELETE', `blocks/${x.id}`, { as: as.id });
              await academy.refresh();
            })} />
          } />
        ))}
      </Card>
      {error ? <Wrong>{A.error(error)}</Wrong> : null}
    </Field>
  );
}

const l = StyleSheet.create({
  report: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', minHeight: 44, paddingEnd: 8 },
  reportText: { alignSelf: 'center', marginTop: 0 },
  rule: { flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
  done: { alignItems: 'center', paddingVertical: 12 },
});
