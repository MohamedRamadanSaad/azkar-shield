/**
 * «إدخال الدرجات» (Mohamed, 26 Dec): everyone in the contest on one page, what the app counted of his azkar and
 * prayers beside his name, and a box for his recitation. One button keeps them all.
 */
import { useState } from 'react';
import { Text, View } from 'react-native';
import type { Contestant } from '../../domain/academy';
import { toWesternDigits } from '../../domain/arabic';
import { academyText as A } from '../../i18n/academy';
import { inLangDigits } from '../../i18n/format';
import { useUi } from '../useUi';
import { useContestants } from './committee';
import { Filtered } from './filter';
import { Asking, Button, Card, Hint, Input, NAVY, Page, StarCard, styles as k, tenths, whole, Wrong } from './kit';
import { contestStyles as s } from './sheets';
import { useAcademy, useWork } from './store';

/** How many go to the server at once. */
const TOGETHER = 5;

export function MarksPage({ id }: { id: string }) {
  const { tokens: c, f } = useUi();
  const { api } = useAcademy();
  const { data, error, reload } = useContestants(id);
  /** What was typed and is not kept yet, in whole marks. */
  const [typed, setTyped] = useState<Readonly<Record<string, string>>>({});
  const [saved, setSaved] = useState(false);
  const { busy, error: failed, run } = useWork();
  if (!data) return <Page testID="academy-marks"><Asking error={error} onRetry={reload} /></Page>;
  const { contest } = data;
  const max = contest.weights[0];
  const rows = [...data.rows].sort((a, b) => a.name.localeCompare(b.name, 'ar'));
  const shown = (r: Contestant) => typed[r.id] ?? (r.quran === null ? '' : String(Math.round(r.quran / 10)));
  const over = (r: Contestant) => Number(shown(r)) > max;
  // A half given elsewhere stays unless the number itself is changed.
  const changed = rows.filter((r) => shown(r) !== '' && shown(r) !== (r.quran === null ? '' : String(Math.round(r.quran / 10))));
  const total = (r: Contestant) => r.total - (r.quran ?? 0) + (changed.includes(r) ? Number(shown(r)) * 10 : (r.quran ?? 0));
  const save = () =>
    void run(async () => {
      try {
        for (let i = 0; i < changed.length; i += TOGETHER) await Promise.all(changed.slice(i, i + TOGETHER).map((r) => api.send('PUT', `contests/${id}/marks`, { student: r.id, quran: Number(shown(r)) * 10 })));
        setSaved(true);
      } finally {
        // What was kept is read back even when one of them failed, and what was not stays in its box.
        await reload().catch(() => undefined);
      }
    });
  const h = A.committee.marksHead;
  return (
    <Page
      testID="academy-marks"
      footer={
        rows.length ? (
          <>
            {failed ? <Wrong>{A.error(failed)}</Wrong> : null}
            {saved && !changed.length ? <Hint center testID="marks-saved">{A.committee.marksSaved}</Hint> : <Button testID="marks-save" busy={busy} disabled={!changed.length || rows.some(over)} text={A.committee.marksSave} onPress={save} />}
          </>
        ) : undefined
      }
    >
      <StarCard color={NAVY}>
        <Text accessibilityRole="header" style={k.onColor}>{whole(contest.name)}</Text>
        <Text style={k.onColorSub}>{whole(A.committee.marksHint(f.num(max)))}</Text>
      </StarCard>
      {rows.length ? (
        <Filtered id={`marks-${id}`} items={rows} nameOf={(r) => r.name} groups={[
          { id: 'mark', label: A.more.filter.state, quick: true, options: [{ value: 'no', label: A.more.filter.unmarked }, { value: 'yes', label: A.more.filter.marked }], has: (r, v) => (r.quran !== null) === (v === 'yes') },
        ]}>{(some) => (
          <Card>
            <View style={[s.row, { minHeight: 30, borderBottomWidth: 1, borderBottomColor: c.line }]}>
              <View style={k.words} />
              <Text maxFontSizeMultiplier={1} style={[s.headCell, { color: c.muted }]}>{h.azkar}</Text>
              <Text maxFontSizeMultiplier={1} style={[s.headCell, { color: c.muted }]}>{h.prayers}</Text>
              <Text maxFontSizeMultiplier={1} style={[s.headCell, s.markHead, { color: c.muted }]}>{h.quran}</Text>
            </View>
            {some.map((r, i) => (
              <View key={r.id} testID={`marks-${r.id}`} style={[s.row, i < some.length - 1 && { borderBottomWidth: 1, borderBottomColor: c.line }]}>
                <View style={k.words}>
                  <Text style={[k.rowTitle, { color: c.ink, fontSize: 14 }]}>{whole(r.name)}</Text>
                  <Text testID={`marks-total-${r.id}`} style={[k.rowSub, { color: c.muted }]}>{whole(A.committee.marksTotal(tenths(total(r), f)))}</Text>
                </View>
                <Text maxFontSizeMultiplier={1.1} style={[s.cell, { color: c.ink }]}>{tenths(r.azkar, f)}</Text>
                <Text maxFontSizeMultiplier={1.1} style={[s.cell, { color: c.ink }]}>{tenths(r.prayers, f)}</Text>
                <Input testID={`marks-quran-${r.id}`} value={inLangDigits(shown(r), f.num)} onChangeText={(v) => { setSaved(false); setTyped({ ...typed, [r.id]: toWesternDigits(v).replace(/\D/g, '') }); }} keyboardType="number-pad" maxLength={3} selectTextOnFocus accessibilityLabel={`${r.name}${A.comma}${A.committee.mark(f.num(max))}`} bad={over(r)} style={s.markBox} />
              </View>
            ))}
          </Card>
        )}</Filtered>
      ) : <Hint center>{A.committee.noOne}</Hint>}
      {rows.some(over) ? <Wrong testID="marks-wrong">{A.committee.mark(f.num(max))}</Wrong> : null}
    </Page>
  );
}
