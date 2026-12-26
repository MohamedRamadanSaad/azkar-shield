/** The contests of an academy as its student sees them (Mohamed, 25 Dec; board «أ»: his day first, no marks until the result). */
import { useState } from 'react';
import { Pressable, Share, Text, View } from 'react-native';
import { answered, contestStage, dayState, HAS_SUNNAH, PRAYER_IDS, type ContestDay, type ContestResult, type DayLog, type DayState, type MyContest, type StudentHome } from '../../domain/academy';
import { computeDayTimes } from '../../domain/prayerTimes';
import { dateKey } from '../../domain/sessions';
import { academyText as A } from '../../i18n/academy';
import { useApp } from '../../state/AppState';
import { Icon, type IconName } from '../components/Icon';
import { useUi } from '../useUi';
import { fresher, useAzkarDay } from './daySync';
import { AcademyMark } from './look';
import { Asking, Bar, BROWN, Button, Card, Check, dayOf, GREEN, Heading, Hint, HUES, NAVY, Page, Pill, rangeText, Row, StarCard, styles as k, tenths, Tile, Wrong, whole } from './kit';
import { contestStyles as s, pageStyles as p } from './sheets';
import { useAcademy, useAsk, useStudent, useWork } from './store';
import type { AcademyNav } from './views';

const daysTo = (a: string, b: string) => Math.round((dayOf(b).getTime() - dayOf(a).getTime()) / 86_400_000);

/** The two azkar of today, each opening its page. */
export function AzkarRows({ day, nav, last = false }: { day: DayLog; nav: AcademyNav; last?: boolean }) {
  return (['m', 'e'] as const).map((kind) => {
    const m = day[kind === 'm' ? 'morning' : 'evening'];
    return (
      <Row
        key={kind}
        testID={`academy-azkar-${kind}`}
        last={last && kind === 'e'}
        lead={<Tile icon={kind === 'm' ? 'sunHigh' : 'sunset'} hue={kind === 'm' ? HUES.amber : HUES.violet} />}
        title={kind === 'm' ? A.home.morning : A.home.evening}
        sub={m === 2 ? A.home.inTime : m === 1 ? A.home.part : kind === 'm' ? A.home.whenM : A.home.whenE}
        end={m === 2 ? <Check /> : <Pill text={m === 1 ? A.home.more : A.home.begin} />}
        onPress={() => nav.openAzkar(kind)}
      />
    );
  });
}

/** One he is in: its name, his number, and how long is left. */
export function ContestCard({ contest, today, onPress }: { contest: MyContest; today: string; onPress?: () => void }) {
  const { f } = useUi();
  const left = daysTo(today, contest.test);
  const inside = (
    <StarCard color={NAVY} testID="contest-head">
      <View style={p.line}>
        <Icon name="moonStars" size={26} color="#FFFFFF" />
        <View style={k.words}>
          <Text style={k.onColor}>{whole(contest.name)}</Text>
          {contest.number ? <Text testID="contest-number-latin" style={[k.onColorSub, p.latin]}>{contest.number}</Text> : null}
        </View>
        {left >= 0 ? <Text maxFontSizeMultiplier={1} style={p.duePill}>{left ? A.daysLeft(left, f.num(left)) : A.contest.testToday}</Text> : null}
      </View>
    </StarCard>
  );
  return onPress ? (
    <Pressable testID={`contest-${contest.id}`} accessibilityRole="button" accessibilityLabel={`${contest.name}${A.comma}${A.contest.follow}`} onPress={onPress} style={({ pressed }) => pressed && k.pressed}>{inside}</Pressable>
  ) : inside;
}

