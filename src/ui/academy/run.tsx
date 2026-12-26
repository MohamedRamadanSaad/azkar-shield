/** The manager's quieter parts: how his teachers answer, the branches, the log, and the contest between the academies. */
import { useState } from 'react';
import { Text, View } from 'react-native';
import { tidyName } from '../../domain/academy';
import { isBehind, logWord, type Branch, type Cup, type LogLine, type TeacherWatch } from '../../domain/academyShine';
import { dateKey } from '../../domain/sessions';
import { addDaysToKey } from '../../domain/wird';
import { academyText as A } from '../../i18n/academy';
import { useApp } from '../../state/AppState';
import { useBackStep } from '../backSteps';
import { softLayout } from '../motion';
import { useUi } from '../useUi';
import { MorphButton, MorphForm, useFormMorph } from './morph';
import { usePanel, wordOfError } from './circles';
import { Filtered } from './filter';
import { DayPicker } from './DayPicker';
import { Asking, Avatar, Button, Card, dayOf, dayText, Field, Heading, Hint, HUES, Input, Page, Pill, Row, StarCard, styles as k, Tile, whole, Wrong } from './kit';
import { useAcademy, useAsk, useStaff, useWork } from './store';
import { openWhatsApp } from './whatsapp';

export function WatchPage() {
  const { f } = useUi();
  const { now } = useApp();
  const staff = useStaff();
  const { data, error, reload } = useAsk<{ teachers: readonly TeacherWatch[] }>('watch', { staff: staff.id });
  const t = A.shine.watch;
  if (!data) return <Page testID="academy-watch"><Asking error={error} onRetry={reload} /></Page>;
  const secs = now.getTime() / 1000;
  const list = [...data.teachers].sort((a, b) => Number(isBehind(b, secs)) - Number(isBehind(a, secs)) || b.waiting - a.waiting);
  return (
    <Page testID="academy-watch">
      <Hint>{t.hint}</Hint>
      {list.length ? <Filtered id="watch" items={list} nameOf={(x) => x.name} groups={[
        { id: 'late', label: A.more.filter.state, quick: true, options: [{ value: 'yes', label: A.more.filter.late }, { value: 'no', label: A.more.filter.onTime }], has: (x, v) => isBehind(x, secs) === (v === 'yes') },
      ]}>{(some) => some.map((x) => {
        const behind = isBehind(x, secs);
        return (
          <Card key={x.id} testID={`watch-${x.id}`}>
            <Row
              last
              lead={<Avatar name={x.name} />}
              title={x.name}
              sub={[
                x.waiting ? t.waiting(x.waiting, f.num(x.waiting)) : t.clear,
                ...(x.answered ? [t.answers(f.num(x.answered), f.num(Math.max(1, x.hours)))] : []),
                ...(x.cameDays ? [t.came(f.num(x.cameDays))] : []),
                x.seenAt ? t.seen(dayText(dateKey(new Date(x.seenAt * 1000)), dateKey(now), f)) : t.never,
              ].join('\n')}
              end={!x.active ? <Pill text={A.manage.staff.stopped} hue={HUES.red} /> : behind ? <Pill text={t.behind} hue={HUES.amber} /> : undefined}
            />
            {behind && x.phone ? <Button testID={`watch-write-${x.id}`} kind="soft" icon="whatsapp" text={t.write} onPress={() => openWhatsApp(x.phone, '')} /> : null}
          </Card>
        );
      })}</Filtered> : <Hint center>{t.none}</Hint>}
    </Page>
  );
}

export function BranchesPage() {
  const { f } = useUi();
  const { staff, data, error, reload } = usePanel();
  const [open, setOpen] = useState<string | null>(null);
  const t = A.shine.branches;
  const morph = useFormMorph();
  /** One changed in its own place only makes room; the new one comes out of its button. */
  const show = (id: string | null) => {
    if (id === null || id === 'new') return morph.turn(id !== null, () => setOpen(id));
    softLayout();
    setOpen(id);
  };
  useBackStep(open !== null, () => show(null));
  if (!data) return <Page testID="academy-branches"><Asking error={error} onRetry={reload} /></Page>;
  const branches = data.branches ?? [];
  const done = () => reload().then(() => show(null));
  return (
    <Page testID="academy-branches" footer={open === null ? <MorphButton morph={morph}><Button testID="branch-new" icon="plus" text={t.add} onPress={() => show('new')} /></MorphButton> : undefined}>
      {open === 'new' ? <MorphForm morph={morph}><BranchForm staff={staff.id} onDone={done} onCancel={() => show(null)} /></MorphForm> : null}
      {branches.length ? <Hint>{t.hint}</Hint> : open ? null : <Hint center>{t.none}</Hint>}
      {branches.map((x) => {
        if (open === x.id) return <BranchForm key={x.id} staff={staff.id} start={x} onDone={done} onCancel={() => show(null)} />;
        const n = data.circles.filter((c) => c.branch === x.id).length;
        return <Card key={x.id}><Row last testID={`branch-${x.id}`} lead={<Tile icon="pin" hue={HUES.blue} />} title={x.name} sub={[x.city, n ? t.circles(n, f.num(n)) : ''].filter(Boolean).join(A.comma) || undefined} onPress={() => show(x.id)} /></Card>;
      })}
    </Page>
  );
}

