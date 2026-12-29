/** The contests as the manager and the teachers see them: announcing one, marking who is in it, and its results. */
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { byContest, contestName, DEFAULT_JABR, DEFAULT_PER, DEFAULT_WEIGHTS, DEFAULT_WINNERS, JABR_MAX, tenthsOf, winnersOf, type Contest, type Contestant, type StaffContest } from '../../domain/academy';
import { may } from '../../domain/academyManage';
import { toWesternDigits } from '../../domain/arabic';
import type { Amount } from '../../domain/bookPart';
import { dateKey } from '../../domain/sessions';
import { addDaysToKey } from '../../domain/wird';
import { academyText as A } from '../../i18n/academy';
import { inLangDigits } from '../../i18n/format';
import { useApp } from '../../state/AppState';
import { BottomSheet } from '../components/BottomSheet';
import { useLibrary } from '../library/useLibrary';
import { useUi } from '../useUi';
import { DayPicker } from './DayPicker';
import { byAge, Filtered } from './filter';
import { Asking, Bar, Button, Card, dayOf, Field, GREEN, Heading, Hint, HUES, Input, NAVY, Numbers, Page, Pill, amountText, Row, SheetBody, StarCard, Stepper, styles as k, tenths, Tile, Wrong, whole } from './kit';
import { Boxes, Night, UnderMoon } from './night';
import { MorphButton, morphTo, useFormMorph } from './morph';
import { amountBody, AmountPicker, goodAmount } from './parts';
import { winnersOfAll } from './branches';
import { contestStyles as s, pageStyles as p } from './sheets';
import { useAcademy, useAsk, useStaff, useWork } from './store';
import type { AcademyNav } from './views';

export function StaffContests({ nav }: { nav: AcademyNav }) {
  const { tokens: c, f } = useUi();
  const morph = useFormMorph();
  const staff = useStaff();
  const { data, error, reload } = useAsk<{ contests: StaffContest[] }>('contests', { staff: staff.id });
  // The branches of a contest are one card, with everyone in them.
  const groups = data ? byContest(data.contests).map((all) => ({ ...all[0], entrants: all.reduce((n, x) => n + x.entrants, 0), many: all.length })) : [];
  const about = (x: (typeof groups)[number]) => (x.many > 1 ? A.parts.count(x.many, f.num(x.many)) : amountText(x, f));
  if (!data) return <Page testID="academy-contests"><Asking error={error} onRetry={reload} /></Page>;
  return (
    <Page testID="academy-contests" footer={may(staff, 'contests') ? <MorphButton morph={morph}><Button testID="contest-new" icon="plus" text={A.committee.fresh} onPress={() => morphTo(morph.button, 'contestEdit', c.accent, () => nav.go({ at: 'contestEdit' }))} /></MorphButton> : undefined}>
      {data.contests.length ? (
        <Filtered id="staff-contests" items={groups} nameOf={(x) => x.name} groups={[
          { id: 'state', label: A.more.filter.state, quick: true, options: [{ value: 'on', label: A.more.filter.live }, { value: 'over', label: A.contest.over }], has: (x, v) => x.done === (v === 'over') },
        ]}>{(some) => {
          const [live, past] = [some.filter((x) => !x.done), some.filter((x) => x.done)];
          const open = (x: (typeof groups)[number]) => nav.go({ at: x.many > 1 ? 'contestParts' : 'contest', id: x.id });
          return (
            <>
              {live.map((x) => (
                <Pressable key={x.id} testID={`contest-${x.id}`} accessibilityRole="button" accessibilityLabel={`${x.name}${A.comma}${A.committee.entrants(x.entrants, f.num(x.entrants))}`} onPress={() => open(x)} style={({ pressed }) => pressed && k.pressed}>
                  <Night>
                    <UnderMoon>
                      <Text style={[k.onColor, s.big]}>{whole(x.name)}</Text>
                      <Text style={k.onColorSub}>{whole(about(x))}</Text>
                    </UnderMoon>
                    <Boxes items={[[f.dayMonth(dayOf(x.test)), A.contest.test], [f.num(x.entrants), A.more.contest.entrants]]} />
                  </Night>
                </Pressable>
              ))}
              {past.length ? <Heading>{A.more.contest.past}</Heading> : null}
              {past.length ? (
                <Card>
                  {past.map((x, i) => <Row key={x.id} testID={`contest-${x.id}`} last={i === past.length - 1} lead={<Tile icon="trophy" hue={HUES.violet} />} title={x.name} sub={`${about(x)}\n${A.committee.entrants(x.entrants, f.num(x.entrants))}`} end={<Pill hue={HUES.violet} text={A.contest.over} />} onPress={() => open(x)} />)}
                </Card>
              ) : null}
            </>
          );
        }}</Filtered>
      ) : (
        <>
          <Night mosque />
          <Hint center>{A.committee.none}</Hint>
        </>
      )}
    </Page>
  );
}

