/** The manager's panel (Mohamed, 25 Dec; design أ): each part a tile that turns into its page. And the academy's own card, changed from here. */
import { useRef, useState } from 'react';
import { Image, Pressable, StyleSheet, Text, useWindowDimensions, View, type HostInstance } from 'react-native';
import { lookOf, tidyName, type AcademyLook, type StaffContest } from '../../domain/academy';
import { toWesternDigits } from '../../domain/arabic';
import { may, MOTIONS, type Links } from '../../domain/academyManage';
import { academyText as A } from '../../i18n/academy';
import { BottomSheet } from '../components/BottomSheet';
import { Icon, type IconName } from '../components/Icon';
import { FONTS } from '../theme';
import { useUi } from '../useUi';
import { MeButton } from './account';
import { Colors } from './apply';
import { usePanel, wordOfError } from './circles';
import { AcademyTop } from './find';
import { Asking, Button, Card, Check, Chips, Field, Hint, HUES, Input, Page, Row, styles as k, Tile, whole, Wrong } from './kit';
import { badLink, LinksEditor, tidyLinks } from './links';
import { AcademyCard, AcademyMark } from './look';
import { morphTo } from './morph';
import { ManagerNow } from './next';
import { pickLogo } from './pickLogo';
import { entryStyles as s } from './sheets';
import { useAcademy, useAsk, useWork } from './store';
import type { AcademyNav, AcademyView } from './views';

type Part = 'exams' | 'report' | 'attendance' | 'news' | 'table' | 'pupils' | 'circles' | 'teachers' | 'follow' | 'contests' | 'supers' | 'look' | 'removals';

export function ManagePage({ nav }: { nav: AcademyNav }) {
  const { f } = useUi();
  const { staff, data, error, reload } = usePanel();
  const contests = useAsk<{ contests: StaffContest[] }>(may(staff, 'contests') ? 'contests' : null, { staff: staff.id }).data?.contests ?? [];
  // Two beside each other have no room for a long word on a small phone or in large text: one under the other.
  const { width, fontScale } = useWindowDimensions();
  const narrow = width / fontScale < 340;
  if (!data) return <Page testID="academy-manage"><Asking error={error} onRetry={reload} /></Page>;
  const t = A.manage.panel;
  const teachers = data.staff.filter((x) => x.role === 'teacher');
  const supers = data.staff.filter((x) => x.role === 'super');
  const { students, waiting } = data.counts;
  const count = (n: number, words: (n: number, s: string) => string) => (n ? words(n, f.num(n)) : t.noneYet);
  const parts: { at: Part; title: string; sub: string; icon: IconName; color: string; wide?: boolean; on: boolean }[] = [
    { at: 'pupils', title: t.students, sub: count(students, A.manage.members), icon: 'school', color: '#0E7A53', wide: true, on: may(staff, 'students') },
    { at: 'teachers', title: t.teachers, sub: count(teachers.length, t.teachersN), icon: 'teacher', color: '#17568D', on: may(staff, 'teachers') },
    { at: 'circles', title: t.circles, sub: count(data.circles.length, t.circlesN), icon: 'users', color: '#0F6674', on: may(staff, 'circles') },
    { at: 'attendance', title: A.follow.came.title, sub: A.follow.came.sub, icon: 'userCheck', color: '#0E7A53', on: may(staff, 'students') },
    { at: 'follow', title: t.follow, sub: t.followHint, icon: 'stats', color: '#5B4190', on: may(staff, 'students') },
    { at: 'table', title: A.follow.table.title, sub: data.holidays?.[0]?.name ?? (data.circles.length ? t.circlesN(data.circles.length, f.num(data.circles.length)) : t.noneYet), icon: 'calendar', color: '#17568D', on: may(staff, 'students') },
    { at: 'news', title: A.follow.news.title, sub: A.follow.news.all, icon: 'broadcast', color: '#8A2F3B', on: may(staff, 'students') },
    { at: 'exams', title: A.shine.exams.title, sub: A.shine.exams.tile, icon: 'school', color: '#5B4190', on: may(staff, 'students') },
    { at: 'report', title: A.shine.report.title, sub: A.shine.report.tile, icon: 'stats', color: '#0F6674', on: may(staff, 'students') },
    { at: 'contests', title: t.contests, sub: t.contestsHint, icon: 'trophy', color: '#8A2F3B', on: may(staff, 'contests') },
    { at: 'supers', title: t.supers, sub: supers.length ? t.supersN(supers.length, f.num(supers.length)) : t.supersHint, icon: 'userShield', color: '#1E3A66', on: staff.role === 'admin' },
    { at: 'look', title: A.gone.place, sub: t.lookHint, icon: 'sliders', color: '#2F3A45', on: may(staff, 'academy') },
    { at: 'removals', title: A.gone.title, sub: data.removals ? A.gone.countN(data.removals, f.num(data.removals)) : A.gone.sub, icon: 'trash', color: '#8A2F3B', wide: true, on: staff.role === 'admin' && data.removals !== undefined },
  ];
  const look = lookOf(data.academy.look);
  const steps: { at: Part; done: boolean }[] = [
    { at: 'look', done: !!look.logo || Object.keys(data.academy.links ?? {}).length > 0 },
    { at: 'teachers', done: teachers.length > 0 },
    { at: 'circles', done: data.circles.length > 0 },
    { at: 'circles', done: students > 0 },
  ];
  return (
    <Page testID="academy-manage">
      <AcademyTop a={{ ...data.academy, members: students }} all end={<MeButton nav={nav} />} />
      <ManagerNow waiting={may(staff, 'students') ? waiting : 0} waitingText={t.waiting(waiting, f.num(waiting))} contests={contests} nav={nav} />
      {error ? <Wrong>{A.error(error)}</Wrong> : null}
      {staff.role === 'admin' && steps.some((x) => !x.done) ? (
        <Field label={t.start}>
          <Card testID="manage-steps">
            {steps.map((x, i) => (
              <Row key={i} testID={`manage-step-${i}`} last={i === steps.length - 1} lead={<Check on={x.done} />} title={t.steps[i]} onPress={x.done ? undefined : () => nav.go({ at: x.at })} />
            ))}
          </Card>
        </Field>
      ) : null}
      <View style={l.grid}>
        {parts.filter((x) => x.on).map((x) => <PartTile key={x.at} {...x} wide={x.wide || narrow} nav={nav} />)}
      </View>
      <Card>
        {may(staff, 'teachers') ? <Row testID="part-watch" lead={<Tile icon="teacher" hue={HUES.blue} />} title={A.shine.watch.title} sub={A.shine.watch.sub} onPress={() => nav.go({ at: 'watch' })} /> : null}
        {may(staff, 'circles') ? <Row testID="part-branches" lead={<Tile icon="pin" hue={HUES.violet} />} title={A.shine.branches.title} sub={A.shine.branches.sub} onPress={() => nav.go({ at: 'branches' })} /> : null}
        {staff.role === 'admin' ? <Row testID="part-cups" lead={<Tile icon="trophy" hue={HUES.amber} />} title={A.shine.cup.title} sub={A.shine.cup.sub} onPress={() => nav.go({ at: 'cups' })} /> : null}
        {staff.role === 'admin' ? <Row testID="part-log" lead={<Tile icon="history" hue={HUES.green} />} title={A.shine.log.title} sub={A.shine.log.sub} onPress={() => nav.go({ at: 'log' })} /> : null}
        <Row last testID="academy-account-row" lead={<Tile icon="userCircle" hue={HUES.blue} />} title={A.home.account} sub={staff.name} onPress={() => nav.go({ at: 'account' })} />
      </Card>
    </Page>
  );
}

