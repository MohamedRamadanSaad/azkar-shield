/** The student: his day (board «أ», the wird first), the extra dhikr, the prayers, his marks and the contest. */
import { useState } from 'react';
import { Pressable, Share, Text, View } from 'react-native';
import { answered, AZKAR_MAX, EXTRA_MAX, HAS_SUNNAH, HIFZ_MAX, PRAYER_IDS, totalOf, type AzkarMark, type ContestLevel, type DayLog, type OwnStudent, type PrayerAnswer, type Prayers, type Score, type StudentHome, type TeacherWird } from '../../domain/academy';
import { computeDayTimes } from '../../domain/prayerTimes';
import { dateKey } from '../../domain/sessions';
import { addDaysToKey, ayahIndex } from '../../domain/wird';
import { academyText as A } from '../../i18n/academy';
import { zikrCountHaptic } from '../../services/haptics';
import { useApp } from '../../state/AppState';
import { Icon, type IconName } from '../components/Icon';
import { useBackStep } from '../backSteps';
import { useUi } from '../useUi';
import { AccountSheet } from './account';
import { useAzkarDay } from './daySync';
import { AcademyCard, AcademyMark } from './look';
import { Asking, BROWN, Button, Card, Check, dayOf, dayText, GREEN, Heading, Hint, HUES, NAVY, Page, Pill, rangeText, Row, StarCard, styles as k, Tile, Wrong } from './kit';
import { pageStyles as p } from './sheets';
import { currentStudent, useAcademy, useAsk, useWork } from './store';
import type { AcademyNav } from './views';

export const useStudent = (): OwnStudent => currentStudent(useAcademy())!;

function WirdCard({ wird, today, nav, onDone }: { wird: TeacherWird; today: string; nav: AcademyNav; onDone: () => void }) {
  const { f } = useUi();
  const { api } = useAcademy();
  const { busy, run } = useWork();
  const fresh = wird.kind === 'new';
  const color = fresh ? NAVY : GREEN;
  const done = wird.state === 'done';
  return (
    <StarCard color={color} testID={`wird-${wird.id}`}>
      <View style={p.line}>
        <Icon name={fresh ? 'book' : 'repeat'} size={26} color="#FFFFFF" />
        <View style={k.words}>
          <Text style={k.onColor}>{fresh ? A.home.new : A.home.review}</Text>
          <Text style={k.onColorSub}>{rangeText(wird.from, wird.to, f)}</Text>
        </View>
        <Text maxFontSizeMultiplier={1} style={p.duePill}>{fresh ? A.home.due(dayText(wird.due, today, f)) : dayText(wird.due, today, f)}</Text>
      </View>
      {done ? (
        <Text style={k.onColorSub}>{A.home.finished}</Text>
      ) : (
        <View style={k.buttons}>
          <Pressable testID={`wird-open-${wird.id}`} accessibilityRole="button" onPress={() => nav.openMushaf(ayahIndex(...wird.from))} style={({ pressed }) => [p.wirdButton, pressed && k.pressed]}>
            <Text style={[p.wirdButtonText, { color }]}>{fresh ? A.home.openNew : A.home.openReview}</Text>
          </Pressable>
          <Pressable
            testID={`wird-done-${wird.id}`}
            accessibilityRole="button"
            disabled={busy}
            onPress={() => void run(async () => {
              await api.send('POST', `wirds/${wird.id}`);
              onDone();
            })}
            style={({ pressed }) => [p.wirdButton, p.wirdButtonSoft, (pressed || busy) && k.pressed]}
          >
            <Text style={[p.wirdButtonText, { color: '#FFFFFF' }]}>{A.home.finish}</Text>
          </Pressable>
        </View>
      )}
    </StarCard>
  );
}

