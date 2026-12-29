/** A memorising plan: the teacher chooses how much and on which days, and the app spreads the portions and their revision. */
import { useMemo, useState } from 'react';
import { validRange, type Ayah, type CircleStudent, type TeacherWird } from '../../domain/academy';
import { PLAN_AMOUNTS, PLAN_WEEKS, planItems, type PlanAmount, type PlanChoice } from '../../domain/academyFollow';
import { dateKey } from '../../domain/sessions';
import { ayahIndex, refOf, TOTAL_AYAHS } from '../../domain/wird';
import { academyText as A } from '../../i18n/academy';
import { useApp } from '../../state/AppState';
import { Segmented } from '../components/Segmented';
import { useUi } from '../useUi';
import { wordOfError } from './circles';
import { Asking, Avatar, Button, Card, Chips, dayOf, dayText, Field, Hint, HUES, Page, amountText, rangeText, Row, Tile, Wrong } from './kit';
import { AyahField } from './RangePicker';
import { useCircle } from './staff';
import { useAcademy, useAsk, useWork } from './store';
import type { AcademyNav } from './views';

export function PlanPage({ id, nav }: { id: string; nav: AcademyNav }) {
  const { data, error, reload } = useCircle();
  const plan = useAsk<{ items: readonly TeacherWird[] }>(`plans/${id}`);
  if (!data || !plan.data) return <Page testID="academy-plan"><Asking error={error ?? plan.error} onRetry={() => (void reload(), void plan.reload())} /></Page>;
  const student = data.students.find((x) => x.id === id);
  if (!student) return <Page testID="academy-plan"><Hint center>{A.circle.noStudents}</Hint></Page>;
  const days = data.circles?.find((x) => x.id === student.circleId)?.days ?? [];
  return <PlanForm key={plan.data.items.length} student={student} items={plan.data.items} days={days.length ? days : [0, 2, 4]} off={data.holidays ?? []} reload={async () => void (await Promise.all([plan.reload(), reload()]))} nav={nav} />;
}

/** Where a new plan begins: at what is left of the one before, after his last wird, or at «عمّ» as children do. */
function startOf(student: CircleStudent, items: readonly TeacherWird[]): Ayah {
  const left = items.find((x) => x.kind === 'new' && x.state === 'open');
  if (left) return left.from;
  const last = student.lastWird?.kind === 'new' && !student.lastWird.book ? student.lastWird.to : null;
  if (last) {
    const g = ayahIndex(...last) + 1;
    if (g < TOTAL_AYAHS) return [refOf(g).sura, refOf(g).aya];
  }
  return [78, 1];
}