function PartTile({ at, title, sub, icon, color, wide = false, nav }: { at: Part; title: string; sub: string; icon: IconName; color: string; wide?: boolean; nav: AcademyNav }) {
  const ref = useRef<HostInstance>(null);
  return (
    <Pressable
      ref={ref}
      testID={`part-${at}`}
      accessibilityRole="button"
      accessibilityLabel={`${title}${A.comma}${sub}`}
      onPress={() => morphTo(ref, at, color, () => nav.go({ at } as AcademyView))}
      style={({ pressed }) => [l.tile, wide && l.wide, { backgroundColor: color }, pressed && k.pressed]}
    >
      <View style={l.icon}><Icon name={icon} size={24} color="#FFFFFF" /></View>
      <View style={wide ? k.words : undefined}>
        <Text style={l.title}>{whole(title)}</Text>
        <Text style={l.sub}>{whole(sub)}</Text>
      </View>
    </Pressable>
  );
}

/** Its name, its mark, its colour and its pages, as they show to everyone. */
export function LookPage() {
  const { staff, data, error, reload } = usePanel();
  if (!data) return <Page testID="academy-look"><Asking error={error} onRetry={reload} /></Page>;
  return <LookForm key={data.academy.id} staff={staff.id} start={data.academy} reload={reload} />;
}

