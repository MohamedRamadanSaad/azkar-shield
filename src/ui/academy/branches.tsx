/** «فروع المسابقة» for whoever runs the contests: the branches of one, adding and changing them, and the winners of each. */
import { useState } from 'react';
import { Text } from 'react-native';
import { byContest, DEFAULT_WINNERS, winnersOf, type Contestant, type StaffContest } from '../../domain/academy';
import { may } from '../../domain/academyManage';
import type { Amount } from '../../domain/bookPart';
import { academyText as A } from '../../i18n/academy';
import { useLibrary } from '../library/useLibrary';
import { useUi } from '../useUi';
import { useContestants } from './committee';
import { amountText, Asking, Button, Card, dayOf, Field, Heading, Hint, HUES, Input, NAVY, Page, Pill, Row, StarCard, Stepper, styles as k, tenths, Tile, whole, Wrong } from './kit';
import { amountBody, AmountPicker, goodAmount } from './parts';
import { contestStyles as s } from './sheets';
import { useAcademy, useAsk, useStaff, useWork } from './store';
import type { AcademyNav } from './views';

const hueOf = (x: StaffContest) => (x.book ? HUES.violet : HUES.green);

function useParts(id: string) {
  const staff = useStaff();
  const asked = useAsk<{ contests: StaffContest[] }>('contests', { staff: staff.id });
  // The list is the newest first; the branches stand in the order they were added.
  const all = asked.data ? (byContest([...asked.data.contests].reverse()).find((g) => g.some((x) => x.id === id)) ?? []) : null;
  return { ...asked, all };
}

export function ContestParts({ id, nav }: { id: string; nav: AcademyNav }) {
  const { f } = useUi();
  const staff = useStaff();
  const { all, error, reload } = useParts(id);
  if (!all) return <Page testID="contest-parts"><Asking error={error} onRetry={reload} /></Page>;
  if (!all.length) return <Page testID="contest-parts"><Hint center>{A.committee.none}</Hint></Page>;
  const [x] = all;
  const runs = may(staff, 'contests');
  return (
    <Page
      testID="contest-parts"
      footer={runs ? (
        <>
          {x.done ? null : <Button testID="part-add" icon="plus" text={A.parts.add} onPress={() => nav.go({ at: 'contestPart', id: x.id })} />}
          <Button testID="contest-edit" kind="soft" text={A.committee.edit} onPress={() => nav.go({ at: 'contestEdit', id: x.id })} />
        </>
      ) : undefined}
    >
      <StarCard color={NAVY}>
        <Text accessibilityRole="header" style={k.onColor}>{whole(x.name)}</Text>
        <Text style={k.onColorSub}>{whole(`${A.parts.count(all.length, f.num(all.length))}${A.comma}${A.contest.recite(f.dayMonth(dayOf(x.test)))}`)}</Text>
      </StarCard>
      <Card>
        {all.map((b, i) => (
          <Row
            key={b.id}
            testID={`contest-${b.id}`}
            last={i === all.length - 1}
            lead={<Tile icon="book" hue={hueOf(b)} />}
            title={b.branch || b.name}
            sub={`${amountText(b, f)}\n${A.parts.ages(b.ages?.[0] ?? 0, f.num(b.ages?.[0] ?? 0), b.ages?.[1] ?? 0, f.num(b.ages?.[1] ?? 0))}${A.comma}${A.committee.entrants(b.entrants, f.num(b.entrants))}`}
            end={runs && !b.done ? <Button testID={`part-edit-${b.id}`} kind="soft" text={A.parts.edit} onPress={() => nav.go({ at: 'contestPart', id: b.id, part: b.id })} /> : b.done ? <Pill hue={HUES.violet} text={A.contest.over} /> : undefined}
            onPress={() => nav.go({ at: 'contest', id: b.id })}
          />
        ))}
      </Card>
      <Hint>{x.done ? A.committee.announced : A.parts.shared}</Hint>
      {x.done ? (
        <>
          <Heading>{A.parts.winners}</Heading>
          {all.map((b) => <Winners key={b.id} contest={b} />)}
        </>
      ) : null}
    </Page>
  );
}

/** The first of a branch, under its name. */
function Winners({ contest }: { contest: StaffContest }) {
  const { f } = useUi();
  const { data } = useContestants(contest.id);
  const rows = data ? winnersOf(data.rows, contest.winners ?? DEFAULT_WINNERS, contest.weights[0] > 0) : [];
  return (
    <Card testID={`part-winners-${contest.id}`}>
      <Row last={!rows.length} lead={<Tile icon="trophy" hue={hueOf(contest)} />} title={contest.branch || contest.name} sub={data && !rows.length ? A.committee.noOne : undefined} />
      {rows.map(({ row, place }, i) => <Row key={row.id} last={i === rows.length - 1} title={row.name} sub={A.win.place(place, f.num(place))} end={<Pill hue={HUES.amber} text={tenths(row.total, f)} />} />)}
    </Card>
  );
}

