/** The month's report: the academy's (or a circle's, or a branch's) to share as a picture, and each student's to send to his guardian. */
import { useRef, useState } from 'react';
import { StyleSheet, Text, View, type HostInstance } from 'react-native';
import * as Sharing from 'expo-sharing';
import { captureRef } from 'react-native-view-shot';
import { cameShare, monthsBack, pagesDone, reportTotals, type Report, type ReportRow } from '../../domain/academyShine';
import { isManager } from '../../domain/academyManage';
import { dateKey } from '../../domain/sessions';
import { academyText as A } from '../../i18n/academy';
import type { Fmt } from '../../i18n/format';
import { GREG_MONTHS } from '../../i18n/format';
import { useApp } from '../../state/AppState';
import { FONTS } from '../theme';
import { useUi } from '../useUi';
import { usePanelIf } from './circles';
import { Asking, Avatar, Button, Card, Chips, Field, Heading, Hint, HUES, Page, Pill, Row, StarCard, styles as k, tenths, whole } from './kit';
import { AcademyMark } from './look';
import { useCircle } from './staff';
import { useAsk, useStaff, useWork } from './store';
import { openWhatsApp } from './whatsapp';

/** Pages to the half, as the language writes a half. */
const pages = (n: number, f: Fmt) => tenths(Math.round(n * 10), f);

export function ReportPage() {
  const { f, lang } = useUi();
  const { now } = useApp();
  const staff = useStaff();
  const manager = isManager(staff);
  const months = monthsBack(dateKey(now), 4);
  const [month, setMonth] = useState(months[0]);
  const [circle, setCircle] = useState('-');
  const [branch, setBranch] = useState('-');
  const { data, error, reload } = useAsk<Report>('report', { staff: staff.id, month });
  const circles = useCircle().data?.circles ?? [];
  const branches = usePanelIf(manager)?.branches ?? [];
  const ref = useRef<HostInstance>(null);
  const { busy, run } = useWork();
  const t = A.shine.report;
  const monthName = (m: string) => GREG_MONTHS[lang][Number(m.slice(5)) - 1];
  const inBranch = circles.filter((x) => branch === '-' || x.branch === branch);
  const rows = (data?.students ?? []).filter((s) => (branch === '-' || inBranch.some((x) => x.id === s.circleId)) && (circle === '-' || s.circleId === circle));
  const all = reportTotals(rows);
  const title = circle !== '-' ? circles.find((x) => x.id === circle)?.name : branch !== '-' ? branches.find((x) => x.id === branch)?.name : undefined;
  const share = (n: number | null) => (n === null ? t.noCame : `${f.num(n)}%`);
  const send = (s: ReportRow) => {
    const lines = [
      t.lineCame(share(cameShare(s.came))),
      t.lineFresh(pages(pagesDone(s, 'new'), f)),
      t.lineReview(pages(pagesDone(s, 'review'), f)),
      t.lineAzkar(f.num(s.azkarDays)),
      ...(s.juz.length ? [t.lineJuz(s.juz.map((n) => A.shine.exams.juzN(f.num(n))).join(A.comma))] : []),
    ];
    openWhatsApp(s.phone, t.text(s.name, monthName(month), staff.academy, lines.join('\n')));
  };
  return (
    <Page
      testID="academy-report"
      footer={rows.length ? (
        <Button testID="report-share" icon="share" busy={busy} text={t.share} onPress={() => void run(async () => {
          try {
            const uri = await captureRef(ref as never, { format: 'png', quality: 1, result: 'tmpfile' });
            if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(uri, { mimeType: 'image/png', dialogTitle: t.share });
          } catch {
            // The share sheet was closed, or the phone has none.
          }
        })} />
      ) : undefined}
    >
      <Field label={t.month}><Chips testID="report-month" label={t.month} options={months.map((m) => ({ value: m, label: monthName(m) }))} value={month} onPick={setMonth} /></Field>
      {branches.length ? <Field label={t.branch}><Chips testID="report-branch" label={t.branch} options={[{ value: '-', label: t.all }, ...branches.map((x) => ({ value: x.id, label: x.name }))]} value={branch} onPick={(v) => (setBranch(v), setCircle('-'))} /></Field> : null}
      {inBranch.length > 1 ? <Field label={t.circle}><Chips testID="report-circle" label={t.circle} options={[{ value: '-', label: t.all }, ...inBranch.map((x) => ({ value: x.id, label: x.name }))]} value={circle} onPick={setCircle} /></Field> : null}
      {!data ? <Asking error={error} onRetry={reload} /> : rows.length ? (
        <>
          <View ref={ref} collapsable={false}>
            <StarCard color="#0F6674" testID="report-card">
              <View style={l.head}>
                <AcademyMark id={staff.academyId} look={staff.look} name={staff.academy} size={46} />
                <View style={k.words}>
                  <Text style={k.onColor}>{whole(staff.academy)}</Text>
                  <Text style={k.onColorSub}>{whole([t.title, title, `${monthName(month)} ${f.num(Number(month.slice(0, 4)))}`].filter(Boolean).join(A.comma))}</Text>
                </View>
              </View>
              <View style={l.grid}>
                {[[f.num(all.students), t.students], [share(all.came), t.came], [pages(all.fresh, f), t.fresh], [pages(all.review, f), t.review], [f.num(all.juz), t.juz]].map(([n, text], i) => (
                  <View key={text} style={[l.box, i === 4 && l.wide]}>
                    <Text style={l.n}>{whole(n)}</Text>
                    <Text style={[k.onColorSub, l.center]}>{whole(text)}</Text>
                  </View>
                ))}
              </View>
            </StarCard>
          </View>
          <Heading>{t.each}</Heading>
          {rows.map((s) => (
            <Card key={s.id} testID={`report-${s.id}`}>
              <Row last lead={<Avatar name={s.name} />} title={s.name} sub={t.line(share(cameShare(s.came)), pages(pagesDone(s, 'new'), f), pages(pagesDone(s, 'review'), f))} end={s.juz.length ? <Pill hue={HUES.green} text={s.juz.map((n) => A.shine.exams.juzN(f.num(n))).join(A.comma)} /> : undefined} />
              {s.phone ? <Button testID={`report-send-${s.id}`} kind="soft" icon="whatsapp" text={t.send} onPress={() => send(s)} /> : null}
            </Card>
          ))}
        </>
      ) : <Hint center>{t.empty}</Hint>}
    </Page>
  );
}

const l = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 },
  box: { flexGrow: 1, flexBasis: '45%', borderRadius: 16, paddingVertical: 10, paddingHorizontal: 6, backgroundColor: 'rgba(255,255,255,0.14)' },
  wide: { flexBasis: '100%' },
  n: { fontFamily: FONTS.bold, fontSize: 24, lineHeight: 38, color: '#FFFFFF', textAlign: 'center' },
  center: { textAlign: 'center', alignSelf: 'center' },
});