/** «المسابقات»: open to him, those he is in, and those that ended. */
export function ContestsPage({ nav }: { nav: AcademyNav }) {
  const { f } = useUi();
  const { now } = useApp();
  const student = useStudent();
  const today = dateKey(now);
  const { data, error, reload } = useAsk<StudentHome>('home', { student: student.id, day: today });
  if (!data) return <Page testID="academy-contests"><Asking error={error} onRetry={reload} /></Page>;
  const contests = data.contests ?? [];
  const at = (...stages: string[]) => contests.filter((x) => stages.includes(contestStage(x, today)));
  const go = (id: string) => nav.go({ at: 'contest', id });
  const [open, joined, over] = [at('open'), at('joined', 'waiting'), at('result')];
  const card = (x: MyContest, color: string, icon: IconName, button: string) => (
    <StarCard key={x.id} color={color}>
      <View style={p.line}>
        <Icon name={icon} size={26} color="#FFFFFF" />
        <View style={k.words}>
          <Text style={k.onColor}>{whole(x.name)}</Text>
          <Text style={k.onColorSub}>{whole(`${rangeText(x.from, x.to, f)}${A.comma}${A.contest.recite(f.dayMonth(dayOf(x.test)))}`)}</Text>
        </View>
      </View>
      <Pressable testID={`contest-${x.id}`} accessibilityRole="button" accessibilityLabel={`${x.name}${A.comma}${button}`} onPress={() => go(x.id)} style={({ pressed }) => [p.wirdButton, s.cardButton, pressed && k.pressed]}>
        <Text style={[p.wirdButtonText, { color }]}>{whole(button)}</Text>
      </Pressable>
    </StarCard>
  );
  return (
    <Page testID="academy-contests">
      {contests.length ? null : <Hint center>{A.contest.none}</Hint>}
      {open.length ? <Heading>{A.contest.open}</Heading> : null}
      {open.map((x, i) => card(x, i % 2 ? GREEN : NAVY, i % 2 ? 'star' : 'moonStars', A.contest.enterNow))}
      {joined.length ? <Heading>{A.contest.joined}</Heading> : null}
      {joined.map((x) => card(x, BROWN, 'trophy', A.contest.follow))}
      {over.length ? <Heading>{A.contest.over}</Heading> : null}
      {over.length ? (
        <Card>
          {over.map((x, i) => <Row key={x.id} testID={`contest-${x.id}`} last={i === over.length - 1} lead={<Tile icon="trophy" hue={HUES.violet} />} title={x.name} sub={`${A.contest.result}${A.comma}${tenths(x.result!.total, f)}`} onPress={() => go(x.id)} />)}
        </Card>
      ) : null}
    </Page>
  );
}

export function ContestPage({ id, nav }: { id: string; nav: AcademyNav }) {
  const { now } = useApp();
  const student = useStudent();
  const today = dateKey(now);
  const { data, error, reload } = useAsk<ContestDay>(`contests/${id}`, { student: student.id, day: today });
  /** He has just registered: his number and what comes next, once. */
  const [entered, setEntered] = useState(false);
  if (!data) return <Page testID="academy-contest"><Asking error={error} onRetry={reload} /></Page>;
  const stage = contestStage(data.contest, today);
  if (stage === 'result') return <Result contest={data.contest} result={data.contest.result!} />;
  if (stage === 'open') return <Details contest={data.contest} today={today} onEntered={async () => { setEntered(true); await reload(); }} />;
  return entered ? <Entered contest={data.contest} onGo={() => setEntered(false)} /> : <Day data={data} today={today} nav={nav} />;
}

/** The hundred in its three parts, and the dhikr above it. */
function Weights({ contest, girl }: { contest: MyContest; girl: boolean }) {
  const { tokens: c, f } = useUi();
  const parts = [
    { n: contest.weights[0], color: GREEN, title: A.contest.quran, sub: A.contest.quranHint },
    { n: contest.weights[1], color: HUES.amber, title: A.contest.azkar, sub: A.contest.azkarHint },
    { n: contest.weights[2], color: HUES.blue, title: A.contest.prayers, sub: girl ? A.contest.prayersHintF : A.contest.prayersHint },
  ].filter((x) => x.n > 0);
  return (
    <Card>
      <View style={k.gap}>
        <Text accessibilityRole="header" style={[k.rowTitle, { color: c.ink }]}>{whole(A.contest.how)}</Text>
        <View style={s.parts}>{parts.map((x) => <View key={x.title} style={{ flex: x.n, backgroundColor: x.color, borderRadius: 7 }} />)}</View>
        {parts.map((x) => (
          <View key={x.title} style={p.line}>
            <Text maxFontSizeMultiplier={1.2} style={[s.weight, { color: c.ink }]}>{f.num(x.n)}</Text>
            <View style={k.words}>
              <Text style={[k.rowTitle, { color: c.ink }]}>{whole(x.title)}</Text>
              <Text style={[k.rowSub, { color: c.muted }]}>{whole(x.sub)}</Text>
            </View>
          </View>
        ))}
        {contest.jabr ? <Row last lead={<Tile icon="careHeart" hue={HUES.violet} />} title={A.contest.jabr} sub={A.contest.jabrHint} /> : null}
      </View>
    </Card>
  );
}