export function StudentPage({ student, nav }: { student: OwnStudent; nav: AcademyNav }) {
  const { tokens: c, f } = useUi();
  const { now } = useApp();
  const today = dateKey(now);
  const [account, setAccount] = useState(false);
  const { data, error, reload } = useAsk<StudentHome>('home', { student: student.id, day: today });
  const { today: mine } = useAzkarDay(student.id);
  if (!data) return <Page testID="academy-home"><Asking error={error} onRetry={reload} /></Page>;
  const wirds = [...data.wirds].sort((a, b) => Number(a.state === 'done') - Number(b.state === 'done') || a.due.localeCompare(b.due) || (a.kind === 'new' ? -1 : 1)).slice(0, 4);
  const mark = (x: 'morning' | 'evening'): AzkarMark => Math.max(mine[x], data.day[x]) as AzkarMark;
  const azkar = (kind: 'm' | 'e') => {
    const m = mark(kind === 'm' ? 'morning' : 'evening');
    const whole = m === 2 ? A.home.inTime : m === 1 ? A.home.part : kind === 'm' ? A.home.whenM : A.home.whenE;
    return (
      <Row
        testID={`academy-azkar-${kind}`}
        lead={<Tile icon={kind === 'm' ? 'sunHigh' : 'sunset'} hue={kind === 'm' ? HUES.amber : HUES.violet} />}
        title={kind === 'm' ? A.home.morning : A.home.evening}
        sub={whole}
        end={m === 2 ? <Check /> : <Pill text={m === 1 ? A.home.more : A.home.begin} />}
        onPress={() => nav.openAzkar(kind)}
      />
    );
  };
  const said = data.day.prayers.excused ? null : answered(data.day.prayers);
  const contest = data.contest;
  const left = contest ? Math.round((dayOf(contest.day).getTime() - dayOf(today).getTime()) / 86_400_000) : 0;
  return (
    <Page testID="academy-home">
      <AcademyCard look={student.look} testID="academy-card">
        <View style={p.line}>
          <AcademyMark id={student.academyId} look={student.look} />
          <View style={k.words}>
            <Text style={k.onColor}>{student.academy}</Text>
            <Text style={k.onColorSub}>{A.home.teacher(student.teacher)}</Text>
          </View>
        </View>
      </AcademyCard>
      {wirds.length ? wirds.map((w) => <WirdCard key={w.id} wird={w} today={today} nav={nav} onDone={() => void reload()} />) : (
        <Card testID="academy-no-wird"><Row last lead={<Tile icon="book" hue={HUES.blue} />} title={A.home.noWird} sub={A.home.noWirdHint} /></Card>
      )}
      <View style={k.buttons}>
        <Button testID="academy-recite" flex kind="soft" icon="mic" text={A.home.recite} onPress={() => { const w = wirds.find((x) => x.state === 'open'); nav.go({ at: 'send', kind: 'tasmee', from: w?.from, to: w?.to }); }} />
        <Button testID="academy-ask" flex kind="soft" icon="ask" text={A.home.ask} onPress={() => nav.go({ at: 'send', kind: 'question' })} />
      </View>
      <Heading>{A.home.tasks}</Heading>
      <Card>
        {azkar('m')}
        {azkar('e')}
        <Row testID="academy-prayers-row" lead={<Tile icon="mosque" hue={HUES.green} />} title={A.home.prayers} sub={said === null ? A.home.excused : A.home.answered(f.num(said), f.num(5))} end={said === 5 || said === null ? <Check /> : <Pill text={`${f.num(said)}/${f.num(5)}`} />} onPress={() => nav.go({ at: 'prayers' })} />
        <Row testID="academy-dhikr-row" last lead={<Tile icon="repeat" hue={HUES.blue} />} title={A.home.dhikr} sub={A.home.dhikrHint} end={<Pill hue={HUES.blue} text={f.num(Math.max(mine.dhikr, data.day.dhikr))} />} onPress={() => nav.go({ at: 'dhikr' })} />
      </Card>
      <Card>
        <Row testID="academy-replies-row" lead={<Tile icon="headphones" hue={HUES.violet} />} title={A.home.replies} sub={data.replies ? A.home.newReplies(data.replies, f.num(data.replies)) : A.home.noReplies} end={data.replies ? <Pill hue={HUES.amber} text={f.num(data.replies)} /> : undefined} onPress={() => nav.go({ at: 'replies' })} />
        <Row testID="academy-score-row" lead={<Tile icon="stats" hue={HUES.green} />} title={A.home.score} sub={A.home.scoreHint} onPress={() => nav.go({ at: 'score' })} />
        <Row testID="academy-account-row" last lead={<Tile icon="userCircle" hue={HUES.blue} />} title={A.home.account} sub={A.home.accountHint} onPress={() => setAccount(true)} />
      </Card>
      {contest ? (
        <Pressable testID="academy-contest-row" accessibilityRole="button" onPress={() => nav.go({ at: 'contest' })}>
          <StarCard color={BROWN}>
            <View style={p.line}>
              <Icon name="moonStars" size={26} color="#FFFFFF" />
              <View style={k.words}>
                <Text style={k.onColor}>{A.home.contest}</Text>
                {contest.number ? <Text testID="contest-number-latin" style={[k.onColorSub, p.latin]}>{contest.number}</Text> : <Text style={k.onColorSub}>{A.home.enter}</Text>}
              </View>
              {left > 0 ? <Text maxFontSizeMultiplier={1} style={p.duePill}>{A.daysLeft(left, f.num(left))}</Text> : null}
            </View>
          </StarCard>
        </Pressable>
      ) : null}
      {error ? <Text style={[k.wrong, { color: c.muted }]}>{A.error(error)}</Text> : null}
      <AccountSheet visible={account} onClose={() => setAccount(false)} nav={nav} />
    </Page>
  );
}