/** The names of every branch's winners, for the one announcement of them all. */
export async function winnersOfAll(all: readonly StaffContest[], ask: (id: string) => Promise<{ rows: readonly Contestant[] }>, line: (place: number, name: string) => string): Promise<{ text: string; missing: number }> {
  const parts = await Promise.all(all.map(async (b) => {
    const { rows } = await ask(b.id);
    const names = winnersOf(rows, b.winners ?? DEFAULT_WINNERS, b.weights[0] > 0).map((x) => line(x.place, x.row.name));
    return { text: names.length ? [b.branch || b.name, ...names].join('\n') : '', missing: b.weights[0] ? rows.filter((r) => r.quran === null).length : 0 };
  }));
  return { text: parts.map((x) => x.text).filter(Boolean).join('\n\n'), missing: parts.reduce((n, x) => n + x.missing, 0) };
}

export function ContestPart({ id, part, nav }: { id: string; part?: string; nav: AcademyNav }) {
  const { all, error, reload } = useParts(id);
  if (!all) return <Page testID="contest-part"><Asking error={error} onRetry={reload} /></Page>;
  const contest = all.find((x) => x.id === (part ?? id)) ?? all[0];
  return contest ? <PartForm key={part ?? 'new'} contest={contest} editing={!!part} nav={nav} /> : <Page testID="contest-part"><Hint center>{A.committee.none}</Hint></Page>;
}

const OLDEST = 80;
function PartForm({ contest, editing, nav }: { contest: StaffContest; editing: boolean; nav: AcademyNav }) {
  const { tokens: c, f } = useUi();
  const { api } = useAcademy();
  const staff = useStaff();
  const { books } = useLibrary();
  const [name, setName] = useState(editing ? (contest.branch ?? '') : '');
  const [first, setFirst] = useState('');
  const [amount, setAmount] = useState<Amount>(editing ? { from: contest.from, to: contest.to, ...(contest.book ? { book: contest.book } : {}) } : { from: [78, 1], to: [114, 6] });
  const [ages, setAges] = useState<readonly [number, number]>(editing ? (contest.ages ?? [0, 0]) : [0, 0]);
  const [winners, setWinners] = useState(editing ? (contest.winners ?? DEFAULT_WINNERS) : DEFAULT_WINNERS);
  const { busy, error, run } = useWork();
  const alone = !contest.group;
  const crossed = ages[1] > 0 && ages[0] > ages[1];
  const good = name.trim() !== '' && (!alone || first.trim() !== '') && goodAmount(amount, books) && !crossed;
  const age = (i: 0 | 1, label: string, testID: string) => (
    <Row last={i === 1} title={label} end={<Stepper testID={testID} label={label} value={ages[i]} max={OLDEST} step={1} show={ages[i] ? f.num(ages[i]) : A.parts.anyAge} onChange={(n) => setAges(i ? [ages[0], n] : [n, ages[1]])} />} />
  );
  return (
    <Page
      testID="contest-part"
      footer={
        <>
          {error ? <Wrong>{A.error(error)}</Wrong> : null}
          <Button testID="part-save" busy={busy} disabled={!good} text={editing ? A.committee.save : A.parts.add} onPress={() => void run(async () => {
            await api.send('POST', `contests/${contest.id}/branches`, { staff: staff.id, ...(editing ? { id: contest.id } : {}), ...(alone ? { first: first.trim() } : {}), branch: name.trim(), ...amountBody(amount), ages, winners });
            nav.back();
          })} />
          {editing && !contest.entrants ? <Button testID="part-remove" kind="danger" disabled={busy} text={A.parts.remove} onPress={() => void run(async () => {
            await api.send('DELETE', `contests/${contest.id}`, { staff: staff.id });
            nav.back();
          })} /> : null}
        </>
      }
    >
      {alone ? (
        <>
          <Field label={A.parts.first}><Input testID="part-first" value={first} onChangeText={setFirst} maxLength={50} placeholder={A.parts.example} accessibilityLabel={A.parts.first} /></Field>
          <Hint>{A.parts.firstHint(amountText(contest, f))}</Hint>
        </>
      ) : null}
      <Field label={A.parts.name}><Input testID="part-title" value={name} onChangeText={setName} maxLength={50} placeholder={A.parts.example} accessibilityLabel={A.parts.name} /></Field>
      <Heading>{A.committee.range}</Heading>
      <AmountPicker value={amount} onChange={setAmount} />
      <Card>
        {age(0, A.parts.ageFrom, 'part-age-from')}
        {age(1, A.parts.ageTo, 'part-age-to')}
      </Card>
      {crossed ? <Wrong testID="part-ages-wrong">{A.parts.errors.bad_ages}</Wrong> : <Hint>{A.parts.ageHint}</Hint>}
      <Card>
        <Row last title={A.committee.winners} end={<Stepper testID="part-winners" label={A.committee.winners} value={winners} min={1} max={50} step={1} show={f.num(winners)} onChange={setWinners} />} />
      </Card>
      {editing && contest.entrants ? <Text style={[k.rowSub, s.centered, { color: c.muted }]}>{whole(A.committee.again)}</Text> : null}
    </Page>
  );
}