function BranchForm({ staff, start, onDone, onCancel }: { staff: string; start?: Branch; onDone: () => Promise<void>; onCancel: () => void }) {
  const { api } = useAcademy();
  const [x, setX] = useState({ name: start?.name ?? '', city: start?.city ?? '' });
  const [sure, setSure] = useState(false);
  const { busy, error, run } = useWork();
  const t = A.shine.branches;
  const send = (body: object) =>
    void run(async () => {
      await api.send('POST', start ? `branches/${start.id}` : 'branches', { staff, ...body });
      await onDone();
    });
  return (
    <Card testID="branch-form">
      <View style={k.gap}>
        <Field label={t.name}><Input testID="branch-name" value={x.name} onChangeText={(name) => setX({ ...x, name })} placeholder={t.example} maxLength={80} accessibilityLabel={t.name} /></Field>
        <Field label={t.city}><Input testID="branch-city" value={x.city} onChangeText={(city) => setX({ ...x, city })} maxLength={80} accessibilityLabel={t.city} /></Field>
        {sure ? <Hint>{t.removeAsk}</Hint> : null}
        {error ? <Wrong>{wordOfError(error)}</Wrong> : null}
        {sure ? null : <Button testID="branch-save" busy={busy} disabled={tidyName(x.name).length < 2} text={t.save} onPress={() => send({ name: tidyName(x.name), city: tidyName(x.city) })} />}
        <View style={k.buttons}>
          <Button testID="branch-cancel" flex kind="soft" text={A.cancel} onPress={() => (sure ? setSure(false) : onCancel())} />
          {start ? <Button testID="branch-remove" flex kind="danger" busy={busy && sure} text={sure ? t.removeYes : t.remove} onPress={() => (sure ? send({ gone: true }) : setSure(true))} /> : null}
        </View>
      </View>
    </Card>
  );
}

export function LogPage() {
  const { f } = useUi();
  const { now } = useApp();
  const staff = useStaff();
  const { data, error, reload } = useAsk<{ log: readonly LogLine[] }>('log', { staff: staff.id });
  const t = A.shine.log;
  if (!data) return <Page testID="academy-log"><Asking error={error} onRetry={reload} /></Page>;
  const today = dateKey(now);
  const dayAt = (x: LogLine) => dateKey(new Date(x.at * 1000));
  return (
    <Page testID="academy-log">
      <Hint>{t.hint}</Hint>
      {data.log.length ? <Filtered id="log" items={data.log} nameOf={(x) => `${x.what} ${x.who}`} groups={[
        { id: 'who', label: A.more.filter.who, quick: true, options: [...new Set(data.log.map((x) => x.who))].map((v) => ({ value: v, label: v })), has: (x, v) => x.who === v },
        { id: 'act', label: A.more.filter.act, options: [...new Set(data.log.map(logWord))].map((v) => ({ value: v, label: t.acts[v] })), has: (x, v) => logWord(x) === v },
      ]}>{(some) => [...new Set(some.map(dayAt))].map((day) => {
        const list = some.filter((x) => dayAt(x) === day);
        return (
          <Field key={day} label={dayText(day, today, f)}>
            <Card>
              {list.map((x, i) => (
                <Row key={x.id} testID={`log-${x.id}`} last={i === list.length - 1} title={x.what ? `${t.acts[logWord(x)]}: ${x.what}` : t.acts[logWord(x)]} sub={`${x.who}${A.comma}${f.clock(new Date(x.at * 1000))}`} />
              ))}
            </Card>
          </Field>
        );
      })}</Filtered> : <Hint center>{t.none}</Hint>}
    </Page>
  );
}

export function CupsPage() {
  const staff = useStaff();
  const { now } = useApp();
  const { data, error, reload } = useAsk<{ owner: boolean; cups: readonly Cup[] }>('cups', { staff: staff.id });
  const [adding, setAdding] = useState(false);
  const t = A.shine.cup;
  const morph = useFormMorph();
  const show = (on: boolean) => morph.turn(on, () => setAdding(on));
  useBackStep(adding, () => show(false));
  if (!data) return <Page testID="academy-cups"><Asking error={error} onRetry={reload} /></Page>;
  return (
    <Page testID="academy-cups" footer={data.owner && !adding ? <MorphButton morph={morph}><Button testID="cup-new" icon="plus" text={t.add} onPress={() => show(true)} /></MorphButton> : undefined}>
      {adding ? <MorphForm morph={morph}><CupForm today={dateKey(now)} onDone={() => reload().then(() => show(false))} onCancel={() => show(false)} /></MorphForm> : null}
      {data.cups.length ? data.cups.map((x) => <CupCard key={x.id} x={x} owner={data.owner} staff={staff.id} today={dateKey(now)} reload={reload} />) : adding ? null : <Hint center>{t.none}</Hint>}
      <Hint>{t.how}</Hint>
    </Page>
  );
}

