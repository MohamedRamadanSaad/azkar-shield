/** The request to join: the student, what he holds and whom he follows, then waiting for the answer. */
import { useMemo, useState } from 'react';
import { FlatList, Pressable, Text, View } from 'react-native';
import { SAHABA, type Sahabi } from '../../data/sahaba';
import { ageOn, birthOf, fold, joinProblems, SCHOOL_YEARS, tidyName, type JoinField, type JoinForm, type Me, type OwnStudent, type Teacher } from '../../domain/academy';
import { dateKey } from '../../domain/sessions';
import { inLangDigits } from '../../i18n/format';
import { sahabiIn, sahabiName, withRad } from '../../data/sahabaI18n';
import { academyText as A, MUTUN } from '../../i18n/academy';
import { useApp } from '../../state/AppState';
import { BottomSheet } from '../components/BottomSheet';
import { Segmented } from '../components/Segmented';
import { softCard } from '../theme';
import { useBackStep } from '../backSteps';
import { useUi } from '../useUi';
import { AccountSheet } from './account';
import { AcademyMark } from './look';
import { Asking, Button, Card, Check, Chips, Field, Hint, HUES, Input, Opener, Page, Pill, Row, SheetBody, styles as k, Tile, Wrong } from './kit';
import { pageStyles as p } from './sheets';
import { academy, currentStudent, useAcademy, useAsk, useWork } from './store';
import type { AcademyNav } from './views';

const edit = (change: Partial<JoinForm>) => academy.set({ form: { ...academy.get().form, ...change } });

/** A list to pick one from. */
export function PickSheet<T extends string>({ visible, onClose, title, options, value, onPick, testID }: { visible: boolean; onClose: () => void; title: string; options: readonly { value: T; label: string; sub?: string }[]; value: string; onPick: (v: T) => void; testID: string }) {
  const { tokens: c, rtl } = useUi();
  return (
    <BottomSheet visible={visible} onClose={onClose} background={c.bg} rtl={rtl} maxHeight="80%" testID={testID}>
      <Text style={[k.sheetTitle, { color: c.ink }]}>{title}</Text>
      <FlatList
        data={options}
        keyExtractor={(x) => x.value}
        style={p.listBox}
        initialNumToRender={16}
        renderItem={({ item }) => (
          <Pressable
            testID={`${testID}-${item.value}`}
            accessibilityRole="radio"
            accessibilityState={{ selected: item.value === value }}
            accessibilityLabel={item.sub ? `${item.label}${A.comma}${item.sub}` : item.label}
            onPress={() => {
              onPick(item.value);
              onClose();
            }}
            style={({ pressed }) => [p.option, { borderBottomColor: c.line }, pressed && k.pressed]}
          >
            <View style={k.words}>
              <Text style={[k.rowTitle, { color: c.ink }]}>{item.label}</Text>
              {item.sub ? <Text style={[k.rowSub, { color: c.muted }]}>{item.sub}</Text> : null}
            </View>
            {item.value === value ? <Check /> : null}
          </Pressable>
        )}
      />
    </BottomSheet>
  );
}

