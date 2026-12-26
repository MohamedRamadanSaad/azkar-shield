/** The guardian: his number on the student's page, and his children on his own. And the student's own attendance. */
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { fullPhone, phoneProblem, splitPhone, type Me } from '../../domain/academy';
import type { Grade } from '../../domain/academy';
import type { CameCount, ChildPage as Child } from '../../domain/academyFollow';
import { dateKey } from '../../domain/sessions';
import { academyText as A } from '../../i18n/academy';
import { useApp } from '../../state/AppState';
import { BottomSheet } from '../components/BottomSheet';
import { Icon } from '../components/Icon';
import { useUi } from '../useUi';
import { CAME_LOOK, cameWord } from './attendance';
import { circleWhen, wordOfError } from './circles';
import { AcademyCard, AcademyMark } from './look';
import { Asking, Button, Card, Check, dayOf, dayText, Field, Heading, Hint, HUES, Page, Pill, rangeText, Row, styles as k, Tile, whole, Wrong } from './kit';
import { ExamCard } from './exams';
import { NewsCard } from './news';
import { countryOf, PhoneField } from './phoneField';
import { pageStyles as p } from './sheets';
import { academy, useAcademy, useAsk, useWork } from './store';
import type { AcademyNav } from './views';

/** The last month: how often he came, and his last ten times, the newest first. */
export function CameCard({ title, came, gender }: { title: string; came: CameCount; gender: 'm' | 'f' }) {
  const { f } = useUi();
  const t = A.follow.came;
  const all = came.days.length;
  const last = [...came.days].reverse().slice(0, 8);
  return (
    <Card testID="came-card">
      <Row last lead={<Tile icon="calendar" hue={HUES.green} />} title={title} sub={all ? t.month(f.num(came.here + came.late), f.num(all)) : t.none} />
      {last.length ? (
        <View style={l.days}>
          {last.map(({ day, state }) => (
            <View key={day} accessible accessibilityLabel={`${f.dayMonth(dayOf(day))}${A.comma}${cameWord(state, gender)}`} style={[l.day, { backgroundColor: CAME_LOOK[state].color }]}>
              <Icon name={CAME_LOOK[state].icon} size={15} color="#FFFFFF" strokeWidth={2.6} />
              <Text maxFontSizeMultiplier={1.2} style={l.dayN}>{f.num(dayOf(day).getDate())}</Text>
            </View>
          ))}
        </View>
      ) : null}
    </Card>
  );
}

/** The guardian's number: written by the student, or by those who look after him. */
export function GuardianSheet({ student, phone: kept, visible, onClose, onSaved }: { student: string; phone: string; visible: boolean; onClose: () => void; onSaved: () => Promise<void> }) {
  const { tokens: c, rtl } = useUi();
  const { api, country: mine } = useAcademy();
  const start = splitPhone(kept);
  const [country, setCountry] = useState(start?.iso ?? mine);
  const [phone, setPhone] = useState(start?.local ?? '');
  const [tried, setTried] = useState(false);
  const { busy, error, run } = useWork();
  const t = A.follow.guardian;
  const code = countryOf(country)[1];
  const problem = phoneProblem(code, phone);
  const save = (to: string) =>
    void run(async () => {
      await api.send('PUT', `students/${student}/guardian`, { phone: to });
      await onSaved();
      onClose();
    });
  return (
    <BottomSheet visible={visible} onClose={onClose} background={c.bg} rtl={rtl} testID="guardian-sheet">
      <Text accessibilityRole="header" style={[k.sheetTitle, { color: c.ink }]}>{t.title}</Text>
      <Hint center>{t.hint}</Hint>
      <Field wrong={tried && problem && A.phone.problems[problem]}><PhoneField testID="guardian-phone" country={country} phone={phone} onCountry={setCountry} onPhone={setPhone} bad={tried && !!problem} label={t.title} /></Field>
      {error ? <Wrong>{wordOfError(error)}</Wrong> : null}
      <Button testID="guardian-save" busy={busy} text={t.save} onPress={() => {
        setTried(true);
        if (!problem) save(fullPhone(code, phone));
      }} />
      {kept ? <Button testID="guardian-remove" kind="danger" text={t.remove} onPress={() => save('')} /> : null}
    </BottomSheet>
  );
}

/** «أبناؤك»: each opens his page. Nothing where he guards nobody. */
export function ChildrenCard({ nav, onOpen }: { nav: AcademyNav; onOpen?: () => void }) {
  const children = useAcademy().me?.children ?? [];
  if (!children.length) return null;
  return (
    <Field label={A.follow.child.title}>
      <Card testID="my-children">
        {children.map((x, i) => (
          <Row key={x.id} testID={`child-${x.id}`} last={i === children.length - 1} lead={<Tile icon="careHeart" hue={HUES.violet} />} title={x.name} sub={x.academy} onPress={() => (onOpen?.(), nav.go({ at: 'child', id: x.id }))} />
        ))}
      </Card>
    </Field>
  );
}