export function Dhikr() {
  const { tokens: c, f } = useUi();
  const { addExtra } = useApp();
  const student = useStudent();
  const { today } = useAzkarDay(student.id);
  return (
    <Page testID="academy-dhikr">
      <Card><Text testID="dhikr-zikr-text" style={[p.dhikrText, { color: c.ink }]}>{A.dhikr.text}</Text>{A.dhikr.meaning ? <Hint center testID="dhikr-meaning">{A.dhikr.meaning}</Hint> : null}</Card>
      <Pressable
        testID="dhikr-tap"
        accessibilityRole="button"
        accessibilityLabel={`${A.dhikr.tap}${A.comma}${A.dhikr.today} ${f.num(today.dhikr)}`}
        onPress={() => {
          zikrCountHaptic();
          addExtra();
        }}
        style={({ pressed }) => [p.dhikrTap, { backgroundColor: c.accent }, pressed && { transform: [{ scale: 0.97 }] }]}
      >
        <Text testID="dhikr-count" maxFontSizeMultiplier={1.2} style={[p.dhikrN, { color: c.onAccent }]}>{f.num(today.dhikr)}</Text>
      </Pressable>
      <Hint center>{A.dhikr.tap}</Hint>
      <Hint center>{A.dhikr.note}</Hint>
    </Page>
  );
}