export function Join({ nav }: { nav: AcademyNav }) {
  const { tokens: c, f } = useUi();
  const { now } = useApp();
  const st = useAcademy();
  const { form } = st;
  const today = dateKey(now);
  // Nothing was sent yet: back is to who he is, not out of the academies.
  useBackStep(!currentStudent(st), () => academy.set({ choosing: 'role', signUp: false }));
  const [tried, setTried] = useState(false);
  const [sheet, setSheet] = useState<'grade' | 'teacher' | null>(null);
  const { data, error, reload } = useAsk<{ teachers: Teacher[] }>('teachers', { academy: st.session?.academyId ?? '' });
  const problems = joinProblems(form, today, 1);
  const wrong = (x: JoinField) => tried && problems.includes(x) && A.join.problems[x];
  const birth = birthOf(form);
  const age = birth ? ageOn(birth, today) : null;
  const child = age !== null && age >= 3 && age < 18;
  const teachers = (data?.teachers ?? []).filter((x) => !x.students || x.students === form.gender);
  const teacher = teachers.find((x) => x.id === form.teacher);
  if (!data) return <Page testID="academy-join"><Asking error={error} onRetry={reload} /></Page>;
  const date = (key: 'day' | 'month' | 'year', label: string, max: number) => (
    <View style={p.third}>
      <Input testID={`join-${key}`} value={inLangDigits(form[key], f.num)} onChangeText={(v) => edit({ [key]: inLangDigits(v, String) })} keyboardType="number-pad" maxLength={max} placeholder={label} accessibilityLabel={`${A.join.birth}${A.comma}${label}`} bad={!!wrong('birth')} />
    </View>
  );
  return (
    <Page
      testID="academy-join"
      footer={
        <>
          {tried && problems.length ? <Wrong testID="join-fix">{A.join.fix}</Wrong> : null}
          <Button
            testID="join-next"
            text={A.join.next}
            onPress={() => {
              setTried(true);
              if (!problems.length) nav.go({ at: 'join2' });
            }}
          />
        </>
      }
    >
      <Field label={A.join.name} wrong={wrong('name')}>
        <Input testID="join-name" value={form.name} onChangeText={(name) => edit({ name })} maxLength={80} accessibilityLabel={A.join.name} bad={!!wrong('name')} autoComplete="off" />
      </Field>
      <Field label={age !== null && age >= 3 && age <= 100 ? `${A.join.birth}${A.comma}${A.years(age, f.num(age))}` : A.join.birth} wrong={wrong('birth')}>
        <View style={p.three}>
          {date('day', A.join.day, 2)}
          {date('month', A.join.month, 2)}
          {date('year', A.join.year, 4)}
        </View>
      </Field>
      <Field label={A.join.grade} wrong={wrong('grade')}>
        <Opener testID="join-grade" label={A.join.grade} text={form.grade ? A.join.grades[form.grade] : null} hint={A.pick} bad={!!wrong('grade')} onPress={() => setSheet('grade')} />
      </Field>
      <Field label={A.join.who} wrong={wrong('gender')}>
        <Segmented
          testID="join-gender"
          fill
          label={A.join.who}
          options={[{ value: 'm', label: A.join.m }, { value: 'f', label: A.join.f }]}
          value={form.gender}
          onChange={(gender) => edit({ gender, teacher: '' })}
          colors={{ track: c.cardAlt, active: c.accent, activeInk: c.onAccent, ink: c.ink }}
        />
      </Field>
      <Field label={A.join.teacher} wrong={wrong('teacher')}>
        {form.gender ? <Opener testID="join-teacher" label={A.join.teacher} text={teacher ? `${teacher.name}${A.comma}${teacher.circle}` : null} hint={A.pick} bad={!!wrong('teacher')} onPress={() => setSheet('teacher')} /> : <Hint>{A.join.noTeacher}</Hint>}
      </Field>
      {child ? (
        <>
          <Field label={A.join.guardian} wrong={wrong('guardian')}>
            <Input testID="join-guardian" value={form.guardian} onChangeText={(guardian) => edit({ guardian })} maxLength={80} accessibilityLabel={A.join.guardian} bad={!!wrong('guardian')} />
          </Field>
          <Card>
            <Pressable testID="join-guardian-ok" accessibilityRole="checkbox" accessibilityState={{ checked: form.guardianOk }} accessibilityLabel={A.join.guardianOk} onPress={() => edit({ guardianOk: !form.guardianOk })} style={[p.line, { minHeight: 44 }]}>
              <Check on={form.guardianOk} />
              <Text style={[k.rowTitle, k.words, { color: c.ink, alignSelf: 'center' }]}>{A.join.guardianOk}</Text>
            </Pressable>
            {wrong('guardianOk') ? <Wrong>{A.join.problems.guardianOk}</Wrong> : null}
          </Card>
        </>
      ) : null}
      <PickSheet testID="grade" visible={sheet === 'grade'} onClose={() => setSheet(null)} title={A.join.grade} options={SCHOOL_YEARS.map((v) => ({ value: v, label: A.join.grades[v] }))} value={form.grade} onPick={(grade) => edit({ grade })} />
      <PickSheet testID="teacher" visible={sheet === 'teacher'} onClose={() => setSheet(null)} title={A.join.teacher} options={teachers.map((x) => ({ value: x.id, label: x.name, sub: x.circle }))} value={form.teacher} onPick={(id) => edit({ teacher: id })} />
    </Page>
  );
}

const JUZ = [0, 1, 2, 3, 5, 10, 15, 20, 25, 30] as const;

