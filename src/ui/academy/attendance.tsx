/** Who came to the circle, who is drifting away, and the timetable with its holidays (Mohamed, 25 Dec; the second stage). */
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { may, type CircleInfo } from '../../domain/academyManage';
import { CAME, firstMarks, holidayOn, lostWhy, nextState, type CameState, type Holiday, type Marks, type Sitting } from '../../domain/academyFollow';
import { ageOn, tidyName } from '../../domain/academy';
import { dateKey } from '../../domain/sessions';
import { addDaysToKey } from '../../domain/wird';
import { academyText as A } from '../../i18n/academy';
import { useApp } from '../../state/AppState';
import { Chevron } from '../components/Chevron';
import { Icon, type IconName } from '../components/Icon';
import { useBackStep } from '../backSteps';
import { FONTS, MIN_TOUCH } from '../theme';
import { useUi } from '../useUi';
import { MorphButton, MorphForm, useFormMorph } from './morph';
import { clockAt, wordOfError } from './circles';
import { DayPicker } from './DayPicker';
import { byAge, byCircle, byGender, Filtered } from './filter';
import { Asking, Avatar, Button, Card, Chips, dayOf, Field, Heading, Hint, HUES, Input, Numbers, Page, Pill, Row, styles as k, Tile, whole, Wrong } from './kit';
import { useCircle } from './staff';
import { useAcademy, useAsk, useStaff, useWork } from './store';
import type { AcademyNav } from './views';
import { openWhatsApp } from './whatsapp';

/** Each state has its own shape beside its colour: nobody has to tell green from red. */
export const CAME_LOOK: Readonly<Record<CameState, { icon: IconName; color: string }>> = {
  here: { icon: 'check', color: '#0E7A53' },
  late: { icon: 'clock', color: '#8A5A12' },
  away: { icon: 'close', color: '#B3261E' },
  excused: { icon: 'file', color: '#17568D' },
};
export const cameWord = (s: CameState, gender: 'm' | 'f') => (gender === 'f' ? A.follow.came.girls : A.follow.came.states)[s];

function StateMark({ state, gender }: { state: CameState; gender: 'm' | 'f' }) {
  const { icon, color } = CAME_LOOK[state];
  return (
    <View style={[l.mark, { backgroundColor: color }]}>
      <Icon name={icon} size={16} color="#FFFFFF" strokeWidth={2.6} />
      <Text maxFontSizeMultiplier={1.3} style={l.markText}>{whole(cameWord(state, gender))}</Text>
    </View>
  );
}

/** How far back a forgotten day may still be written: the server's BACK_DAYS. */
const BACK = 13;
/** «اليوم، السبت ٢٦ ديسمبر», with an arrow to the day before and one back: one line, so the names start high on the page. */
function DayTurn({ day, today, onTurn }: { day: string; today: string; onTurn: (day: string) => void }) {
  const { tokens: c, rtl, f } = useUi();
  const name = `${f.weekday(dayOf(day))}${A.comma}${f.dayMonth(dayOf(day))}`;
  const arrow = (n: 1 | -1, off: boolean) => (
    <Pressable testID={`came-day-${n > 0 ? 'next' : 'prev'}`} accessibilityRole="button" accessibilityLabel={n > 0 ? A.follow.came.after : A.follow.came.before} accessibilityState={{ disabled: off }} disabled={off} onPress={() => onTurn(addDaysToKey(day, n))} style={({ pressed }) => [l.arrow, { backgroundColor: c.cardAlt }, (pressed || off) && k.pressed]}>
      <Chevron direction={(n > 0) === rtl ? 'left' : 'right'} color={c.ink} />
    </Pressable>
  );
  return (
    <Card>
      <View style={l.turn}>
        {arrow(-1, day <= addDaysToKey(today, -BACK))}
        <Text testID="came-day" accessibilityLiveRegion="polite" style={[k.rowTitle, l.day, { color: c.ink }]}>{whole(day === today ? `${A.days.today}${A.comma}${name}` : name)}</Text>
        {arrow(1, day >= today)}
      </View>
    </Card>
  );
}

