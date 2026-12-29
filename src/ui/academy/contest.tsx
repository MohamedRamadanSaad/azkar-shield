/** The contests of an academy as its student sees them (Mohamed, 25 Dec; board «أ»: his day first, no marks until the result). */
import { useEffect, useState, type ReactNode } from 'react';
import { Pressable, Share, Text, View } from 'react-native';
import { answered, byContest, contestName, contestStage, mayEnter, dayState, HAS_SUNNAH, PRAYER_IDS, type ContestDay, type ContestResult, type DayLog, type DayState, type MyContest, type StudentHome } from '../../domain/academy';
import { azkarWindow } from '../../domain/azkarTime';
import { computeDayTimes } from '../../domain/prayerTimes';
import { dateKey } from '../../domain/sessions';
import { academyText as A } from '../../i18n/academy';
import { useApp } from '../../state/AppState';
import { Icon } from '../components/Icon';
import { Cup } from '../components/WinnerCup';
import { softCard } from '../theme';
import { useUi } from '../useUi';
import { fresher, useAzkarDay, type Finished } from './daySync';
import { Filtered } from './filter';
import { AcademyMark } from './look';
import { Boxes, Night, UnderMoon } from './night';
import { Asking, Bar, BROWN, Button, Card, Check, dayOf, GREEN, Heading, Hint, HUES, NAVY, Page, Pill, amountText, Row, StarCard, styles as k, tenths, Tile, Wrong, whole } from './kit';
import { contestStyles as s, pageStyles as p, partStyles as part } from './sheets';
import { useAcademy, useAsk, useStudent, useWork } from './store';
import type { AcademyNav } from './views';

/** What has not come yet. */
const GREY = '#5C6878';
const daysTo = (a: string, b: string) => Math.round((dayOf(b).getTime() - dayOf(a).getTime()) / 86_400_000);