function PlanForm({ student, items, days, off, reload, nav }: { student: CircleStudent; items: readonly TeacherWird[]; days: readonly number[]; off: readonly { from: string; to: string }[]; reload: () => Promise<void>; nav: AcademyNav }) {
  const { tokens: c, f } = useUi();
  const { now } = useApp();
  const { api } = useAcademy();
  const today = dateKey(now);
  const [x, setX] = useState<PlanChoice>(() => ({ from: startOf(student, items), way: 'down', amount: 0.5, days, weeks: PLAN_WEEKS[0], review: 3 }));
  const [sure, setSure] = useState(false);
  const { busy, error, run } = useWork();
  const stopping = useWork();
  const t = A.follow.plan;
  const edit = (change: Partial<PlanChoice>) => setX({ ...x, ...change });
  const laid = useMemo(() => planItems(x, today, off), [x, today, off]);
  const fresh = laid.filter((i) => i.kind === 'new');
  const last = fresh.at(-1);
  const done = items.filter((i) => i.state === 'done').length;
  const open = items.length > done;
  const colors = { track: c.cardAlt, active: c.accent, activeInk: c.onAccent, ink: c.ink };
  const shown = laid.slice(0, 6);
  return (
    <Page
      testID="academy-plan"
      footer={
        <>
          {error ? <Wrong>{wordOfError(error)}</Wrong> : null}
          <Button testID="plan-start" busy={busy} disabled={!laid.length || !validRange(x.from, x.from)} text={open ? t.replace : t.start} onPress={() => void run(async () => {
            await api.send('POST', 'plans', { student: student.id, items: laid });
            await reload();
            nav.back();
          })} />
        </>
      }
    >
      <Card><Row last lead={<Avatar name={student.name} />} title={student.name} sub={student.lastWird ? A.circle.lastWird(amountText(student.lastWird, f)) : A.circle.noWird} /></Card>
      {open ? (
        <Card testID="plan-now">
          <Row last lead={<Tile icon="stats" hue={HUES.green} />} title={t.now} sub={`${t.done(f.num(done), f.num(items.length))}\n${t.againHint}`} />
          {sure ? <Hint>{t.stopAsk}</Hint> : null}
          {stopping.error ? <Wrong>{wordOfError(stopping.error)}</Wrong> : null}
          <Button testID="plan-stop" kind="danger" busy={stopping.busy} text={sure ? t.stopYes : t.stop} onPress={() => (sure ? void stopping.run(async () => {
            await api.send('DELETE', `plans/${student.id}`);
            await reload();
          }) : setSure(true))} />
        </Card>
      ) : null}
      <Field label={t.from}><AyahField testID="plan-from" label={t.from} value={x.from} onPick={(from) => edit({ from })} /></Field>
      <Field label={t.way}><Segmented testID="plan-way" fill lines={2} label={t.way} value={x.way} onChange={(way) => edit({ way })} options={(['down', 'up'] as const).map((v) => ({ value: v, label: t.ways[v] }))} colors={colors} /></Field>
      <Field label={t.amount}><Chips testID="plan-amount" label={t.amount} options={PLAN_AMOUNTS.map((v) => ({ value: String(v), label: t.amounts[v] }))} value={String(x.amount)} onPick={(v) => edit({ amount: Number(v) as PlanAmount })} /></Field>
      <Field label={t.days} wrong={!x.days.length && t.needDay}>
        <Chips testID="plan-days" label={t.days} options={[6, 0, 1, 2, 3, 4, 5].map((d) => ({ value: String(d), label: f.weekday(new Date(2026, 0, 4 + d)) }))} value={x.days.map(String)} onPick={(d) => edit({ days: x.days.includes(Number(d)) ? x.days.filter((y) => y !== Number(d)) : [...x.days, Number(d)] })} />
      </Field>
      <Field label={t.weeks}><Chips testID="plan-weeks" label={t.weeks} options={PLAN_WEEKS.map((n) => ({ value: String(n), label: t.weeksN(n, f.num(n)) }))} value={String(x.weeks)} onPick={(n) => edit({ weeks: Number(n) })} /></Field>
      <Field label={t.review}><Chips testID="plan-review" label={t.review} options={([0, 1, 3, 5] as const).map((n) => ({ value: String(n), label: t.reviews[n] }))} value={String(x.review)} onPick={(n) => edit({ review: Number(n) })} /></Field>
      {last ? (
        <Field label={t.preview}>
          <Card testID="plan-preview">
            {shown.map((i, n) => (
              <Row key={`${i.due}${i.kind}`} last={n === shown.length - 1} lead={<Tile icon={i.kind === 'new' ? 'book' : 'repeat'} hue={i.kind === 'new' ? HUES.blue : HUES.green} />} title={rangeText(i.from, i.to, f)} sub={`${i.kind === 'new' ? A.home.new : A.home.review}${A.comma}${dayText(i.due, today, f)}`} />
            ))}
          </Card>
          <Hint testID="plan-sum">{`${t.sum(fresh.length, f.num(fresh.length))}${A.comma}${t.ends(f.dayMonth(dayOf(last.due)), rangeText(last.from, last.to, f))}`}</Hint>
        </Field>
      ) : null}
    </Page>
  );
}
