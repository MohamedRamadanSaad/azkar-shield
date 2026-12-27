/**
 * «حسابي» (Mohamed, 26 Dec: «يكون بروفايل، بصورته وإحصاءاته»): who he is, his numbers and his week. Going out stands
 * at the top; what cannot be undone is inside the settings, so nobody presses it by mistake.
 */
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { ageOn, dayShare, streakOf, type DayLog, type Me, type OwnStudent, type StudentHome } from '../../domain/academy';
import { cameShare } from '../../domain/academyShine';
import { dateKey } from '../../domain/sessions';
import { addDaysToKey } from '../../domain/wird';
import { academyText as A } from '../../i18n/academy';
import { useApp } from '../../state/AppState';
import { BottomSheet } from '../components/BottomSheet';
import { Icon } from '../components/Icon';
import { softCard } from '../theme';
import { useUi } from '../useUi';
import { fresher, useAzkarDay } from './daySync';
import { ChildrenCard, GuardianSheet, refreshMe } from './family';
import { Avatar, Button, Card, Check, dayOf, Hint, HUES, Page, Row, SheetBody, styles as k, Tile, whole, Wrong } from './kit';
import { AcademyCard } from './look';
import { AskRemoval } from './removals';
import { Blocks, ReportSheet } from './safety';
import { pickPhoto } from './pickLogo';
import { useCircle } from './staff';
import { academy, currentStaff, currentStudent, useAcademy, useAsk, useWork } from './store';
import type { AcademyNav } from './views';

const PHOTO_AGE = 15;
const DAYS = 60;
type Sheet = 'out' | 'settings' | 'leave' | 'all' | 'photo' | 'guardian' | 'report';

export function AccountPage({ nav }: { nav: AcademyNav }) {
  const st = useAcademy();
  const student = st.session?.role === 'student' ? currentStudent(st) : null;
  const staff = student ? null : currentStaff(st);
  const who = student ?? staff;
  const [sheet, setSheet] = useState<Sheet | null>(null);
  const mine = student ? (st.me?.students.filter((x) => x.academyId === student.academyId) ?? []) : [];
  const { rtl } = useUi();
  return (
    <Page testID="academy-account">
      {/* A long word takes a line of its own on a small phone. */}
      <View style={[k.buttons, { flexWrap: 'wrap' }]}>
        <View style={l.top}><Button testID="account-settings" kind="soft" icon="settings" text={A.more.account.settings} onPress={() => setSheet('settings')} /></View>
        <View style={l.top}><Button testID="account-out" kind="soft" icon="external" text={A.more.account.out} onPress={() => setSheet('out')} /></View>
      </View>
      {who ? (
        <AcademyCard look={who.look}>
          <View style={l.head}>
            <Photo id={who.id} name={who.name} photo={who.photo} rtl={rtl} onPress={() => setSheet('photo')} />
            <Text accessibilityRole="header" testID="account-name" style={[k.onColor, l.center]}>{whole(who.name)}</Text>
            <Text style={[k.onColorSub, l.center]}>{whole(student ? [student.circle?.name, student.teacher].filter(Boolean).join(A.comma) || student.academy : `${A.start.roles[staff!.role === 'teacher' ? 'teacher' : 'admin']}${A.comma}${staff!.academy}`)}</Text>
          </View>
        </AcademyCard>
      ) : null}
      {student?.state === 'accepted' ? <StudentStats key={student.id} student={student} /> : staff ? <StaffStats /> : null}
      {student ? (
        <>
          <Hint>{A.more.account.brothers}</Hint>
          <Card>
            {mine.map((x) => (
              <Row key={x.id} testID={`account-${x.id}`} lead={<Avatar name={x.name} id={x.id} photo={x.photo} />} title={x.name} sub={x.state === 'accepted' ? x.teacher : x.state === 'removing' ? A.gone.stopped : x.state === 'waiting' ? A.wait.title : A.wait.declined} end={x.id === student.id ? <Check /> : undefined} onPress={() => void academy.change({ student: x.id })} />
            ))}
            <Row last testID="account-add" lead={<Tile icon="plus" hue={HUES.green} />} title={A.account.add} onPress={() => {
              academy.set({ form: { ...st.form, name: '', day: '', month: '', year: '', gender: '', grade: '', juz: null, mutun: [], sahabi: '' } });
              nav.go({ at: 'join' });
            }} />
          </Card>
        </>
      ) : null}
      <ChildrenCard nav={nav} />
      <Sheets sheet={sheet} show={setSheet} nav={nav} student={student} />
      {who && typeof who.photo === 'string' ? <PhotoSheet key={`${sheet}`} visible={sheet === 'photo'} onClose={() => setSheet(null)} id={who.id} has={!!who.photo} student={student} /> : null}
      {student ? <ReportSheet visible={sheet === 'report'} onClose={() => setSheet(null)} about={[...(student.teacherId ? [{ kind: 'staff' as const, id: student.teacherId, name: student.teacher }] : []), { kind: 'academy' as const, id: student.academyId, name: student.academy }]} /> : null}
      {student ? <GuardianSheet key={`g${sheet === 'guardian'}`} student={student.id} phone={student.guardianPhone ?? ''} visible={sheet === 'guardian'} onClose={() => setSheet(null)} onSaved={refreshMe} /> : null}
    </Page>
  );
}