export const useContestants = (id: string | null) => {
  const { now } = useApp();
  const staff = useStaff();
  return useAsk<{ contest: StaffContest; rows: Contestant[] }>(id && `contests/${id}`, { staff: staff.id, day: dateKey(now) });
};

/** Announcing a contest, or changing one: whatever changes, everyone is counted again. */
export function ContestEdit({ id, nav }: { id?: string; nav: AcademyNav }) {
  const { data, error, reload } = useContestants(id ?? null);
  if (id && !data) return <Page testID="academy-contest-edit"><Asking error={error} onRetry={reload} /></Page>;
  return <ContestForm key={id ?? 'new'} contest={data?.contest} nav={nav} />;
}

function ContestForm({ contest, nav }: { contest?: StaffContest; nav: AcademyNav }) {
  const { tokens: c, f } = useUi();
  const { now } = useApp();
  const { api } = useAcademy();
  const staff = useStaff();
  const today = dateKey(now);
  const [name, setName] = useState(contest?.name ?? '');
  const [amount, setAmount] = useState<Amount>({ from: contest?.from[0] ? contest.from : [78, 1], to: contest?.to[0] ? contest.to : [114, 6], ...(contest?.book ? { book: contest.book } : {}) });
  const { books } = useLibrary();
  /** One of many: its amount and its winners are changed in its own page. */
  const branch = !!contest?.group;
  const [start, setStart] = useState(contest?.start ?? today);
  const [test, setTest] = useState(contest?.test ?? addDaysToKey(today, 28));
  const [weights, setWeights] = useState<Contest['weights']>(contest?.weights ?? DEFAULT_WEIGHTS);
  // «كل ١٠٠٠ بـ ١٪» (Mohamed, 26 Dec): both are his to write.
  const [per, setPer] = useState(String(contest?.per ?? DEFAULT_PER));
  const [jabrText, setJabrText] = useState(String((contest?.jabr ?? DEFAULT_JABR) / 10));
  const [winners, setWinners] = useState(contest?.winners ?? DEFAULT_WINNERS);
  /** The announcement as he changed it; until he does, it follows the contest. */
  const [body, setBody] = useState<string | null>(null);
  const { busy, error, run } = useWork();
  const sum = weights.reduce((n, w) => n + w, 0);
  const times = Number(toWesternDigits(per));
  const jabr = tenthsOf(jabrText);
  const rule = jabr !== null && times >= 1 && times <= 100_000;
  const told = body ?? A.committee.newBody(amountText(amount, f), f.dayMonth(dayOf(start)), f.dayMonth(dayOf(test)));
  const good = rule && name.trim() !== '' && goodAmount(amount, books) && test > start && sum === 100;
  const parts = [
    { title: amount.book ? A.parts.learn : A.committee.quran, color: GREEN },
    { title: A.contest.azkar, color: HUES.amber },
    { title: A.contest.prayers, color: HUES.blue },
  ];
  return (
    <Page
      testID="academy-contest-edit"
      footer={
        <>
          {error ? <Wrong>{A.error(error)}</Wrong> : null}
          <Button testID="contest-save" busy={busy} disabled={!good} text={contest ? A.committee.save : A.committee.announce} onPress={() => void run(async () => {
            await api.send('POST', 'contests', { staff: staff.id, ...(contest ? { id: contest.id } : {}), name: name.trim(), ...amountBody(amount), start, test, weights, jabr, per: times, winners, ...(contest ? {} : { news: { title: A.committee.newTitle(name.trim()), body: told.trim() } }) });
            nav.back();
          })} />
        </>
      }
    >
      <Field label={A.committee.name}><Input testID="contest-name" value={name} onChangeText={setName} maxLength={60} placeholder={A.committee.example} accessibilityLabel={A.committee.name} /></Field>
      {branch ? <Hint>{A.parts.shared}</Hint> : (
        <>
          <Heading>{A.committee.range}</Heading>
          <AmountPicker value={amount} onChange={setAmount} />
        </>
      )}
      <Field label={A.contest.start}><DayPicker testID="contest-start" label={A.contest.start} value={start} onPick={setStart} /></Field>
      <Field label={A.contest.test} wrong={test <= start && A.committee.badDates}><DayPicker testID="contest-test" label={A.contest.test} value={test} min={addDaysToKey(start, 1)} onPick={setTest} /></Field>
      <Card>
        <View style={p.scoreHead}>
          <Text accessibilityRole="header" style={[k.rowTitle, { color: c.ink }]}>{whole(A.committee.weights)}</Text>
          <Text testID="contest-sum" style={[k.rowTitle, { color: c.ink }]}>{A.committee.sum(f.num(sum))}</Text>
        </View>
        <View style={[s.parts, { marginVertical: 8 }]}>{parts.map((x, i) => (weights[i] ? <View key={x.title} style={{ flex: weights[i], backgroundColor: x.color, borderRadius: 7 }} /> : null))}</View>
        {parts.map((x, i) => (
          <View key={x.title} style={[s.weightRow, { borderBottomWidth: 1, borderBottomColor: c.line }]}>
            <Text style={[k.rowTitle, k.words, { color: c.ink, alignSelf: 'center' }]}>{whole(x.title)}</Text>
            <Stepper testID={`weight-${i}`} label={x.title} value={weights[i]} max={100} step={5} show={f.num(weights[i])} onChange={(n) => setWeights(weights.map((w, j) => (j === i ? n : w)) as unknown as Contest['weights'])} />
          </View>
        ))}
      </Card>
      {sum === 100 ? null : <Wrong testID="contest-sum-wrong">{A.committee.needHundred}</Wrong>}
      <Card>
        <View style={k.gap}>
          <Text accessibilityRole="header" style={[k.rowTitle, { color: c.ink }]}>{whole(A.committee.rule)}</Text>
          <View style={s.ruleRow}>
            <Text style={[k.rowTitle, s.ruleWord, { color: c.ink }]}>{whole(A.committee.every)}</Text>
            <Input testID="jabr-per" value={inLangDigits(per, f.num)} onChangeText={(v) => setPer(toWesternDigits(v).replace(/\D/g, ''))} keyboardType="number-pad" maxLength={6} accessibilityLabel={A.committee.every} bad={!rule && !(times >= 1 && times <= 100_000)} style={s.ruleBox} />
            <Text style={[k.rowTitle, s.ruleWord, { color: c.ink }]}>{whole(A.committee.gives)}</Text>
            <Input testID="jabr-gives" value={jabrText.replace(/\d/g, (d) => f.num(d)).replace('.', tenths(5, f).slice(1, 2))} onChangeText={(v) => setJabrText(toWesternDigits(v).replace(/[٫,،]/, '.').replace(/[^\d.]/g, ''))} keyboardType="decimal-pad" maxLength={4} accessibilityLabel={A.committee.gives} bad={jabr === null} style={s.ruleBox} />
            <Text style={[k.rowTitle, s.ruleWord, { color: c.ink }]}>{whole(A.committee.percent)}</Text>
          </View>
          {rule ? <Text style={[k.rowSub, { color: c.muted }]}>{whole(A.committee.cap)}</Text> : <Wrong testID="jabr-wrong">{A.committee.badRule}</Wrong>}
        </View>
      </Card>
      {branch ? null : (
        <Card>
          <View style={s.weightRow}>
            <Text style={[k.rowTitle, k.words, { color: c.ink, alignSelf: 'center' }]}>{whole(A.committee.winners)}</Text>
            <Stepper testID="contest-winners" label={A.committee.winners} value={winners} min={1} max={50} step={1} show={f.num(winners)} onChange={setWinners} />
          </View>
        </Card>
      )}
      {contest ? null : <Tell testID="contest-tell" title={A.committee.newTitle(name.trim() || A.committee.example.split(': ').pop()!)} body={told} onChange={setBody} />}
      {contest?.entrants ? <Hint>{A.committee.again}</Hint> : null}
    </Page>
  );
}