export function Join2({ nav }: { nav: AcademyNav }) {
  const { f, lang } = useUi();
  const { now } = useApp();
  const { form, api, session } = useAcademy();
  const [tried, setTried] = useState(false);
  const { busy, error, run } = useWork();
  const problems = joinProblems(form, dateKey(now), 2);
  const sahabi = SAHABA.find((x) => x.name === form.sahabi);
  const send = () => {
    setTried(true);
    if (problems.length || joinProblems(form, dateKey(now), 1).length) return;
    void run(async () => {
      const name = tidyName(form.name);
      const me = await api.send<Me>('POST', 'requests', {
        academy: session?.academyId, teacher: form.teacher, name, birth: birthOf(form), gender: form.gender, grade: form.grade, juz: form.juz, mutun: form.mutun, sahabi: form.sahabi, guardian: tidyName(form.guardian), guardianOk: form.guardianOk,
      });
      academy.set({ me });
      await academy.change({ student: me.students.find((x) => x.name === name && x.academyId === session?.academyId)?.id });
      nav.home();
    });
  };
  return (
    <Page
      testID="academy-join2"
      footer={
        <>
          {error ? <Wrong>{A.error(error)}</Wrong> : null}
          <Button testID="join-send" text={A.join.send} busy={busy} onPress={send} />
        </>
      }
    >
      <Field label={A.join.juz} wrong={tried && problems.includes('juz') && A.join.problems.juz}>
        <Chips testID="join-juz" label={A.join.juz} options={JUZ.map((n) => ({ value: String(n), label: n === 0 ? A.join.noJuz : n === 30 ? A.join.allQuran : A.juz(n, f.num(n)) }))} value={form.juz === null ? null : String(form.juz)} onPick={(v) => edit({ juz: Number(v) })} />
      </Field>
      <Field label={A.join.mutun}>
        <Chips testID="join-mutun" label={A.join.mutun} options={MUTUN.map((m, i) => ({ value: m as string, label: A.join.matn[i] }))} value={form.mutun} onPick={(m) => edit({ mutun: form.mutun.includes(m) ? form.mutun.filter((x) => x !== m) : [...form.mutun, m] })} />
      </Field>
      <Field label={A.join.sahabi} wrong={tried && problems.includes('sahabi') && A.join.problems.sahabi}>
        <Card>
          <Row last testID="join-sahabi" onPress={() => nav.go({ at: 'sahaba' })} lead={<Tile icon="star" hue={HUES.amber} />} title={sahabi ? sahabiName(sahabi.name, lang) : A.join.sahabiPick} sub={sahabi ? A.sahaba.rad(sahabi.woman) : undefined} end={<Pill text={sahabi ? A.join.change : A.pick} />} />
        </Card>
      </Field>
    </Page>
  );
}

export function Sahaba({ nav }: { nav: AcademyNav }) {
  const { tokens: c, rtl, lang } = useUi();
  const { form } = useAcademy();
  const [query, setQuery] = useState('');
  const [women, setWomen] = useState(form.gender === 'f');
  const [open, setOpen] = useState<Sahabi | null>(null);
  const q = fold(query);
  const list = useMemo(() => SAHABA.filter((x) => (q ? fold(x.name).includes(q) || fold(sahabiName(x.name, lang)).includes(q) : x.woman === women)), [q, women, lang]);
  return (
    <Page testID="academy-sahaba">
      <Input testID="sahaba-search" value={query} onChangeText={setQuery} placeholder={A.sahaba.search} accessibilityLabel={A.sahaba.search} />
      {q ? null : (
        <Segmented
          testID="sahaba-kind"
          fill
          label={A.sahaba.title}
          options={[{ value: 'men', label: A.sahaba.men }, { value: 'women', label: A.sahaba.women }]}
          value={women ? 'women' : 'men'}
          onChange={(v) => setWomen(v === 'women')}
          colors={{ track: c.cardAlt, active: c.accent, activeInk: c.onAccent, ink: c.ink }}
        />
      )}
      <Hint>{list.length ? A.sahaba.note : A.sahaba.none}</Hint>
      <View style={p.grid}>
        {list.map((x) => (
          <Pressable
            key={x.name}
            testID={`sahabi-${SAHABA.indexOf(x)}`}
            accessibilityRole="button"
            accessibilityState={{ selected: x.name === form.sahabi }}
            accessibilityLabel={withRad(sahabiName(x.name, lang), A.sahaba.rad(x.woman), lang)}
            onPress={() => setOpen(x)}
            style={({ pressed }) => [softCard(c, 16), p.sahabi, { borderWidth: 2, borderColor: x.name === form.sahabi ? c.accent : 'transparent' }, pressed && k.pressed]}
          >
            <Text style={[k.rowTitle, { color: c.ink }]}>{sahabiName(x.name, lang)}</Text>
            <Text style={[k.rowSub, { color: c.muted }]}>{A.sahaba.rad(x.woman)}</Text>
          </Pressable>
        ))}
      </View>
      <BottomSheet visible={!!open} onClose={() => setOpen(null)} background={c.bg} rtl={rtl} testID="sahabi-sheet">
        {open ? <SahabiStory x={open} /> : null}
        {open ? (
          <Button
            testID="sahabi-choose"
            text={open.name === form.sahabi ? A.sahaba.chosen(open.woman) : A.sahaba.choose(open.woman)}
            onPress={() => {
              edit({ sahabi: open.name });
              setOpen(null);
              nav.back();
            }}
          />
        ) : null}
      </BottomSheet>
    </Page>
  );
}