function Details({ contest, today, onEntered }: { contest: MyContest; today: string; onEntered: () => Promise<void> }) {
  const { f } = useUi();
  const { api } = useAcademy();
  const student = useStudent();
  const { busy, error, run } = useWork();
  return (
    <Page
      testID="academy-contest"
      footer={
        <>
          {error ? <Wrong>{A.error(error)}</Wrong> : null}
          <Button testID="contest-enter" busy={busy} text={A.contest.enter} onPress={() => void run(async () => {
            await api.send('POST', `contests/${contest.id}/enter`, { student: student.id, day: today });
            await onEntered();
          })} />
        </>
      }
    >
      <StarCard color={NAVY}>
        <Text style={k.onColorSub}>{whole(student.academy)}</Text>
        <Text accessibilityRole="header" style={[k.onColor, s.big]}>{whole(contest.name)}</Text>
        <Text style={k.onColorSub}>{whole(rangeText(contest.from, contest.to, f))}</Text>
        <Dates items={[[f.dayMonth(dayOf(contest.start)), A.contest.start], [f.dayMonth(dayOf(contest.test)), A.contest.test]]} />
      </StarCard>
      {contest.start < today ? <Hint testID="contest-began">{A.contest.began(f.dayMonth(dayOf(contest.start)))}</Hint> : null}
      <Weights contest={contest} girl={student.gender === 'f'} />
    </Page>
  );
}

function Dates({ items }: { items: readonly (readonly [string, string])[] }) {
  return (
    <View style={p.three}>
      {items.map(([n, text]) => (
        <View key={text} style={[p.numberBox, p.third]}>
          <Text style={[k.onColor, s.centered]}>{whole(n)}</Text>
          <Text style={[k.onColorSub, s.centered]}>{whole(text)}</Text>
        </View>
      ))}
    </View>
  );
}

function Entered({ contest, onGo }: { contest: MyContest; onGo: () => void }) {
  const { f } = useUi();
  const student = useStudent();
  const number = contest.number!;
  return (
    <Page
      testID="academy-contest"
      footer={
        <View style={k.buttons}>
          <Button testID="contest-follow" flex text={A.contest.follow} onPress={onGo} />
          <Button testID="contest-share" flex kind="soft" icon="share" text={A.contest.share} onPress={() => void Share.share({ message: A.contest.message(number, contest.name, student.academy) }).catch(() => undefined)} />
        </View>
      }
    >
      <Heading>{A.contest.entered}</Heading>
      <StarCard color={NAVY} testID="contest-card">
        <View style={p.line}>
          <AcademyMark id={student.academyId} look={student.look} size={50} />
          <View style={k.words}>
            <Text style={k.onColor}>{whole(contest.name)}</Text>
            <Text style={k.onColorSub}>{whole(student.academy)}</Text>
          </View>
        </View>
        <Text style={k.onColorSub}>{whole(A.contest.number)}</Text>
        <View style={p.numberBox}><Text testID="contest-number-latin" numberOfLines={1} adjustsFontSizeToFit style={p.number}>{number}</Text></View>
        <View style={p.numberBox}>
          <Text style={[k.onColor, s.centered]}>{whole(student.name)}</Text>
          <Text style={[k.onColorSub, s.centered]}>{whole(A.contest.days(contest.days, f.num(contest.days)))}</Text>
        </View>
      </StarCard>
      <Heading>{A.contest.next}</Heading>
      <Card>
        {contest.weights[1] ? <Row lead={<Tile icon="sunHigh" hue={HUES.amber} />} title={A.contest.nextAzkar} sub={A.contest.nextAzkarHint} /> : null}
        {contest.weights[2] ? <Row lead={<Tile icon="mosque" hue={HUES.blue} />} title={A.contest.nextPrayers} sub={A.contest.nextPrayersHint} /> : null}
        <Row last lead={<Tile icon="book" hue={HUES.green} />} title={A.contest.nextQuran} sub={A.contest.nextQuranHint(f.dayMonth(dayOf(contest.test)))} />
      </Card>
    </Page>
  );
}