export function AttendancePage() {
  const { now } = useApp();
  const staff = useStaff();
  const today = dateKey(now);
  const { data, error, reload } = useCircle();
  const [day, setDay] = useState(today);
  const [picked, setPicked] = useState<string | null>(null);
  const t = A.follow.came;
  if (!data) return <Page testID="academy-attendance"><Asking error={error} onRetry={reload} /></Page>;
  const circles = data.circles ?? [];
  const loose = data.students.some((x) => !x.circleId);
  const options = [...circles.map((x) => ({ value: x.id, label: x.name })), ...(loose || !circles.length ? [{ value: '-', label: t.noCircle }] : [])];
  // The circle that meets that day comes first.
  const circle = picked ?? circles.find((x) => x.days.includes(dayOf(day).getDay()))?.id ?? options[0].value;
  const off = holidayOn(data.holidays ?? [], day);
  return (
    <DaySheet
      key={`${circle} ${day}`}
      staff={staff.id}
      academy={staff.academy}
      circle={circle === '-' ? '' : circle}
      name={circles.find((x) => x.id === circle)?.name ?? staff.academy}
      day={day}
      head={
        <>
          {options.length > 1 ? <Field label={t.circle}><Chips testID="came-circle" label={t.circle} options={options} value={circle} onPick={setPicked} /></Field> : null}
          <DayTurn day={day} today={today} onTurn={setDay} />
          {off ? <Hint>{t.holiday(off.name)}</Hint> : null}
        </>
      }
    />
  );
}

function DaySheet({ staff, academy, circle, name, day, head }: { staff: string; academy: string; circle: string; name: string; day: string; head: React.ReactNode }) {
  const { f } = useUi();
  const { api } = useAcademy();
  const { data, error, reload } = useAsk<{ students: readonly Sitting[]; written: boolean }>('attendance', { staff, circle, day });
  const { busy, error: failed, run } = useWork();
  /** What was pressed and is not saved yet. */
  const [mine, setMine] = useState<Marks>({});
  const t = A.follow.came;
  if (!data) return <Page testID="academy-attendance">{head}<Asking error={error} onRetry={reload} /></Page>;
  const list = data.students;
  // The filter goes by what is saved, so nobody leaves the page under the finger that marks him.
  const before = firstMarks(list);
  const marks: Marks = { ...before, ...mine };
  const count = (s: CameState) => f.num(list.filter((x) => marks[x.id] === s).length);
  const saved = data.written && !Object.keys(mine).length;
  const away = saved ? list.filter((x) => marks[x.id] === 'away') : [];
  const save = () =>
    void run(async () => {
      await api.send('PUT', 'attendance', { staff, circle, day, marks });
      await reload();
      setMine({});
    });
  return (
    <Page
      testID="academy-attendance"
      footer={
        list.length ? (
          <>
            {failed ? <Wrong>{wordOfError(failed)}</Wrong> : null}
            {saved ? <Hint center testID="came-saved">{t.saved}</Hint> : <Button testID="came-save" busy={busy} text={t.save} onPress={save} />}
          </>
        ) : undefined
      }
    >
      {head}
      {list.length ? (
        <>
          <Hint>{t.hint}</Hint>
          <Filtered id="came" items={list} nameOf={(x) => x.name} groups={[
            { id: 'state', label: A.more.filter.state, quick: true, options: CAME.map((s) => ({ value: s, label: t.states[s] })), has: (x, v) => before[x.id] === v },
            byGender(),
          ]}>{(some) => <Card>
            {some.map((x, i) => (
              <Row
                key={x.id}
                testID={`came-${x.id}`}
                last={i === some.length - 1}
                lead={<Avatar name={x.name} />}
                title={x.name}
                sub={x.awayRun > 1 ? t.run(x.awayRun, f.num(x.awayRun)) : undefined}
                label={`${x.name}${A.comma}${cameWord(marks[x.id], x.gender)}`}
                end={<StateMark state={marks[x.id]} gender={x.gender} />}
                onPress={() => setMine({ ...mine, [x.id]: nextState(marks[x.id]) })}
              />
            ))}
          </Card>}</Filtered>
          <Numbers items={CAME.map((s) => ({ n: count(s), text: t.states[s] }))} />
          {away.length ? (
            <Field label={t.absent}>
              {away.map((x) => (
                <Card key={x.id}>
                  <Row last lead={<Avatar name={x.name} />} title={x.name} sub={x.awayRun > 1 ? t.run(x.awayRun, f.num(x.awayRun)) : undefined} />
                  <Button testID={`tell-${x.id}`} kind="soft" icon="whatsapp" text={t.tell} onPress={() => openWhatsApp(x.phone, t.tellText(x.name, name, academy))} />
                </Card>
              ))}
            </Field>
          ) : null}
        </>
      ) : (
        <Hint center>{t.nobody}</Hint>
      )}
    </Page>
  );
}