export function PrayersPage() {
  const { t, tokens: c, f } = useUi();
  const { now, settings } = useApp();
  const { api } = useAcademy();
  const student = useStudent();
  const today = dateKey(now);
  const from = addDaysToKey(today, -6);
  const [day, setDay] = useState(today);
  const { data, error, reload } = useAsk<{ days: DayLog[] }>('days', { student: student.id, from, to: today });
  // What he just pressed shows at once; the server's word follows.
  const [local, setLocal] = useState<Record<string, Prayers>>({});
  const { error: failed, run } = useWork();
  if (!data) return <Page testID="academy-prayers"><Asking error={error} onRetry={reload} /></Page>;
  const prayers = local[day] ?? data.days.find((d) => d.day === day)?.prayers ?? {};
  const times = computeDayTimes(dayOf(day), settings.location, settings.offsets, settings.method);
  const save = (next: Prayers) => {
    setLocal((x) => ({ ...x, [day]: next }));
    void run(async () => {
      await api.send('PUT', 'days', { student: student.id, day, prayers: next });
      await reload();
    });
  };
  const option = (on: boolean, text: string, press: () => void, id: string, tick = false) => (
    <Pressable key={id} testID={id} accessibilityRole={tick ? 'checkbox' : 'radio'} accessibilityState={tick ? { checked: on } : { selected: on }} accessibilityLabel={text} onPress={press} style={[p.small, p.choice, on ? { backgroundColor: c.accent, borderColor: c.accent } : { backgroundColor: c.cardAlt, borderColor: c.line }]}>
      {tick && on ? <Icon name="check" size={14} color={c.onAccent} strokeWidth={2.6} /> : null}
      <Text style={[p.smallText, { color: on ? c.onAccent : c.ink }]}>{text}</Text>
    </Pressable>
  );
  return (
    <Page testID="academy-prayers">
      <View style={[p.three, { gap: 3 }]}>
        {Array.from({ length: 7 }, (_, i) => addDaysToKey(from, i)).map((d) => (
          <Pressable key={d} testID={`prayers-day-${d}`} accessibilityRole="radio" accessibilityState={{ selected: d === day }} accessibilityLabel={f.gregorian(dayOf(d))} onPress={() => setDay(d)} style={[p.small, p.third, { paddingHorizontal: 2, backgroundColor: d === day ? c.accent : c.card, borderColor: d === day ? c.accent : c.line }]}>
            <Text maxFontSizeMultiplier={1.2} style={[p.smallText, { color: d === day ? c.onAccent : c.ink }]}>{f.num(dayOf(d).getDate())}</Text>
          </Pressable>
        ))}
      </View>
      {prayers.excused ? null : (
        <Card>
          {PRAYER_IDS.map((id, i) => {
            const a = prayers[id];
            const sunnah = !!a?.endsWith('+');
            const set = (place: 'm' | 'h', plus: boolean) => save({ ...prayers, [id]: `${place}${plus ? '+' : ''}` as PrayerAnswer });
            const come = now.getTime() >= times[id].getTime();
            return (
              <View key={id} style={[p.prayer, i < 4 && { borderBottomWidth: 1, borderBottomColor: c.line }]}>
                <Text maxFontSizeMultiplier={1} style={[p.prayerName, { color: c.ink }]}>{t.prayers[id]}</Text>
                {come ? (
                  <View style={p.prayerChoices}>
                    {option(a?.[0] === 'm', A.prayers.mosque, () => set('m', sunnah), `prayer-${id}-m`)}
                    {option(a?.[0] === 'h', A.prayers.home, () => set('h', sunnah), `prayer-${id}-h`)}
                    {HAS_SUNNAH[id] && a ? option(sunnah, A.prayers.sunnah, () => set(a[0] as 'm' | 'h', !sunnah), `prayer-${id}-s`, true) : null}
                  </View>
                ) : (
                  <Text style={[k.rowSub, { color: c.muted, flex: 1, alignSelf: 'center' }]}>{A.prayers.later}</Text>
                )}
              </View>
            );
          })}
        </Card>
      )}
      <Card>
        <Row last testID="prayers-excused" lead={<Tile icon="careHeart" hue={HUES.violet} />} title={A.prayers.excused} sub={A.prayers.excusedHint} end={<Check on={!!prayers.excused} />} onPress={() => save(prayers.excused ? {} : { excused: true })} />
      </Card>
      {failed ? <Wrong>{A.error(failed)}</Wrong> : null}
      <Hint>{A.prayers.note}</Hint>
    </Page>
  );
}
export function ScorePage() {
  const { tokens: c, f } = useUi();
  const { now } = useApp();
  const student = useStudent();
  const { data, error, reload } = useAsk<{ score: Score; from: string; to: string }>('score', { student: student.id, day: dateKey(now) });
  if (!data) return <Page testID="academy-score"><Asking error={error} onRetry={reload} /></Page>;
  const { score } = data;
  const line = (id: string, title: string, n: number | null, max: number, hint: string, color: string, last = false) => (
    <View key={id} testID={`score-${id}`} style={[p.scoreRow, !last && { borderBottomWidth: 1, borderBottomColor: c.line }]}>
      <View style={p.scoreHead}>
        <Text style={[k.rowTitle, { color: c.ink, flexShrink: 1 }]}>{title}</Text>
        <Text style={[p.scoreN, { color: c.ink }]}>{n === null ? A.score.notYet : `${f.num(n)} ${A.score.of(f.num(max))}`}</Text>
      </View>
      <View style={[p.bar, { backgroundColor: c.track }]}><View style={{ width: `${Math.round((100 * (n ?? 0)) / max)}%`, backgroundColor: color }} /></View>
      <Text style={[k.rowSub, { color: c.muted }]}>{hint}</Text>
    </View>
  );
  return (
    <Page testID="academy-score">
      <Card>
        <View style={k.gap}>
          <View style={[p.ring, { borderColor: GREEN }]}>
            <Text testID="score-total" maxFontSizeMultiplier={1.2} style={[p.ringN, { color: c.ink }]}>{f.num(totalOf(score))}</Text>
            <Text maxFontSizeMultiplier={1.2} style={[k.rowSub, { color: c.muted, alignSelf: 'center' }]}>{A.score.of(f.num(100))}</Text>
          </View>
          {data.from && data.to ? <Hint center>{A.score.period(f.dayMonth(dayOf(data.from)), f.dayMonth(dayOf(data.to)))}</Hint> : null}
        </View>
      </Card>
      <Card>
        {line('hifz', A.score.hifz, score.hifz, HIFZ_MAX, A.score.hifzHint, GREEN)}
        {line('azkar', A.score.azkar, score.azkar, AZKAR_MAX, A.score.azkarHint(f.num(score.azkarDays), f.num(score.azkarTotal)), HUES.amber)}
        {line('extra', A.score.extra, score.extra, EXTRA_MAX, A.score.extraHint, HUES.blue, true)}
      </Card>
      <Hint>{A.score.private}</Hint>
    </Page>
  );
}