/** The five prayers of today at a glance; a press opens the page where he answers. */
function PrayersToday({ day, girl, onPress }: { day: DayLog; girl: boolean; onPress: () => void }) {
  const { t, tokens: c, f } = useUi();
  const { now, settings } = useApp();
  const times = computeDayTimes(dayOf(day.day), settings.location, settings.offsets, settings.method, settings.asr);
  const n = answered(day.prayers);
  if (day.prayers.excused) return <Card><Row last testID="contest-prayers" lead={<Tile icon="careHeart" hue={HUES.violet} />} title={A.home.excused} sub={A.prayers.excusedHint} onPress={onPress} /></Card>;
  return (
    <Pressable testID="contest-prayers" accessibilityRole="button" accessibilityLabel={`${A.contest.prayersToday}${A.comma}${A.contest.count(f.num(n), f.num(5))}`} onPress={onPress} style={({ pressed }) => pressed && k.pressed}>
      <Card>
        <View style={k.gap}>
          <View style={p.scoreHead}>
            <Text style={[k.rowTitle, { color: c.ink }]}>{whole(A.contest.prayersToday)}</Text>
            <Text style={[k.rowSub, { color: c.muted, alignSelf: 'center' }]}>{whole(A.contest.count(f.num(n), f.num(5)))}</Text>
          </View>
          <View style={s.prayers}>
            {PRAYER_IDS.map((id) => {
              const a = day.prayers[id];
              const come = now.getTime() >= times[id].getTime();
              const mosque = a?.[0] === 'm';
              return (
                <View key={id} testID={`contest-prayer-${id}`} style={s.prayer}>
                  <View style={[s.prayerTile, { backgroundColor: a ? (mosque || girl ? GREEN : '#5C6878') : c.cardAlt }]}>
                    <Icon name={a ? (girl ? 'check' : mosque ? 'mosque' : 'homeHeart') : 'clock'} size={19} color={a ? '#FFFFFF' : c.muted} />
                  </View>
                  <Text maxFontSizeMultiplier={1} style={[s.prayerName, { color: c.ink }]}>{t.prayers[id]}</Text>
                  <Text maxFontSizeMultiplier={1} style={[s.prayerWord, { color: c.muted }]}>{a ? (girl ? A.prayers.prayed : mosque ? A.prayers.mosque : A.prayers.home) : come ? A.contest.ask : A.contest.notYet}</Text>
                  {a?.endsWith('+') && HAS_SUNNAH[id] ? <Text maxFontSizeMultiplier={1} style={[s.prayerWord, { color: c.ink }]}>{A.contest.plusSunnah}</Text> : null}
                </View>
              );
            })}
          </View>
        </View>
      </Card>
    </Pressable>
  );
}

const STATE_COLORS: Readonly<Record<DayState, string>> = { full: GREEN, part: '#8CC7AE', none: '#E5B9B3', off: 'transparent' };

function Days({ states, at }: { states: readonly DayState[]; at: number }) {
  const { tokens: c, f } = useUi();
  const passed = Math.max(0, Math.min(at + 1, states.length));
  const words = { full: A.contest.full, part: A.contest.part, none: A.contest.missed } as const;
  return (
    <Card>
      <View style={k.gap}>
        <View style={p.scoreHead}>
          <Text style={[k.rowTitle, { color: c.ink }]}>{whole(A.contest.yourDays)}</Text>
          <Text testID="contest-days" style={[k.rowSub, { color: c.muted, alignSelf: 'center' }]}>{A.contest.count(f.num(passed), f.num(states.length))}</Text>
        </View>
        <View style={s.days} accessible accessibilityLabel={(['full', 'part', 'none'] as const).map((x) => `${words[x]} ${f.num(states.filter((y, i) => y === x && (i < at || (i === at && x !== 'none'))).length)}`).join(A.comma)}>
          {states.map((x, i) => {
            // Today is never a missed day while it lasts, and what is to come has no colour yet.
            const ahead = i > at || (i === at && x === 'none');
            return (
              <View key={i} style={s.dayBox}>
                <View testID={`contest-day-${i}-${ahead ? 'ahead' : x}`} style={[s.day, { backgroundColor: ahead || x === 'off' ? c.cardAlt : STATE_COLORS[x] }, i === at && { borderWidth: 2, borderColor: HUES.amber }]} />
              </View>
            );
          })}
        </View>
        <View style={s.legend}>
          {(['full', 'part', 'none'] as const).map((x) => (
            <View key={x} style={s.legendItem}>
              <View style={[s.legendDot, { backgroundColor: STATE_COLORS[x] }]} />
              <Text style={[k.rowSub, { color: c.muted }]}>{whole(words[x])}</Text>
            </View>
          ))}
        </View>
      </View>
    </Card>
  );
}