function CupCard({ x, owner, staff, today, reload }: { x: Cup; owner: boolean; staff: string; today: string; reload: () => Promise<void> }) {
  const { f } = useUi();
  const { api } = useAcademy();
  const [sure, setSure] = useState(false);
  const { busy, error, run } = useWork();
  const t = A.shine.cup;
  const over = x.done || today > x.to;
  const send = (method: 'POST' | 'DELETE', body?: object) =>
    void run(async () => {
      await api.send(method, `cups/${x.id}`, body);
      await reload();
      setSure(false);
    });
  // Before it begins the owner may call it off; after its last day he fixes the order. Between them it is left alone.
  const mine = owner && !x.done && (today < x.from || today > x.to);
  return (
    <>
      <StarCard color="#8A5A12" testID={`cup-${x.id}`}>
        <Text accessibilityRole="header" style={k.onColor}>{whole(x.name)}</Text>
        <Text style={k.onColorSub}>{whole(`${t.dates(f.dayMonth(dayOf(x.from)), f.dayMonth(dayOf(x.to)))}${over ? `${A.comma}${t.done}` : ''}`)}</Text>
        <Text style={k.onColorSub}>{whole(x.entrants ? t.entrants(x.entrants, f.num(x.entrants)) : t.sub)}</Text>
        {x.prize ? <Text style={k.onColorSub}>{whole(t.prize(x.prize))}</Text> : null}
      </StarCard>
      {x.board.length ? (
        <>
          <Heading>{t.first}</Heading>
          <Card>
            {x.board.map((b, i) => <Row key={`${b.name}${i}`} last={i === x.board.length - 1} lead={<Tile icon="trophy" hue={i ? HUES.blue : HUES.amber} />} title={`${f.num(i + 1)}. ${b.name}`} end={<Pill text={t.share(f.num(b.share))} />} />)}
          </Card>
        </>
      ) : null}
      {x.entered ? <Hint testID="cup-mine">{`${t.entered}. ${x.place ? t.yours(f.num(x.place), f.num(x.share)) : t.few}`}</Hint> : null}
      {error ? <Wrong>{wordOfError(error)}</Wrong> : null}
      {over ? null : x.entered ? <Button testID="cup-leave" kind="soft" busy={busy} text={t.leave} onPress={() => send('POST', { staff, out: true })} /> : <Button testID="cup-enter" busy={busy} text={t.enter} onPress={() => send('POST', { staff })} />}
      {mine ? <Button testID="cup-end" kind="danger" busy={busy && sure} text={sure ? t.sure : today < x.from ? t.cancel : t.end} onPress={() => (sure ? send('DELETE') : setSure(true))} /> : null}
    </>
  );
}

function CupForm({ today, onDone, onCancel }: { today: string; onDone: () => Promise<void>; onCancel: () => void }) {
  const { api } = useAcademy();
  const [x, setX] = useState({ name: '', prize: '', from: addDaysToKey(today, 7), to: addDaysToKey(today, 36) });
  const { busy, error, run } = useWork();
  const t = A.shine.cup;
  const long = Math.round((dayOf(x.to).getTime() - dayOf(x.from).getTime()) / 86_400_000);
  const wrong = long < 6 || long > 120;
  return (
    <Card testID="cup-form">
      <View style={k.gap}>
        <Field label={t.name}><Input testID="cup-name" value={x.name} onChangeText={(name) => setX({ ...x, name })} placeholder={t.example} maxLength={80} accessibilityLabel={t.name} /></Field>
        <Field label={A.follow.table.from}><DayPicker testID="cup-from" label={A.follow.table.from} value={x.from} min={today} onPick={(from) => setX({ ...x, from })} /></Field>
        <Field label={A.follow.table.to}><DayPicker testID="cup-to" label={A.follow.table.to} value={x.to} min={x.from} onPick={(to) => setX({ ...x, to })} /></Field>
        <Field label={t.prizeAsk}><Input testID="cup-prize" value={x.prize} onChangeText={(prize) => setX({ ...x, prize })} maxLength={500} accessibilityLabel={t.prizeAsk} /></Field>
        {wrong ? <Wrong>{t.wrong}</Wrong> : error ? <Wrong>{wordOfError(error)}</Wrong> : null}
        <View style={k.buttons}>
          <Button testID="cup-save" flex busy={busy} disabled={wrong || tidyName(x.name).length < 2} text={t.save} onPress={() => void run(async () => {
            await api.send('POST', 'cups', { ...x, name: tidyName(x.name), prize: x.prize.trim() });
            await onDone();
          })} />
          <Button testID="cup-cancel" flex kind="soft" text={A.cancel} onPress={onCancel} />
        </View>
      </View>
    </Card>
  );
}