/** What the whole academy reads with it, and his to change before it goes. */
function Tell({ testID, title, body, onChange }: { testID: string; title: string; body: string; onChange: (v: string) => void }) {
  const { tokens: c } = useUi();
  return (
    <Card>
      <View style={k.gap}>
        <Row last lead={<Tile icon="broadcast" hue={HUES.amber} />} title={A.committee.tell} sub={A.committee.tellHint} />
        <Text testID={`${testID}-title`} style={[k.rowTitle, { color: c.ink }]}>{whole(title)}</Text>
        <Input testID={`${testID}-body`} value={body} onChangeText={onChange} multiline maxLength={1000} accessibilityLabel={A.committee.tell} style={s.tell} />
      </View>
    </Card>
  );
}

/** Who is in it and their marks so far, the highest first; the manager announces them from the day of the recitation. */
export function ContestTable({ id, nav }: { id: string; nav: AcademyNav }) {
  const { tokens: c, rtl, f } = useUi();
  const { now } = useApp();
  const { api } = useAcademy();
  const staff = useStaff();
  const { data, error, reload } = useContestants(id);
  const [asking, setAsking] = useState(false);
  const [body, setBody] = useState<string | null>(null);
  /** The winners of all its branches, asked for when he announces: they are told together. */
  const [every, setEvery] = useState<{ text: string; missing: number } | null>(null);
  const { busy, error: failed, run } = useWork();
  if (!data) return <Page testID="academy-contestants"><Asking error={error} onRetry={reload} /></Page>;
  const { contest } = data;
  const admin = may(staff, 'contests');
  const ranked = [...data.rows].sort((a, b) => b.total - a.total || a.name.localeCompare(b.name, 'ar'));
  const missing = data.rows.filter((r) => r.quran === null).length;
  const due = dateKey(now) >= contest.test;
  const n = (x: number | null) => (x === null ? '-' : tenths(x, f));
  const head = A.committee.head;
  const gives = (r: Contestant) => r.gives ?? r.jabr;
  const names = winnersOf(data.rows, contest.winners ?? DEFAULT_WINNERS, contest.weights[0] > 0).map((x) => `${A.win.place(x.place, f.num(x.place))}: ${x.row.name}`).join('\n');
  const all = contest.group ? (every?.text ?? '') : names;
  const told = (body ?? (all ? A.committee.resultsBody(all) : '')).slice(0, 1000);
  const unmarked = contest.group ? (every?.missing ?? 0) : missing;
  const ask = () => void run(async () => {
    if (contest.group) {
      const { contests } = await api.get<{ contests: StaffContest[] }>('contests', { staff: staff.id });
      const day = dateKey(now);
      setEvery(await winnersOfAll(contests.filter((x) => x.group === contest.group).reverse(), (b) => api.get(`contests/${b}`, { staff: staff.id, day }), (place, who) => `${A.win.place(place, f.num(place))}: ${who}`));
    }
    setAsking(true);
  });
  return (
    <Page
      testID="academy-contestants"
      footer={
        admin || data.rows.length ? (
          <>
            {data.rows.length && contest.weights[0] ? <Button testID="contest-marks" icon="edit" kind={missing && !contest.done ? 'main' : 'soft'} text={A.committee.marks} onPress={() => nav.go({ at: 'marks', id })} /> : null}
            {admin && !contest.group && !contest.done ? <Button testID="contest-branch" kind="soft" icon="plus" text={A.parts.add} onPress={() => nav.go({ at: 'contestPart', id })} /> : null}
            {admin ? (
              <View style={k.buttons}>
                {contest.done || !data.rows.length ? null : <Button testID="contest-publish" flex kind={missing ? 'soft' : 'main'} busy={busy && !asking} disabled={!due} text={A.committee.publish} onPress={ask} />}
                <Button testID="contest-edit" flex kind="soft" text={contest.group ? A.parts.editTitle : A.committee.edit} onPress={() => nav.go(contest.group ? { at: 'contestPart', id, part: id } : { at: 'contestEdit', id })} />
              </View>
            ) : null}
          </>
        ) : undefined
      }
    >
      <StarCard color={NAVY}>
        <Text accessibilityRole="header" style={k.onColor}>{whole(contestName(contest))}</Text>
        <Text style={k.onColorSub}>{whole(`${amountText(contest, f)}${A.comma}${A.contest.recite(f.dayMonth(dayOf(contest.test)))}`)}</Text>
      </StarCard>
      {ranked.length ? (
        <Filtered id={`contest-${id}`} items={ranked} nameOf={(x) => x.name} groups={[
          { ...byAge<Contestant>((x) => x.age), quick: true },
          { id: 'mark', label: A.more.filter.state, options: [{ value: 'yes', label: A.more.filter.marked }, { value: 'no', label: A.more.filter.unmarked }], has: (x, v) => (x.quran !== null) === (v === 'yes') },
        ]}>{(rows) => <Card>
          <View style={[s.row, { minHeight: 30, borderBottomWidth: 1, borderBottomColor: c.line }]}>
            <View style={k.words} />
            {(['quran', 'worship', 'jabr', 'total'] as const).map((h) => <Text key={h} maxFontSizeMultiplier={1} style={[s.headCell, { color: c.muted }]}>{head[h]}</Text>)}
          </View>
          {rows.map((r, i) => (
            <Pressable key={r.id} testID={`contestant-${r.id}`} accessibilityRole="button" accessibilityLabel={`${r.name}${A.comma}${head.quran} ${n(r.quran)}${A.comma}${head.worship} ${n(r.azkar + r.prayers)}${A.comma}${head.jabr} ${n(gives(r))}${A.comma}${head.total} ${n(r.total)}`} onPress={() => nav.go({ at: 'judge', id, student: r.id })} style={({ pressed }) => [s.row, i < rows.length - 1 && { borderBottomWidth: 1, borderBottomColor: c.line }, pressed && k.pressed]}>
              <View style={k.words}>
                <Text style={[k.rowTitle, { color: c.ink, fontSize: 14 }]}>{whole(r.name)}</Text>
                <Text style={[k.rowSub, { color: c.muted }]}>{whole(A.years(r.age, f.num(r.age)))}</Text>
              </View>
              {[r.quran, r.azkar + r.prayers, gives(r)].map((x, j) => <Text key={j} maxFontSizeMultiplier={1.1} style={[s.cell, { color: c.ink }]}>{n(x)}</Text>)}
              <Text maxFontSizeMultiplier={1.1} style={[s.cell, { color: c.ink, fontSize: 15.5 }]}>{n(r.total)}</Text>
            </Pressable>
          ))}
        </Card>}</Filtered>
      ) : <Hint center>{A.committee.noOne}</Hint>}
      <Hint>{contest.done ? A.committee.announced : A.committee.private}</Hint>
      {admin && !contest.done && !due ? <Hint testID="publish-from">{A.committee.from(f.gregorian(dayOf(contest.test)))}</Hint> : null}
      <BottomSheet visible={asking} onClose={() => setAsking(false)} background={c.bg} rtl={rtl} testID="publish-sheet">
        <Text style={[k.sheetTitle, { color: c.ink }]}>{A.committee.publish}</Text>
        <SheetBody>
          <Hint center>{A.committee.publishAsk}</Hint>
          {contest.group ? <Hint center testID="publish-together">{A.parts.together}</Hint> : null}
          {unmarked ? <Wrong testID="publish-missing">{A.committee.missing(f.num(unmarked))}</Wrong> : null}
          <Tell testID="publish-tell" title={A.committee.resultsTitle(contest.name)} body={told} onChange={setBody} />
        </SheetBody>
        {failed ? <Wrong>{A.error(failed)}</Wrong> : null}
        <Button testID="publish-yes" busy={busy} text={A.committee.publishYes} onPress={() => void run(async () => {
          await api.send('POST', `contests/${id}/results`, { staff: staff.id, news: { title: A.committee.resultsTitle(contest.name), body: told.trim() } });
          await reload();
          setAsking(false);
        })} />
        <Button testID="publish-no" kind="soft" text={A.cancel} onPress={() => setAsking(false)} />
      </BottomSheet>
    </Page>
  );
}