export function SahabiStory({ x }: { x: Sahabi }) {
  const { tokens: c, lang } = useUi();
  const said = sahabiIn(x, lang);
  return (
    <>
      <Text accessibilityRole="header" style={[k.sheetTitle, { color: c.ink }]}>{withRad(said.name, A.sahaba.rad(x.woman), lang)}</Text>
      <SheetBody>
        <Card testID="sahabi-story">
          <View style={k.gap}>
            <View style={p.line}>
              <Pill text={A.sahaba.about(x.about, x.woman)} />
            </View>
            <Text style={[p.storyTitle, { color: c.ink }]}>{said.title}</Text>
            <Text style={[p.story, { color: c.ink }]}>{said.story}</Text>
            <Text style={[k.rowSub, { color: c.muted }]}>{said.source}</Text>
          </View>
        </Card>
      </SheetBody>
    </>
  );
}

/** Sent, and what happens now; or refused, with the reason and a way to put it right. */
export function Waiting({ student, nav }: { student: OwnStudent; nav: AcademyNav }) {
  const { tokens: c, f } = useUi();
  const { busy, error, run } = useWork();
  const [account, setAccount] = useState(false);
  const no = student.state === 'declined';
  const sent = new Date(student.createdAt * 1000);
  const fix = () => {
    const [year, month, day] = student.birth.split('-');
    edit({ name: student.name, year, month: String(Number(month)), day: String(Number(day)), gender: student.gender, grade: student.grade as JoinForm['grade'], teacher: student.teacherId, guardian: student.guardian, guardianOk: false, juz: student.juz, mutun: student.mutun, sahabi: student.sahabi });
    nav.go({ at: 'join' });
  };
  return (
    <Page
      testID="academy-waiting"
      footer={
        <>
          {error ? <Wrong>{A.error(error)}</Wrong> : null}
          {no ? <Button testID="waiting-edit" text={A.wait.edit} onPress={fix} /> : <Button testID="waiting-check" kind="soft" icon="restart" text={A.wait.check} busy={busy} onPress={() => void run(academy.refresh)} />}
        </>
      }
    >
      <Card>
        <View style={[k.gap, { alignItems: 'center' }]}>
          <AcademyMark id={student.academyId} look={student.look} size={92} />
          <Text accessibilityRole="header" style={[k.big, { color: c.ink }]}>{no ? A.wait.declined : A.wait.title}</Text>
          <Hint center>{no ? student.reason || A.wait.declinedBody : A.wait.body}</Hint>
        </View>
      </Card>
      {no ? null : (
        <Card>
          <Row lead={<Check />} title={A.wait.phoneOk} />
          <Row lead={<Check />} title={A.wait.sent} sub={`${f.dayMonth(sent)}${A.comma}${f.clock(sent)}`} />
          <Row last lead={<Tile icon="clock" hue={HUES.amber} />} title={A.wait.waiting(student.teacher)} sub={A.wait.usual} />
        </Card>
      )}
      <Card>
        <Row last testID="academy-account-row" lead={<Tile icon="userCircle" hue={HUES.blue} />} title={student.name} sub={A.home.accountHint} onPress={() => setAccount(true)} />
      </Card>
      <AccountSheet visible={account} onClose={() => setAccount(false)} nav={nav} />
    </Page>
  );
}