/** A server that keeps no pictures says nothing of them, and the letter is not pressed. */
function Photo({ id, name, photo, rtl, onPress }: { id: string; name: string; photo?: string | null; rtl: boolean; onPress: () => void }) {
  const face = <Avatar name={name} id={id} photo={photo} size={96} onWhite />;
  if (typeof photo !== 'string') return <View style={l.ring}>{face}</View>;
  return (
    <Pressable testID="account-photo" accessibilityRole="button" accessibilityLabel={photo ? A.more.account.photoChange : A.more.account.photoPick} onPress={onPress} style={({ pressed }) => [l.ring, pressed && k.pressed]}>
      {face}
      <View style={[l.camera, rtl ? { left: -2 } : { right: -2 }]}><Icon name="camera" size={19} color="#17202B" /></View>
    </Pressable>
  );
}

function Stats({ items }: { items: readonly { id: string; n: string; text: string }[] }) {
  const { tokens: c } = useUi();
  return (
    <View style={l.grid}>
      {items.map((x) => (
        <View key={x.id} testID={`stat-${x.id}`} style={[softCard(c, 18), l.stat]}>
          <Text style={[l.n, { color: c.ink }]}>{x.n}</Text>
          <Text style={[k.numberText, { color: c.muted }]}>{whole(x.text)}</Text>
        </View>
      ))}
    </View>
  );
}

function StudentStats({ student }: { student: OwnStudent }) {
  const { tokens: c, f } = useUi();
  const { now } = useApp();
  const today = dateKey(now);
  const { today: mine } = useAzkarDay(student.id);
  const { data } = useAsk<{ days: readonly DayLog[] }>('days', { student: student.id, from: addDaysToKey(today, 1 - DAYS), to: today });
  const home = useAsk<StudentHome>('home', { student: student.id, day: today }).data;
  const none = (day: string): DayLog => ({ day, morning: 0, evening: 0, dhikr: 0, beads: 0, prayers: {} });
  const kept = data?.days ?? [];
  const days = [...kept.filter((d) => d.day !== today), fresher(kept.find((d) => d.day === today) ?? none(today), mine)];
  const week = Array.from({ length: 7 }, (_, i) => addDaysToKey(today, i - 6)).map((day) => days.find((d) => d.day === day) ?? none(day));
  const came = home?.came ? cameShare(home.came) : null;
  const t = A.more.account;
  return (
    <>
      <Stats
        items={[
          { id: 'streak', n: f.num(streakOf(days, today, (d) => addDaysToKey(d, -1))), text: t.streak },
          { id: 'juz', n: f.num(student.juz), text: t.held },
          { id: 'came', n: came === null ? '-' : `${f.num(came)}%`, text: t.came },
          { id: 'passed', n: f.num(home?.exams?.filter((x) => x.state === 'passed').length ?? 0), text: t.passed },
        ]}
      />
      <Card testID="account-week">
        <Text accessibilityRole="header" style={[k.rowTitle, { color: c.ink }]}>{whole(t.week)}</Text>
        <Text style={[k.rowSub, { color: c.muted }]}>{whole(t.weekHint)}</Text>
        <View style={l.week}>
          {week.map((d) => {
            const share = dayShare(d);
            const at = dayOf(d.day);
            return (
              <View key={d.day} accessible accessibilityLabel={`${f.weekday(at)}${A.comma}${f.num(Math.round(100 * share))}%`} style={l.day}>
                <View style={[l.track, { backgroundColor: c.track }]}><View style={{ height: `${Math.round(100 * share)}%`, backgroundColor: c.accent, borderRadius: 8 }} /></View>
                <Text maxFontSizeMultiplier={1.2} style={[k.rowSub, l.dayN, { color: d.day === today ? c.ink : c.muted }]}>{f.num(at.getDate())}</Text>
              </View>
            );
          })}
        </View>
      </Card>
    </>
  );
}