export function ChildPage({ id }: { id: string }) {
  const { tokens: c, f } = useUi();
  const { now } = useApp();
  const me = useAcademy().me;
  const today = dateKey(now);
  const { data, error, reload } = useAsk<Child>(`children/${id}`, { day: today });
  const child = me?.children?.find((x) => x.id === id);
  const t = A.follow.child;
  if (!child || !data) return <Page testID="academy-child"><Asking error={child ? error : 'not_found'} onRetry={reload} /></Page>;
  return (
    <Page testID="academy-child">
      <AcademyCard look={child.look}>
        <View style={p.line}>
          <AcademyMark id={child.academyId} look={child.look} name={child.academy} />
          <View style={k.words}>
            <Text style={k.onColor}>{whole(child.academy)}</Text>
            <Text style={k.onColorSub}>{whole(A.home.teacher(child.teacher))}</Text>
          </View>
        </View>
      </AcademyCard>
      <Hint>{t.hint}</Hint>
      {data.circle ? <Card><Row last lead={<Tile icon="users" hue={HUES.green} />} title={data.circle.name} sub={circleWhen(data.circle, f) || undefined} /></Card> : null}
      <CameCard title={t.came} came={data.came} gender={child.gender} />
      <ExamCard exams={data.exams ?? []} />
      {data.exams?.some((x) => x.state === 'passed') ? (
        <Card testID="child-passed">
          {data.exams.filter((x) => x.state === 'passed').map((x, i, all) => <Row key={x.id} last={i === all.length - 1} lead={<Tile icon="school" hue={HUES.green} />} title={A.shine.exams.juzN(f.num(x.juz))} sub={dayText(x.day, today, f)} end={<Pill text={A.grade[x.grade as Grade]} />} />)}
        </Card>
      ) : null}
      <Heading>{t.week}</Heading>
      <Card>
        <Row lead={<Tile icon="sun" hue={HUES.amber} />} title={t.azkar} end={<Pill hue={HUES.amber} text={t.ofWeek(f.num(data.azkarDays))} />} />
        <Row last lead={<Tile icon="phone" hue={HUES.blue} />} title={t.open} end={<Pill hue={HUES.blue} text={t.ofWeek(f.num(data.openDays))} />} />
      </Card>
      <Heading>{t.wirds}</Heading>
      {data.wirds.length ? (
        <Card>
          {data.wirds.map((w, i) => (
            <Row key={w.id} last={i === data.wirds.length - 1} lead={<Tile icon={w.kind === 'new' ? 'book' : 'repeat'} hue={w.kind === 'new' ? HUES.blue : HUES.green} />} title={rangeText(w.from, w.to, f)} sub={w.state === 'done' ? t.done : w.due < today ? t.late : t.due(dayText(w.due, today, f))} end={w.state === 'done' ? <Check /> : undefined} />
          ))}
        </Card>
      ) : <Hint center>{t.noWirds}</Hint>}
      <Heading>{t.words}</Heading>
      {data.words.length ? (
        data.words.map((w) => (
          <Card key={w.at}>
            <Row last lead={<Tile icon="mic" hue={HUES.violet} />} title={rangeText(w.from, w.to, f)} sub={dayText(dateKey(new Date(w.at * 1000)), today, f)} end={w.grade ? <Pill hue={w.grade === 'repeat' ? HUES.amber : HUES.green} text={A.grade[w.grade as keyof typeof A.grade]} /> : undefined} />
            {w.reply ? <Text style={[k.hint, { color: c.ink, paddingBottom: 12 }]}>{whole(w.reply)}</Text> : null}
          </Card>
        ))
      ) : <Hint center>{t.noWords}</Hint>}
      {data.news.length ? (
        <>
          <Heading>{A.follow.news.title}</Heading>
          {data.news.map((x) => <NewsCard key={x.id} x={x} fresh={!x.seen} />)}
        </>
      ) : null}
    </Page>
  );
}

/** After a change on the server: who he is, read again. */
export const refreshMe = async () => {
  const { api } = academy.get();
  academy.set({ me: await api.get<Me>('me') });
};

const l = StyleSheet.create({
  days: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, paddingBottom: 14 },
  day: { width: 34, minHeight: 44, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  dayN: { color: '#FFFFFF', fontSize: 12, lineHeight: 18 },
});