/** The two azkar of today, each opening its page. */
export function AzkarRows({ day, finished, nav, last = false }: { day: DayLog; finished: Finished; nav: AcademyNav; last?: boolean }) {
  const { now, settings } = useApp();
  const times = computeDayTimes(dayOf(day.day), settings.location, settings.offsets, settings.method, settings.asr);
  return (['m', 'e'] as const).map((kind) => {
    const m = day[kind === 'm' ? 'morning' : 'evening'];
    // «اكتملت» for what he finished, though it was late; «أتمّها» only for what is left in the middle (Mohamed, 27 Dec).
    const how = m === 1 ? finished[kind] : null;
    // No «ابدأ» before their time comes: the morning's after Fajr, the evening's after Asr (Mohamed, 27 Dec).
    const early = m === 0 && now < azkarWindow(kind, times).start;
    return (
      <Row
        key={kind}
        testID={`academy-azkar-${kind}`}
        last={last && kind === 'e'}
        lead={<Tile icon={kind === 'm' ? 'sunHigh' : 'sunset'} hue={kind === 'm' ? HUES.amber : HUES.violet} />}
        title={kind === 'm' ? A.home.morning : A.home.evening}
        sub={m === 2 ? A.home.inTime : how ? A.home[how] : m === 1 ? A.home.part : kind === 'm' ? A.home.whenM : A.home.whenE}
        end={m === 2 ? <Check /> : early ? <Pill hue={GREY} text={kind === 'm' ? A.home.afterFajr : A.home.afterAsr} /> : <Pill hue={how ? HUES.blue : HUES.green} text={how ? A.home.done : m === 1 ? A.home.more : A.home.begin} />}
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
          <Text style={k.onColor}>{whole(contestName(contest))}</Text>
          {contest.number ? <Text testID="contest-number-latin" style={[k.onColorSub, p.latin]}>{contest.number}</Text> : null}
        </View>
        {left >= 0 ? <Text maxFontSizeMultiplier={1} style={p.duePill}>{left ? A.daysLeft(left, f.num(left)) : A.contest.testToday}</Text> : null}
      </View>
    </StarCard>
  );
  return onPress ? (
    <Pressable testID={`contest-${contest.id}`} accessibilityRole="button" accessibilityLabel={`${contestName(contest)}${A.comma}${A.contest.follow}`} onPress={onPress} style={({ pressed }) => pressed && k.pressed}>{inside}</Pressable>
  ) : inside;
}

/** How long is left of it, and how much has gone. */
const spans = (x: MyContest, today: string, f: ReturnType<typeof useUi>['f']): (readonly [string, string])[] => {
  const [start, test, gone] = [daysTo(today, x.start), daysTo(today, x.test), daysTo(x.start, today)];
  const days = (n: number) => A.contest.days(n, f.num(n));
  const t = A.more.contest;
  return [...(start > 0 ? [[days(start), t.toStart] as const] : []), ...(x.number && gone > 0 && test >= 0 ? [[days(gone), t.gone] as const] : []), ...(test > 0 ? [[days(test), t.toTest] as const] : test === 0 ? [[A.contest.testToday, f.dayMonth(dayOf(x.test))] as const] : [])];
};

/** A contest under the night sky: its name, what is recited, and how long is left. */
function Hero({ contest: x, all, today, over, testID, children }: { contest: MyContest; /** Its branches, before he is in one of them. */ all?: readonly MyContest[]; today: string; over?: string; testID?: string; children?: ReactNode }) {
  const { f } = useUi();
  const many = all && all.length > 1 ? all : null;
  const inAll = many?.reduce((n, y) => n + (y.entrants ?? 0), 0) ?? 0;
  const boxes = [...spans(x, today, f), ...(inAll ? [[A.students(inAll, f.num(inAll)), A.parts.all] as const] : [])];
  return (
    <Night testID={testID}>
      <UnderMoon>
        {over ? <Text style={k.onColorSub}>{whole(over)}</Text> : null}
        <Text accessibilityRole="header" style={[k.onColor, s.big]}>{whole(many ? x.name : contestName(x))}</Text>
        {x.number ? <Text testID="contest-number-latin" style={[k.onColorSub, p.latin]}>{x.number}</Text> : null}
        <Text style={k.onColorSub}>{whole(many ? A.parts.pickOne(many.length, f.num(many.length)) : amountText(x, f))}</Text>
      </UnderMoon>
      {boxes.length ? <Boxes items={boxes} /> : null}
      {children}
    </Night>
  );
}

function Past({ list, nav }: { list: readonly MyContest[]; nav: AcademyNav }) {
  const { f } = useUi();
  if (!list.length) return null;
  return (
    <>
      <Heading>{A.more.contest.past}</Heading>
      <Card>
        {list.map((x, i) => <Row key={x.id} testID={`contest-${x.id}`} last={i === list.length - 1} lead={<Tile icon="trophy" hue={HUES.violet} />} title={contestName(x)} sub={`${A.contest.result}${A.comma}${tenths(x.result!.total, f)}`} onPress={() => nav.go({ at: 'contest', id: x.id })} />)}
      </Card>
    </>
  );
}

/** «المسابقات»: where there is one, its own page; where there are more, a card each; where there is none, what he can do meanwhile. */
export function ContestsPage({ nav }: { nav: AcademyNav }) {
  const { tokens: c } = useUi();
  const { now } = useApp();
  const student = useStudent();
  const today = dateKey(now);
  const { data, error, reload } = useAsk<StudentHome>('home', { student: student.id, day: today });
  if (!data) return <Page testID="academy-contests"><Asking error={error} onRetry={reload} /></Page>;
  const contests = data.contests ?? [];
  // The branches of a contest are one card: the one he is in, else all of them.
  const groups = byContest(contests.filter((x) => contestStage(x, today) !== 'result')).map((all) => ({ all, x: all.find((y) => y.number) ?? all[0] }));
  const live = groups.map((g) => g.x);
  const branchesOf = (x: MyContest) => (x.number ? undefined : groups.find((g) => g.x === x)?.all);
  const past = <Past list={contests.filter((x) => contestStage(x, today) === 'result')} nav={nav} />;
  if (live.length === 1) return <ContestPage id={live[0].id} nav={nav} after={past} />;
  if (!live.length)
    return (
      <Page testID="academy-contests">
        <Night mosque />
        <Text accessibilityRole="header" testID="contests-none" style={[k.big, { color: c.ink }]}>{A.more.contest.emptyTitle}</Text>
        <Hint center>{A.more.contest.emptyBody}</Hint>
        <Button testID="contests-recite" icon="mic" text={A.more.contest.recite} onPress={() => nav.go({ at: 'send', kind: 'tasmee' })} />
        {past}
      </Page>
    );
  return (
    <Page testID="academy-contests">
      <Filtered id="contests" items={live} groups={[
        { id: 'stage', label: A.more.filter.state, quick: true, options: [{ value: 'open', label: A.contest.open }, { value: 'in', label: A.contest.joined }], has: (x, v) => (contestStage(x, today) === 'open') === (v === 'open') },
      ]}>{(some) => some.map((x) => {
        const open = contestStage(x, today) === 'open';
        const button = open ? A.contest.enterNow : A.contest.follow;
        return (
          <Hero key={x.id} contest={x} all={branchesOf(x)} today={today} over={open ? A.contest.open : A.contest.joined}>
            <Pressable testID={`contest-${x.id}`} accessibilityRole="button" accessibilityLabel={`${x.name}${A.comma}${button}`} onPress={() => nav.go({ at: 'contest', id: x.id })} style={({ pressed }) => [p.wirdButton, s.cardButton, pressed && k.pressed]}>
              <Text style={[p.wirdButtonText, { color: NAVY }]}>{whole(button)}</Text>
            </Pressable>
          </Hero>
        );
      })}</Filtered>
      {past}
    </Page>
  );
}

/** `after`: what stands under it when «المسابقات» opened straight into it. */
export function ContestPage({ id, nav, after }: { id: string; nav: AcademyNav; after?: ReactNode }) {
  const { now } = useApp();
  const student = useStudent();
  const today = dateKey(now);
  /** The branch he chose, or the one he was in when this page was opened by another. */
  const [mine, setMine] = useState(id);
  const { data, error, reload } = useAsk<ContestDay>(`contests/${mine}`, { student: student.id, day: today });
  /** He has just registered: his number and what comes next, once. */
  const [entered, setEntered] = useState(false);
  if (!data) return <Page testID="academy-contest"><Asking error={error} onRetry={reload} /></Page>;
  const stage = contestStage(data.contest, today);
  if (stage === 'result') return <Result contest={data.contest} result={data.contest.result!} />;
  if (stage === 'open' && data.contest.group) return <Branches contest={data.contest} today={today} after={after} onOpen={setMine} onEntered={(b) => { setEntered(true); if (b === mine) void reload(); else setMine(b); }} />;
  if (stage === 'open') return <Details contest={data.contest} today={today} after={after} onEntered={async () => { setEntered(true); await reload(); }} />;
  return entered ? <Entered contest={data.contest} onGo={() => setEntered(false)} /> : <Day data={data} today={today} nav={nav} after={after} />;
}

/** The hundred in its three parts, and the dhikr above it. */
function Weights({ contest, girl }: { contest: MyContest; girl: boolean }) {
  const { tokens: c, f } = useUi();
  const parts = [
    { n: contest.weights[0], color: GREEN, title: contest.book ? A.parts.learn : A.contest.quran, sub: A.contest.quranHint },
    { n: contest.weights[1], color: BROWN, title: A.contest.azkar, sub: A.contest.azkarHint },
    { n: contest.weights[2], color: HUES.blue, title: A.contest.prayers, sub: girl ? A.contest.prayersHintF : A.contest.prayersHint },
  ].filter((x) => x.n > 0);
  return (
    <Card>
      <View style={k.gap}>
        <Text accessibilityRole="header" style={[k.rowTitle, { color: c.ink }]}>{whole(A.contest.how)}</Text>
        <View style={s.hundred}>{parts.map((x) => <View key={x.title} style={[s.share, { flex: x.n, backgroundColor: x.color }]}><Text maxFontSizeMultiplier={1} style={s.shareN}>{f.num(x.n)}</Text></View>)}</View>
        {parts.map((x) => (
          <View key={x.title} style={p.line}>
            <View style={[s.legendDot, { backgroundColor: x.color }]} />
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

function Details({ contest, today, onEntered, after }: { contest: MyContest; today: string; onEntered: () => Promise<void>; after?: ReactNode }) {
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
      <Hero contest={contest} today={today} over={A.contest.open} />
      <Card>
        <Row lead={<Tile icon="calendar" hue={HUES.blue} />} title={A.contest.start} sub={f.dayMonth(dayOf(contest.start))} />
        <Row last lead={<Tile icon="mic" hue={HUES.green} />} title={A.contest.test} sub={f.dayMonth(dayOf(contest.test))} />
      </Card>
      {contest.start < today ? <Hint testID="contest-began">{A.contest.began(f.dayMonth(dayOf(contest.start)))}</Hint> : null}
      <Weights contest={contest} girl={student.gender === 'f'} />
      {after}
    </Page>
  );
}

/** «اختر فرعك» (board, أ «بطاقات الفروع»): every branch with what is learnt, for whom, and how many are in it. */
function Branches({ contest, today, onOpen, onEntered, after }: { contest: MyContest; today: string; onOpen: (id: string) => void; onEntered: (id: string) => void; after?: ReactNode }) {
  const { tokens: c, f } = useUi();
  const { api } = useAcademy();
  const student = useStudent();
  const { data, error: lost, reload } = useAsk<StudentHome>('home', { student: student.id, day: today });
  const [picked, setPicked] = useState<string | null>(null);
  const { busy, error, run } = useWork();
  const all = (data?.contests ?? []).filter((x) => x.group === contest.group);
  const his = all.find((x) => x.number);
  useEffect(() => {
    if (his) onOpen(his.id);
  }, [his, onOpen]);
  if (!data || his) return <Page testID="academy-contest"><Asking error={lost} onRetry={reload} /></Page>;
  const branch = all.find((x) => x.id === picked);
  return (
    <Page
      testID="academy-contest"
      footer={
        <>
          {error ? <Wrong>{A.error(error)}</Wrong> : null}
          <Button testID="contest-enter" busy={busy} disabled={!branch} text={branch ? A.parts.enter(branch.branch ?? '') : A.parts.mustPick} onPress={() => void run(async () => {
            await api.send('POST', `contests/${branch!.id}/enter`, { student: student.id, day: today });
            onEntered(branch!.id);
          })} />
        </>
      }
    >
      <Hero contest={contest} all={all} today={today} over={A.contest.open} />
      <Heading>{A.parts.yours}</Heading>
      {all.map((x) => {
        const on = x.id === picked;
        const may = mayEnter(x, student.birth);
        const hue = x.book ? HUES.violet : HUES.green;
        const [from, to] = x.ages ?? [0, 0];
        return (
          <Pressable key={x.id} testID={`branch-${x.id}`} accessibilityRole="radio" accessibilityState={{ selected: on, disabled: !may }} accessibilityLabel={`${x.branch}${A.comma}${amountText(x, f)}${may ? '' : `${A.comma}${A.parts.notYours}`}`} disabled={!may} onPress={() => setPicked(x.id)} style={({ pressed }) => [softCard(c, 20), k.card, part.branch, on && { borderColor: c.accent }, !may && { opacity: 0.55 }, pressed && k.pressed]}>
            <View style={p.line}>
              <Tile icon="book" hue={hue} size={48} />
              <View style={k.words}>
                <Text style={[k.rowTitle, { color: c.ink }]}>{whole(x.branch ?? '')}</Text>
                <Text style={[k.rowSub, { color: c.muted }]}>{whole(amountText(x, f))}</Text>
                <View style={part.chips}>
                  {may ? null : <Pill hue={HUES.red} text={A.parts.notYours} />}
                  <Pill hue={HUES.amber} text={A.parts.ages(from, f.num(from), to, f.num(to))} />
                  {x.entrants ? <Pill hue={HUES.blue} text={A.students(x.entrants, f.num(x.entrants))} /> : null}
                </View>
              </View>
              <View style={[part.radio, { borderColor: on ? c.accent : c.muted, backgroundColor: on ? c.accent : 'transparent' }]}>{on ? <Icon name="check" size={17} color={c.onAccent} strokeWidth={2.6} /> : null}</View>
            </View>
          </Pressable>
        );
      })}
      <Card>
        <Row lead={<Tile icon="calendar" hue={HUES.blue} />} title={A.contest.start} sub={f.dayMonth(dayOf(contest.start))} />
        <Row last lead={<Tile icon="mic" hue={HUES.green} />} title={A.contest.test} sub={f.dayMonth(dayOf(contest.test))} />
      </Card>
      {contest.start < today ? <Hint testID="contest-began">{A.contest.began(f.dayMonth(dayOf(contest.start)))}</Hint> : null}
      <Weights contest={contest} girl={student.gender === 'f'} />
      {after}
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
          <Button testID="contest-share" flex kind="soft" icon="share" text={A.contest.share} onPress={() => void Share.share({ message: A.contest.message(number, contestName(contest), student.academy) }).catch(() => undefined)} />
        </View>
      }
    >
      <Heading>{A.contest.entered}</Heading>
      <StarCard color={NAVY} testID="contest-card">
        <View style={p.line}>
          <AcademyMark id={student.academyId} look={student.look} size={50} />
          <View style={k.words}>
            <Text style={k.onColor}>{whole(contestName(contest))}</Text>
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

function Day({ data, today, nav, after }: { data: ContestDay; today: string; nav: AcademyNav; after?: ReactNode }) {
  const { f } = useUi();
  const student = useStudent();
  const { today: mine, finished } = useAzkarDay(student.id);
  const { contest } = data;
  const day = fresher(data.today, mine);
  const at = daysTo(contest.start, today);
  const counting = at >= 0 && at < contest.days;
  // What this phone counted today and the academy has not heard of yet.
  const dhikr = data.dhikr + (counting ? day.dhikr + day.beads - data.today.dhikr - (data.today.beads ?? 0) : 0);
  const states = counting ? data.states.map((x, i) => (i === at ? dayState(day) : x)) : data.states;
  return (
    <Page testID="academy-contest">
      <Hero testID="contest-head" contest={contest} today={today} over={A.contest.joined} />
      {today > contest.test || contest.done ? <Hint testID="contest-waiting">{A.contest.waiting}</Hint> : null}
      {at < 0 ? <Hint testID="contest-not-started">{A.contest.notStarted(f.dayMonth(dayOf(contest.start)))}</Hint> : null}
      {counting ? (
        <>
          <Heading>{A.home.tasks}</Heading>
          {contest.weights[1] ? <Card><AzkarRows day={day} finished={finished} nav={nav} last /></Card> : null}
          {contest.weights[2] ? <PrayersToday day={day} girl={student.gender === 'f'} onPress={() => nav.go({ at: 'prayers' })} /> : null}
        </>
      ) : null}
      {contest.jabr ? (
        <Card>
          <Row last testID="contest-dhikr" lead={<Tile icon="careHeart" hue={HUES.violet} />} title={A.contest.dhikr(A.contest.times(dhikr, f.num(dhikr)))} sub={A.contest.dhikrHint} onPress={counting ? () => nav.go({ at: 'dhikr' }) : undefined} />
        </Card>
      ) : null}
      <Days states={states} at={at} />
      <Weights contest={contest} girl={student.gender === 'f'} />
      {after}
    </Page>
  );
}

function Result({ contest, result }: { contest: MyContest; result: ContestResult }) {
  const { f } = useUi();
  const [quran, azkar, prayers] = contest.weights;
  return (
    <Page testID="academy-result">
      <StarCard color={NAVY}>
        <Text style={[k.onColorSub, s.centered]}>{whole(contestName(contest))}</Text>
        {result.place ? (
          <View testID="result-place" style={s.cup}>
            <Cup place={result.place} size={118} />
            <Text style={[k.onColor, s.centered, s.big]}>{whole(A.win.place(result.place, f.num(result.place)))}</Text>
          </View>
        ) : null}
        <Text testID="result-total" maxFontSizeMultiplier={1.2} style={s.total}>{tenths(result.total, f)}</Text>
        <Dates items={[[tenths(result.total - result.jabr, f), A.contest.of(f.num(100))], [`+ ${tenths(result.jabr, f)}`, A.contest.added]]} />
      </StarCard>
      <Card>
        <Bar testID="result-quran" title={contest.book ? A.parts.learn : A.contest.quran} sub={A.contest.committee} n={result.quran} max={quran * 10} color={GREEN} />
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