function StaffStats() {
  const { f } = useUi();
  const { data } = useCircle();
  if (!data) return null;
  return (
    <Stats
      items={[
        { id: 'students', n: f.num(data.students.length), text: A.circle.all },
        { id: 'opened', n: f.num(data.students.filter((x) => x.openedToday).length), text: A.more.account.opened },
        { id: 'circles', n: f.num((data.circles ?? []).length), text: A.manage.panel.circles },
        { id: 'inbox', n: f.num(data.inbox.length), text: A.more.account.waiting },
      ]}
    />
  );
}

/** Going out, the settings, and the two that end in erasing: a warning he agrees to, then the manager's word (removals.tsx). */
function Sheets({ sheet, show, nav, student }: { sheet: Sheet | null; show: (s: Sheet | null) => void; nav: AcademyNav; student: OwnStudent | null }) {
  const { tokens: c, rtl } = useUi();
  const st = useAcademy();
  const { busy, error, run, clear } = useWork();
  const t = A.more.account;
  const to = (next: Sheet | null) => {
    clear();
    show(next);
  };
  const open = sheet === 'out' || sheet === 'settings' || sheet === 'leave' || sheet === 'all';
  const title = sheet === 'out' ? t.outAsk : sheet === 'leave' ? A.manage.join.leave : sheet === 'all' ? A.account.remove : t.settings;
  return (
    <BottomSheet visible={open} onClose={() => to(null)} background={c.bg} rtl={rtl} maxHeight="88%" testID="account-sheet">
      <Text accessibilityRole="header" style={[k.sheetTitle, { color: c.ink }]}>{title}</Text>
      {sheet === 'settings' ? (
        <SheetBody>
          <Card>
            {st.me?.phone ? <Row lead={<Tile icon="phone" hue={HUES.green} />} title={t.phone} sub={`\u2066+${st.me.phone}\u2069`} /> : null}
            {student?.state === 'accepted' ? <Row testID="account-guardian" lead={<Tile icon="careHeart" hue={HUES.violet} />} title={A.follow.guardian.title} sub={student.guardianPhone ? `\u2066+${student.guardianPhone}\u2069` : A.follow.guardian.none} onPress={() => to('guardian')} /> : null}
            <Row last testID="account-role" lead={<Tile icon="userShield" hue={HUES.blue} />} title={A.account.role} onPress={() => {
              to(null);
              academy.set({ choosing: 'role' });
              nav.home();
            }} />
          </Card>
          {student ? <Card><Row last testID="account-report" lead={<Tile icon="flag" hue={HUES.amber} />} title={A.safe.settings} sub={A.safe.settingsHint} onPress={() => to('report')} /></Card> : null}
          <Blocks />
          <Card>
            {student && student.state !== 'removing' ? <Row testID="account-leave" lead={<Tile icon="external" hue={HUES.red} />} title={A.manage.join.leave} onPress={() => to('leave')} /> : null}
            <Row last testID="account-remove" lead={<Tile icon="trash" hue={HUES.red} />} title={A.account.remove} onPress={() => to('all')} />
          </Card>
        </SheetBody>
      ) : sheet === 'out' ? (
        <>
          <Hint center>{t.outBody}</Hint>
          <Button testID="account-out-yes" busy={busy} text={t.outYes} onPress={() => void run(async () => {
            // Out on this phone even with no network: the key is dropped here first.
            await st.api.send('POST', 'logout').catch(() => undefined);
            await academy.leave();
            nav.home();
          })} />
        </>
      ) : sheet === 'leave' ? (
        <SheetBody>
          <AskRemoval testID="account-leave" warn={A.gone.leave} busy={busy} error={error} onSend={() => void run(async () => {
            const me = await st.api.send<Me>('DELETE', `students/${student!.id}`);
            academy.set({ me });
            to(null);
            // A request nobody accepted is gone at once, and maybe he has no other here.
            if (!me.students.some((x) => x.academyId === student!.academyId)) {
              await academy.change({ student: undefined });
              academy.set({ choosing: 'academy' });
            }
            nav.home();
          })} />
        </SheetBody>
      ) : sheet === 'all' ? (
        <SheetBody>
          <AskRemoval testID="account-remove" warn={A.gone.all} busy={busy} error={error} onSend={() => void run(async () => {
            const { waiting } = await st.api.send<{ waiting?: boolean }>('DELETE', 'me');
            // In an academy, he waits for it, stopped; in none, all of him is already gone.
            if (waiting) await academy.refresh();
            else await academy.leave(true);
            to(null);
            nav.home();
          })} />
        </SheetBody>
      ) : null}
      {error && sheet === 'out' ? <Wrong>{A.error(error)}</Wrong> : null}
      <Button testID="account-no" kind="soft" text={sheet === 'settings' ? A.done : A.cancel} onPress={() => to(sheet === 'leave' || sheet === 'all' ? 'settings' : null)} />
    </BottomSheet>
  );
}