export function LostPage({ nav }: { nav: AcademyNav }) {
  const { now } = useApp();
  const staff = useStaff();
  const { data, error, reload } = useCircle();
  const t = A.follow.lost;
  if (!data) return <Page testID="academy-lost"><Asking error={error} onRetry={reload} /></Page>;
  const list = data.students.map((x) => ({ x, why: lostWhy(x, dateKey(now), now.getTime() / 1000) })).filter((r) => r.why.length).sort((a, b) => b.why.length - a.why.length);
  return (
    <Page testID="academy-lost">
      <Hint>{t.hint}</Hint>
      {list.length ? (
        <Filtered id="lost" items={list} nameOf={({ x }) => x.name} groups={[
          { id: 'why', label: A.more.filter.reason, quick: true, options: Object.keys(t.why).map((w) => ({ value: w, label: t.why[w as keyof typeof t.why] })), has: ({ why }, v) => (why as readonly string[]).includes(v) },
          byCircle<(typeof list)[number]>(data.circles ?? [], ({ x }) => x.circleId ?? ''),
          { ...byGender<{ gender: string }>(), has: ({ x }, v) => x.gender === v },
          byAge<(typeof list)[number]>(({ x }) => ageOn(x.birth, dateKey(now))),
        ]}>{(some) => some.map(({ x, why }) => (
          <Card key={x.id} testID={`lost-${x.id}`}>
            <Row last lead={<Avatar name={x.name} />} title={x.name} sub={why.map((w) => t.why[w]).join('\n')} onPress={() => nav.go({ at: 'wird', id: x.id })} />
            {x.phone ? <Button testID={`lost-write-${x.id}`} kind="soft" icon="whatsapp" text={t.write} onPress={() => openWhatsApp(x.phone!, (x.gender === 'f' ? t.girlText : t.text)(x.name, staff.academy))} /> : null}
          </Card>
        ))}</Filtered>
      ) : (
        <Hint center testID="lost-none">{t.none}</Hint>
      )}
    </Page>
  );
}