/** One contestant before the committee: his recitation is marked here, the rest was counted by the app. */
export function Judge({ id, student, nav }: { id: string; student: string; nav: AcademyNav }) {
  const { data, error, reload } = useContestants(id);
  if (!data) return <Page testID="academy-judge"><Asking error={error} onRetry={reload} /></Page>;
  const row = data.rows.find((r) => r.id === student);
  return row ? <JudgeForm key={row.id} contest={data.contest} row={row} nav={nav} /> : <Page testID="academy-judge"><Hint center>{A.committee.noOne}</Hint></Page>;
}

function JudgeForm({ contest, row, nav }: { contest: StaffContest; row: Contestant; nav: AcademyNav }) {
  const { tokens: c, f } = useUi();
  const { api } = useAcademy();
  const admin = may(useStaff(), 'contests');
  const [quran, setQuran] = useState(row.quran === null ? '' : String(Math.round(row.quran / 10)));
  const [prayers, setPrayers] = useState(row.prayers);
  const [jabr, setJabr] = useState(row.gives ?? row.jabr ?? row.suggest);
  const { busy, error, run } = useWork();
  const max = contest.weights[0];
  const given = quran === '' ? null : Number(toWesternDigits(quran));
  const bad = given !== null && given > max;
  // A half given elsewhere stays unless the number itself is changed.
  const mark = given === null ? null : row.quran !== null && Math.round(row.quran / 10) === given ? row.quran : given * 10;
  const total = (mark ?? 0) + row.azkar + prayers + (admin ? jabr : (row.gives ?? row.jabr ?? 0));
  return (
    <Page
      testID="academy-judge"
      footer={
        <>
          {error ? <Wrong>{A.error(error)}</Wrong> : null}
          <Button testID="judge-save" busy={busy} disabled={bad} text={A.committee.approve(tenths(total, f))} onPress={() => void run(async () => {
            await api.send('PUT', `contests/${contest.id}/marks`, { student: row.id, ...(mark === null ? {} : { quran: mark }), ...(prayers === row.prayers ? {} : { prayers }), // Untouched, it goes on being counted as his dhikr grows.
              ...(admin && contest.jabr && jabr !== row.gives ? { jabr } : {}) });
            nav.back();
          })} />
        </>
      }
    >
      <StarCard color={NAVY}>
        <Text accessibilityRole="header" style={k.onColor}>{whole(row.name)}</Text>
        <Text testID="contest-number-latin" style={[k.onColorSub, p.latin]}>{row.number}</Text>
      </StarCard>
      {max ? (
        <Card>
          <Field label={A.committee.mark(f.num(max))} wrong={bad && A.contest.of(f.num(max))}>
            <Input testID="judge-quran" value={inLangDigits(quran, f.num)} onChangeText={(v) => setQuran(inLangDigits(v, String))} keyboardType="number-pad" maxLength={3} accessibilityLabel={A.committee.mark(f.num(max))} bad={bad} />
          </Field>
        </Card>
      ) : null}
      <Card>
        <Bar testID="judge-azkar" title={A.contest.azkar} sub={A.committee.byApp} n={row.azkar} max={contest.weights[1] * 10} color={HUES.amber} last={!contest.weights[2]} />
        <Bar testID="judge-prayers" title={A.contest.prayers} sub={A.committee.prayersHint} n={prayers} max={contest.weights[2] * 10} color={HUES.blue} last>
          <Stepper testID="judge-prayers-step" label={A.contest.prayers} value={prayers} max={contest.weights[2] * 10} step={5} show={tenths(prayers, f)} onChange={setPrayers} />
        </Bar>
      </Card>
      {contest.jabr ? (
        <Card>
          <View style={k.gap}>
            <View style={p.scoreHead}>
              <Text style={[k.rowTitle, k.words, { color: c.ink, alignSelf: 'center' }]}>{whole(A.committee.jabr)}</Text>
              {admin ? <Stepper testID="judge-jabr" label={A.committee.jabr} value={jabr} max={JABR_MAX} step={5} show={tenths(jabr, f)} onChange={setJabr} /> : <Text style={[k.barN, { color: c.ink }]}>{tenths(row.gives ?? row.jabr ?? 0, f)}</Text>}
            </View>
            <Numbers items={[{ n: f.num(row.dhikr), text: A.committee.tahlil }, { n: f.num(row.beads), text: A.committee.misbaha }]} />
            <Hint testID="judge-suggest">{admin ? A.committee.suggest(tenths(row.suggest, f)) : A.committee.onlyAdmin}</Hint>
          </View>
        </Card>
      ) : null}
    </Page>
  );
}