function LookForm({ staff, start, reload }: { staff: string; start: NonNullable<ReturnType<typeof usePanel>['data']>['academy']; reload: () => Promise<void> }) {
  const { api } = useAcademy();
  const { tokens: c, rtl, f } = useUi();
  const first = lookOf(start.look);
  const [x, setX] = useState<{ name: string; place: string; color: string; motion: AcademyLook['motion']; links: Links; registered: string }>({ registered: start.registered ? f.num(start.registered) : '', name: start.name, place: start.place, color: first.color, motion: first.motion, links: start.links ?? {} });
  /** The picture chosen now, as data; '' takes the mark away; null: as it was. */
  const [logo, setLogo] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [asking, setAsking] = useState(false);
  const { busy, error, run } = useWork();
  const picking = useWork();
  const t = A.manage.look;
  const edit = (change: Partial<typeof x>) => {
    setSaved(false);
    setX({ ...x, ...change });
  };
  const save = () =>
    void run(async () => {
      await api.send('PUT', 'academy', { staff, name: tidyName(x.name), place: tidyName(x.place), color: x.color, motion: x.motion, links: tidyLinks(x.links), registered: Number(toWesternDigits(x.registered).replace(/\D/g, '') || 0), ...(logo === null ? {} : { logo }) });
      await reload();
      setLogo(null);
      setSaved(true);
    });
  const hasLogo = logo === null ? !!first.logo : !!logo;
  return (
    <Page
      testID="academy-look"
      footer={
        <>
          {error ? <Wrong>{wordOfError(error)}</Wrong> : saved ? <Hint center testID="look-saved">{t.saved}</Hint> : logo === '' ? <Hint center testID="look-logo-gone">{A.gone.logoGone}</Hint> : null}
          <Button testID="look-save" busy={busy} disabled={tidyName(x.name).length < 2} text={t.save} onPress={save} />
        </>
      }
    >
      <AcademyCard look={{ color: x.color, motion: x.motion, logo: '' }}>
        <View style={s.line}>
          {logo ? <View style={[s.mark, l.mark]}><Image source={{ uri: logo }} style={l.picture} resizeMode="contain" accessibilityIgnoresInvertColors /></View> : <AcademyMark id={logo === '' ? '' : start.id} look={logo === '' ? undefined : start.look} name={x.name} color={x.color} />}
          <View style={k.words}>
            <Text style={k.onColor}>{whole(x.name)}</Text>
            <Text style={k.onColorSub}>{whole(x.place)}</Text>
          </View>
        </View>
      </AcademyCard>
      <Field label={t.logo} wrong={picking.error && wordOfError('bad_logo')}>
        <View style={k.buttons}>
          <Button
            testID="look-logo"
            flex
            kind="soft"
            icon="image"
            busy={picking.busy}
            text={hasLogo ? t.logoChange : t.logoPick}
            onPress={() =>
              void picking.run(async () => {
                const picked = await pickLogo();
                if (picked) {
                  setSaved(false);
                  setLogo(picked);
                }
              })
            }
          />
        </View>
      </Field>
      <Field label={A.manage.apply.name}><Input testID="look-name" value={x.name} onChangeText={(name) => edit({ name })} maxLength={120} accessibilityLabel={A.manage.apply.name} /></Field>
      <Field label={A.manage.apply.city}><Input testID="look-place" value={x.place} onChangeText={(place) => edit({ place })} maxLength={160} accessibilityLabel={A.manage.apply.city} /></Field>
      <Field label={A.gone.registered}>
        <Input testID="look-registered" value={x.registered} onChangeText={(registered) => edit({ registered })} keyboardType="number-pad" maxLength={7} placeholder={f.num(0)} accessibilityLabel={A.gone.registered} />
        <Hint>{A.gone.registeredHint}</Hint>
      </Field>
      <Field label={A.manage.apply.color}><Colors value={x.color} onPick={(color) => edit({ color })} /></Field>
      <Field label={t.motion}><Chips testID="look-motion" label={t.motion} options={MOTIONS.map((m) => ({ value: m, label: t.motions[m] }))} value={x.motion} onPick={(motion) => edit({ motion })} /></Field>
      <Field label={A.manage.apply.links}><LinksEditor value={x.links} onChange={(links) => edit({ links })} bad={badLink(error)} /></Field>
      {/* What takes something away is the last of the page, and asks first (Mohamed, 27 Dec). */}
      {hasLogo ? <Card><Row last testID="look-logo-remove" lead={<Tile icon="trash" hue={HUES.red} />} title={A.gone.logo} onPress={() => setAsking(true)} /></Card> : null}
      <BottomSheet visible={asking} onClose={() => setAsking(false)} background={c.bg} rtl={rtl} testID="logo-sheet">
        <Text accessibilityRole="header" style={[k.sheetTitle, { color: c.ink }]}>{A.gone.logo}</Text>
        <Wrong>{A.gone.logoAsk}</Wrong>
        <Button testID="look-logo-yes" kind="danger" icon="trash" text={A.gone.logoYes} onPress={() => {
          setSaved(false);
          setLogo('');
          setAsking(false);
        }} />
        <Button testID="look-logo-no" kind="soft" text={A.cancel} onPress={() => setAsking(false)} />
      </BottomSheet>
    </Page>
  );
}

const l = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  tile: { flexGrow: 1, flexBasis: '45%', minHeight: 124, borderRadius: 22, padding: 14, justifyContent: 'space-between', gap: 10 },
  wide: { flexBasis: '100%', minHeight: 84, flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-start', gap: 14 },
  icon: { width: 44, height: 44, borderRadius: 15, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.18)' },
  title: { alignSelf: 'flex-start', fontFamily: FONTS.bold, fontSize: 16.5, lineHeight: 26, color: '#FFFFFF' },
  sub: { alignSelf: 'flex-start', fontFamily: FONTS.regular, fontSize: 12.5, lineHeight: 20, color: '#EAEEF2' },
  mark: { width: 56, height: 56 },
  picture: { width: 52, height: 52 },
});