export function TimetablePage({ nav }: { nav: AcademyNav }) {
  const { f } = useUi();
  const { now } = useApp();
  const staff = useStaff();
  const { api } = useAcademy();
  const { data, error, reload } = useCircle();
  const [adding, setAdding] = useState(false);
  const [sure, setSure] = useState<string | null>(null);
  const { busy, error: failed, run } = useWork();
  const t = A.follow.table;
  const morph = useFormMorph();
  const show = (on: boolean) => morph.turn(on, () => setAdding(on));
  useBackStep(adding, () => show(false));
  if (!data) return <Page testID="academy-table"><Asking error={error} onRetry={reload} /></Page>;
  const edit = may(staff, 'circles');
  const circles = data.circles ?? [];
  const off = data.holidays ?? [];
  const today = dateKey(now);
  const onDay = (d: number): CircleInfo[] => circles.filter((x) => x.days.includes(d)).sort((a, b) => (a.time || '99').localeCompare(b.time || '99'));
  // The week from today on, so the next circle is at the top.
  const week = Array.from({ length: 7 }, (_, i) => addDaysToKey(today, i)).map((day) => ({ day, list: onDay(dayOf(day).getDay()), off: holidayOn(off, day) })).filter((x) => x.list.length);
  return (
    <Page testID="academy-table" footer={edit && !adding ? <MorphButton morph={morph}><Button testID="holiday-new" icon="plus" text={t.add} onPress={() => show(true)} /></MorphButton> : undefined}>
      {adding ? <MorphForm morph={morph}><HolidayForm staff={staff.id} today={today} onDone={() => reload().then(() => show(false))} onCancel={() => show(false)} /></MorphForm> : null}
      {week.length ? (
        <Card>
          {week.map(({ day, list, off: h }, i) => (
            <Row
              key={day}
              testID={`table-${dayOf(day).getDay()}`}
              last={i === week.length - 1}
              title={day === today ? `${A.days.today}${A.comma}${f.weekday(dayOf(day))}` : f.weekday(dayOf(day))}
              sub={list.map((x) => (x.time ? `${x.name}${A.comma}${clockAt(x.time, f)}` : x.name)).join('\n')}
              end={h ? <Pill hue={HUES.amber} text={h.name} /> : undefined}
              onPress={edit ? () => nav.go({ at: 'circles' }) : undefined}
            />
          ))}
        </Card>
      ) : (
        <Hint center>{t.none}</Hint>
      )}
      <Heading>{t.off}</Heading>
      {failed ? <Wrong>{wordOfError(failed)}</Wrong> : null}
      {off.length ? (
        off.map((h: Holiday) => (
          <Card key={h.id}>
            <Row last testID={`holiday-${h.id}`} lead={<Tile icon="calendar" hue={HUES.amber} />} title={h.name} sub={h.from === h.to ? f.dayMonth(dayOf(h.from)) : t.span(f.dayMonth(dayOf(h.from)), f.dayMonth(dayOf(h.to)))} />
            {edit ? (
              <Button
                testID={`holiday-remove-${h.id}`}
                kind="danger"
                busy={busy && sure === h.id}
                text={sure === h.id ? t.removeYes : t.remove}
                onPress={() => {
                  if (sure !== h.id) return setSure(h.id);
                  void run(async () => {
                    await api.send('DELETE', `holidays/${h.id}`, { staff: staff.id });
                    await reload();
                    setSure(null);
                  });
                }}
              />
            ) : null}
          </Card>
        ))
      ) : (
        <Hint center>{t.noOff}</Hint>
      )}
      <Hint>{t.hint}</Hint>
    </Page>
  );
}

function HolidayForm({ staff, today, onDone, onCancel }: { staff: string; today: string; onDone: () => Promise<void>; onCancel: () => void }) {
  const { api } = useAcademy();
  const [x, setX] = useState({ name: '', from: today, to: today });
  const { busy, error, run } = useWork();
  const t = A.follow.table;
  const long = Math.round((dayOf(x.to).getTime() - dayOf(x.from).getTime()) / 86_400_000);
  const wrong = long < 0 || long > 90;
  return (
    <Card testID="holiday-form">
      <View style={k.gap}>
        <Field label={t.name}><Input testID="holiday-name" value={x.name} onChangeText={(name) => setX({ ...x, name })} placeholder={t.example} maxLength={80} accessibilityLabel={t.name} /></Field>
        {/* A new first day takes the last one with it when it would stand before it. */}
        <Field label={t.from}><DayPicker testID="holiday-from" label={t.from} value={x.from} min={today} onPick={(from) => setX({ ...x, from, to: x.to < from ? from : x.to })} /></Field>
        <Field label={t.to}><DayPicker testID="holiday-to" label={t.to} value={x.to} min={x.from} onPick={(to) => setX({ ...x, to })} /></Field>
        {wrong ? <Wrong>{t.wrong}</Wrong> : error ? <Wrong>{wordOfError(error)}</Wrong> : null}
        <View style={k.buttons}>
          <Button testID="holiday-save" flex busy={busy} disabled={wrong || tidyName(x.name).length < 2} text={t.save} onPress={() => void run(async () => {
            await api.send('POST', 'holidays', { staff, ...x, name: tidyName(x.name) });
            await onDone();
          })} />
          <Button testID="holiday-cancel" flex kind="soft" text={A.cancel} onPress={onCancel} />
        </View>
      </View>
    </Card>
  );
}

const l = StyleSheet.create({
  turn: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 8 },
  arrow: { width: MIN_TOUCH, height: MIN_TOUCH, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  day: { flex: 1, textAlign: 'center' },
  mark: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, minWidth: 92, minHeight: 36, paddingHorizontal: 10, borderRadius: 12 },
  markText: { fontFamily: FONTS.bold, fontSize: 13, lineHeight: 22, color: '#FFFFFF' },
});