const LEVELS: readonly { level: ContestLevel; icon: IconName; hue: string; from: number }[] = [
  { level: 'juz1', icon: 'star', hue: HUES.amber, from: 0 },
  { level: 'juz5', icon: 'book', hue: HUES.green, from: 5 },
  { level: 'juz10', icon: 'flame', hue: HUES.red, from: 10 },
  { level: 'juz30', icon: 'trophy', hue: HUES.violet, from: 30 },
];

export function ContestPage() {
  const { tokens: c, f } = useUi();
  const { now } = useApp();
  const { api } = useAcademy();
  const student = useStudent();
  const today = dateKey(now);
  const { data, error, reload } = useAsk<StudentHome>('home', { student: student.id, day: today });
  const [picked, setPicked] = useState<ContestLevel | null>(null);
  const [changing, setChanging] = useState(false);
  useBackStep(changing, () => setChanging(false));
  const { busy, error: failed, run } = useWork();
  if (!data?.contest) return <Page testID="academy-contest"><Asking error={data ? 'closed' : error} onRetry={reload} /></Page>;
  const { contest } = data;
  const suits = [...LEVELS].reverse().find((x) => student.juz >= x.from)!.level;
  const level = picked ?? contest.level ?? suits;
  const number = contest.number;
  if (number && !changing)
    return (
      <Page
        testID="academy-contest"
        footer={
          <View style={k.buttons}>
            <Button testID="contest-share" flex icon="share" text={A.contest.share} onPress={() => void Share.share({ message: A.contest.message(number, student.academy) }).catch(() => undefined)} />
            {contest.open ? <Button testID="contest-change" flex kind="soft" text={A.contest.change} onPress={() => setChanging(true)} /> : null}
          </View>
        }
      >
        <StarCard color={NAVY} testID="contest-card">
          <View style={p.line}>
            <AcademyMark id={student.academyId} look={student.look} size={50} />
            <View style={k.words}>
              <Text style={k.onColor}>{A.contest.title}</Text>
              <Text style={k.onColorSub}>{student.academy}</Text>
            </View>
          </View>
          <Text style={k.onColorSub}>{A.contest.number}</Text>
          <View style={p.numberBox}><Text testID="contest-number-latin" numberOfLines={1} adjustsFontSizeToFit style={p.number}>{number}</Text></View>
          <View style={p.numberBox}>
            <Text style={[k.onColor, { alignSelf: 'center', textAlign: 'center' }]}>{student.name}</Text>
            <Text style={[k.onColorSub, { alignSelf: 'center' }]}>{contest.level ? A.contest.levels[contest.level] : ''}</Text>
          </View>
        </StarCard>
        <Hint center>{A.contest.keep}</Hint>
      </Page>
    );
  return (
    <Page
      testID="academy-contest"
      footer={
        <>
          {failed ? <Wrong>{A.error(failed)}</Wrong> : null}
          <Button testID="contest-enter" busy={busy} disabled={!contest.open} text={A.contest.enter} onPress={() => void run(async () => {
            await api.send('POST', 'contest', { student: student.id, level });
            await reload();
            setChanging(false);
          })} />
        </>
      }
    >
      <StarCard color={NAVY}>
        <Text style={k.onColorSub}>{student.academy}</Text>
        <Text accessibilityRole="header" style={[k.onColor, { fontSize: 21, lineHeight: 33 }]}>{A.contest.name}</Text>
        <Text style={k.onColorSub}>{contest.day ? `${f.gregorian(dayOf(contest.day))}${A.comma}${A.contest.free}` : A.contest.free}</Text>
      </StarCard>
      <Heading>{A.contest.level}</Heading>
      {LEVELS.map((x) => (
        <View key={x.level} style={{ borderRadius: 22, borderWidth: 2, borderColor: x.level === level ? c.accent : 'transparent' }}>
          <Card>
            <Row last testID={`contest-${x.level}`} lead={<Tile icon={x.icon} hue={x.hue} />} title={A.contest.levels[x.level]} sub={x.level === suits ? A.contest.suits : undefined} end={<Check on={x.level === level} />} onPress={() => setPicked(x.level)} />
          </Card>
        </View>
      ))}
    </Page>
  );
}