function Day({ data, today, nav }: { data: ContestDay; today: string; nav: AcademyNav }) {
  const { f } = useUi();
  const student = useStudent();
  const { today: mine } = useAzkarDay(student.id);
  const { contest } = data;
  const day = fresher(data.today, mine);
  const at = daysTo(contest.start, today);
  const counting = at >= 0 && at < contest.days;
  // What this phone counted today and the academy has not heard of yet.
  const dhikr = data.dhikr + (counting ? day.dhikr + day.beads - data.today.dhikr - (data.today.beads ?? 0) : 0);
  const states = counting ? data.states.map((x, i) => (i === at ? dayState(day) : x)) : data.states;
  return (
    <Page testID="academy-contest">
      <ContestCard contest={contest} today={today} />
      {today > contest.test || contest.done ? <Hint testID="contest-waiting">{A.contest.waiting}</Hint> : null}
      {at < 0 ? <Hint testID="contest-not-started">{A.contest.notStarted(f.dayMonth(dayOf(contest.start)))}</Hint> : null}
      {counting ? (
        <>
          <Heading>{A.home.tasks}</Heading>
          {contest.weights[1] ? <Card><AzkarRows day={day} nav={nav} last /></Card> : null}
          {contest.weights[2] ? <PrayersToday day={day} girl={student.gender === 'f'} onPress={() => nav.go({ at: 'prayers' })} /> : null}
        </>
      ) : null}
      {contest.jabr ? (
        <Card>
          <Row last testID="contest-dhikr" lead={<Tile icon="careHeart" hue={HUES.violet} />} title={A.contest.dhikr(A.contest.times(dhikr, f.num(dhikr)))} sub={A.contest.dhikrHint} onPress={counting ? () => nav.go({ at: 'dhikr' }) : undefined} />
        </Card>
      ) : null}
      <Days states={states} at={at} />
    </Page>
  );
}

function Result({ contest, result }: { contest: MyContest; result: ContestResult }) {
  const { f } = useUi();
  const [quran, azkar, prayers] = contest.weights;
  return (
    <Page testID="academy-result">
      <StarCard color={NAVY}>
        <Text style={[k.onColorSub, s.centered]}>{whole(contest.name)}</Text>
        <Text testID="result-total" maxFontSizeMultiplier={1.2} style={s.total}>{tenths(result.total, f)}</Text>
        <Dates items={[[tenths(result.total - result.jabr, f), A.contest.of(f.num(100))], [`+ ${tenths(result.jabr, f)}`, A.contest.added]]} />
      </StarCard>
      <Card>
        <Bar testID="result-quran" title={A.contest.quran} sub={A.contest.committee} n={result.quran} max={quran * 10} color={GREEN} />
        <Bar testID="result-azkar" title={A.contest.azkar} sub={A.contest.onTime(f.num(result.said), f.num(result.of))} n={result.azkar} max={azkar * 10} color={HUES.amber} />
        <Bar testID="result-prayers" last title={A.contest.prayers} sub={A.contest.prayersFrom} n={result.prayers} max={prayers * 10} color={HUES.blue} />
      </Card>
      {result.dhikr ? (
        <Card>
          <Row last testID="result-dhikr" lead={<Tile icon="careHeart" hue={HUES.violet} />} title={A.contest.said(A.contest.times(result.dhikr, f.num(result.dhikr)))} sub={result.jabr ? A.contest.gave(tenths(result.jabr, f)) : A.contest.dhikrHint} />
        </Card>
      ) : null}
      <Hint center>{A.contest.private}</Hint>
    </Page>
  );
}