function PhotoSheet({ visible, onClose, id, has, student }: { visible: boolean; onClose: () => void; id: string; has: boolean; student: OwnStudent | null }) {
  const { tokens: c, rtl } = useUi();
  const { now } = useApp();
  const { api } = useAcademy();
  const [agreed, setAgreed] = useState(false);
  const [bad, setBad] = useState(false);
  const { busy, error, run } = useWork();
  const t = A.more.account;
  const young = !!student && ageOn(student.birth, dateKey(now)) < PHOTO_AGE;
  const save = async (photo: string) => {
    academy.set({ me: await api.send<Me>('PUT', `photos/${id}`, { photo, guardianOk: agreed }) });
    onClose();
  };
  const choose = () =>
    void run(async () => {
      setBad(false);
      const photo = await pickPhoto().catch(() => 'bad');
      if (photo === 'bad') setBad(true);
      else if (photo) await save(photo);
    });
  return (
    <BottomSheet visible={visible} onClose={onClose} background={c.bg} rtl={rtl} testID="photo-sheet">
      <Text accessibilityRole="header" style={[k.sheetTitle, { color: c.ink }]}>{t.photo}</Text>
      <Hint center testID="photo-who">{!student ? t.photoStaff : student.gender === 'f' ? t.photoGirl : t.photoWho}</Hint>
      {young ? (
        <Pressable testID="photo-ok" accessibilityRole="checkbox" accessibilityState={{ checked: agreed }} accessibilityLabel={t.photoOk} onPress={() => setAgreed(!agreed)}>
          <Row last lead={<Check on={agreed} />} title={t.photoOk} />
        </Pressable>
      ) : null}
      {bad || error ? <Wrong>{bad || error === 'bad_photo' ? t.photoBad : A.error(error!)}</Wrong> : null}
      <Button testID="photo-pick" icon="image" busy={busy} disabled={young && !agreed} text={has ? t.photoChange : t.photoPick} onPress={choose} />
      {has ? <Button testID="photo-remove" kind="danger" icon="trash" disabled={busy} text={t.photoRemove} onPress={() => void run(() => save(''))} /> : null}
      <Button testID="photo-no" kind="soft" text={A.cancel} onPress={onClose} />
    </BottomSheet>
  );
}

/** «حسابي» on the academy's card: his picture, or the first letter of his name. */
export function MeButton({ nav }: { nav: AcademyNav }) {
  const st = useAcademy();
  const who = st.session?.role === 'student' ? currentStudent(st) : currentStaff(st);
  if (!who) return null;
  return (
    <Pressable testID="academy-me" accessibilityRole="button" accessibilityLabel={A.home.account} hitSlop={4} onPress={() => nav.go({ at: 'account' })} style={({ pressed }) => [l.me, pressed && k.pressed]}>
      <Avatar name={who.name} id={who.id} photo={who.photo} size={44} onWhite />
    </Pressable>
  );
}

const l = StyleSheet.create({
  top: { flexGrow: 1 },
  head: { alignItems: 'center', gap: 4 },
  center: { alignSelf: 'center', textAlign: 'center' },
  ring: { borderRadius: 54, padding: 4, backgroundColor: '#FFFFFF', marginBottom: 6 },
  camera: { position: 'absolute', bottom: 0, width: 36, height: 36, borderRadius: 18, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#D9D6CC', alignItems: 'center', justifyContent: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  stat: { flexBasis: '45%', flexGrow: 1, minWidth: 0, alignItems: 'center', paddingVertical: 12, paddingHorizontal: 8 },
  n: { ...StyleSheet.flatten(k.numberN), fontSize: 26, lineHeight: 38 },
  week: { flexDirection: 'row', gap: 8, paddingTop: 10 },
  day: { flex: 1, alignItems: 'center', gap: 4 },
  track: { alignSelf: 'stretch', height: 64, borderRadius: 8, overflow: 'hidden', justifyContent: 'flex-end' },
  dayN: { alignSelf: 'center', textAlign: 'center' },
  me: { borderRadius: 26, padding: 3, backgroundColor: '#FFFFFF' },
});
