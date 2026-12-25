/**
 * «+»: an academy, a charity or a circle asks to join (Mohamed, 25 Dec; design أ, four steps), and the owner's
 * answer. Its number is proved by WhatsApp as any other; accepted, he is its manager and makes the rest himself.
 */
import { useState } from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { fullPhone, tidyName } from '../../domain/academy';
import { applyProblems, APPLY_STEPS, CARD_COLORS, EMPTY_APPLY, KINDS, waLink, type AcademyKind, type Application, type Applications, type ApplyField, type ApplyForm } from '../../domain/academyManage';
import { countryIn } from '../../data/countryNames';
import { academyText as A } from '../../i18n/academy';
import type { LoginStart } from '../../services/academyApi';
import { BottomSheet } from '../components/BottomSheet';
import type { IconName } from '../components/Icon';
import { Segmented } from '../components/Segmented';
import { softLayout } from '../motion';
import { softCard } from '../theme';
import { useBackStep } from '../backSteps';
import { useUi } from '../useUi';
import { Button, Card, Check, Field, Hint, HUES, Input, Opener, Page, Pill, Row, SheetBody, styles as k, Tile, whole, Wrong } from './kit';
import { AcademyLinks, badLink, LinksEditor, tidyLinks } from './links';
import { AcademyCard, AcademyMark } from './look';
import { CountrySheet, countryOf, PhoneField } from './phoneField';
import { entryStyles as s } from './sheets';
import { academy, useAcademy, useWork } from './store';
import type { AcademyNav } from './views';

export const KIND_ICONS: Readonly<Record<AcademyKind, { icon: IconName; hue: string }>> = {
  academy: { icon: 'teacher', hue: HUES.blue },
  charity: { icon: 'heart', hue: HUES.red },
  circle: { icon: 'users', hue: HUES.green },
};

/** Sent with a proved number: now when he is signed in, else as soon as WhatsApp proves it (Confirm). */
export async function sendApplication(): Promise<void> {
  const { api, apply } = academy.get();
  if (!apply) return;
  await api.send('POST', 'applications', { ...apply, name: tidyName(apply.name), city: tidyName(apply.city), boss: tidyName(apply.boss), links: tidyLinks(apply.links) });
  academy.set({ apply: null, applyStep: 0, choosing: 'academy' });
}

export function ApplyPage({ nav }: { nav: AcademyNav }) {
  const { tokens: c, f, lang } = useUi();
  const st = useAcademy();
  const form = st.apply ?? EMPTY_APPLY;
  const step = st.applyStep;
  const [tried, setTried] = useState(false);
  const [open, setOpen] = useState(false);
  const { busy, error, run } = useWork();
  const signedIn = !!st.session;
  const edit = (change: Partial<ApplyForm>) => academy.set({ apply: { ...form, ...change } });
  const to = (n: number) => {
    softLayout();
    setTried(false);
    academy.set({ applyStep: n });
  };
  useBackStep(step > 0, () => to(step - 1));
  const problems = applyProblems(form, step, signedIn ? undefined : { code: countryOf(st.country)[1], typed: st.phone });
  const wrong = (x: ApplyField) => tried && problems.includes(x) && A.manage.apply.problems[x];
  const next = () => {
    setTried(true);
    if (problems.length) return;
    if (step < APPLY_STEPS - 1) return to(step + 1);
    void run(async () => {
      if (signedIn) {
        await sendApplication();
        return nav.home();
      }
      // His number first; the request goes the moment it is proved.
      academy.set({ role: 'admin', academy: null, signUp: false });
      const login = await st.api.send<LoginStart>('POST', 'login/start', { phone: fullPhone(countryOf(st.country)[1], st.phone) });
      academy.set({ login });
      nav.go({ at: 'confirm' });
    });
  };
  const t = A.manage.apply;
  const linkWrong = badLink(error);
  return (
    <Page
      testID="academy-apply"
      footer={
        <>
          {error ? <Wrong>{A.manage.errors[error] ?? A.error(error)}</Wrong> : null}
          {linkWrong ? <Button testID="apply-fix-link" kind="soft" text={A.manage.pages[linkWrong]} onPress={() => to(2)} /> : null}
          <Button testID="apply-next" busy={busy} icon={step === APPLY_STEPS - 1 && !signedIn ? 'whatsapp' : undefined} text={step < APPLY_STEPS - 1 ? t.next : signedIn ? t.send : A.phone.verify} onPress={next} />
        </>
      }
    >
      <View accessible accessibilityLabel={t.step(f.num(step + 1), f.num(APPLY_STEPS))} style={a.steps}>
        {Array.from({ length: APPLY_STEPS }, (_, i) => <View key={i} style={[a.step, i === step && a.stepOn, { backgroundColor: i <= step ? c.accent : c.line }]} />)}
      </View>
      {step === 0 ? (
        <>
          <Field label={t.kind}>
            <View accessibilityRole="radiogroup" accessibilityLabel={t.kind} style={k.gap}>
              {KINDS.map((x) => {
                const on = form.kind === x;
                return (
                  <Pressable key={x} testID={`apply-kind-${x}`} accessibilityRole="radio" accessibilityState={{ selected: on }} accessibilityLabel={`${A.manage.kinds[x]}${A.comma}${A.manage.kindHints[x]}`} onPress={() => edit({ kind: x })} style={[softCard(c, 18), s.role, { borderWidth: 2, borderColor: on ? c.accent : 'transparent' }]}>
                    <Row last lead={<Tile {...KIND_ICONS[x]} />} title={A.manage.kinds[x]} sub={A.manage.kindHints[x]} end={<Check on={on} />} />
                  </Pressable>
                );
              })}
            </View>
          </Field>
          <Field label={t.name} wrong={wrong('name')}>
            <Input testID="apply-name" value={form.name} onChangeText={(name) => edit({ name })} placeholder={t.names[form.kind]} maxLength={120} accessibilityLabel={t.name} bad={!!wrong('name')} />
          </Field>
          <Field label={t.country} wrong={wrong('country')}>
            <Opener testID="apply-country" label={t.country} text={form.country ? countryIn(countryOf(form.country), lang) : null} hint={A.pick} bad={!!wrong('country')} onPress={() => setOpen(true)} />
          </Field>
          <Field label={t.city} wrong={wrong('city')}>
            <Input testID="apply-city" value={form.city} onChangeText={(city) => edit({ city })} maxLength={80} accessibilityLabel={t.city} bad={!!wrong('city')} />
          </Field>
          <CountrySheet codes={false} visible={open} onClose={() => setOpen(false)} current={form.country} onPick={(x) => edit({ country: x[0] })} />
        </>
      ) : null}
      {step === 1 ? (
        <>
          <Field label={form.kind === 'circle' ? t.sheikh : t.boss} wrong={wrong('boss')}>
            <Input testID="apply-boss" value={form.boss} onChangeText={(boss) => edit({ boss })} maxLength={80} accessibilityLabel={form.kind === 'circle' ? t.sheikh : t.boss} bad={!!wrong('boss')} autoComplete="name" />
          </Field>
          <Field label={t.phone} wrong={wrong('phone')}>
            {signedIn ? (
              <Card><Row last lead={<Tile icon="userCheck" hue={HUES.green} />} title={`\u2066+${st.me?.phone ?? ''}\u2069`} sub={t.phoneOk} /></Card>
            ) : (
              <PhoneField testID="apply-phone" country={st.country} phone={st.phone} onCountry={(country) => academy.set({ country })} onPhone={(phone) => academy.set({ phone })} bad={!!wrong('phone')} label={t.phone} />
            )}
          </Field>
          {signedIn ? null : <Hint>{t.phoneWhy}</Hint>}
          <Field label={t.way}>
            <Segmented testID="apply-way" fill label={t.way} value={form.way} onChange={(way) => edit({ way })} options={(['in', 'on', 'both'] as const).map((x) => ({ value: x, label: t.ways[x] }))} colors={{ track: c.cardAlt, active: c.accent, activeInk: c.onAccent, ink: c.ink }} />
          </Field>
        </>
      ) : null}
      {step === 2 ? (
        <Field label={t.links}>
          <Hint>{t.linksHint}</Hint>
          <LinksEditor value={form.links} onChange={(links) => edit({ links })} bad={linkWrong} />
        </Field>
      ) : null}
      {step === 3 ? (
        <>
          <ApplicationCard x={form} />
          <Field label={t.color}><Colors value={form.color} onPick={(color) => edit({ color })} /></Field>
          <Hint>{t.preview}</Hint>
        </>
      ) : null}
    </Page>
  );
}

export function Colors({ value, onPick }: { value: string; onPick: (v: string) => void }) {
  const { tokens: c, f } = useUi();
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={A.manage.apply.color} style={a.colors}>
      {CARD_COLORS.map((x, i) => (
        <Pressable key={x} testID={`color-${i}`} accessibilityRole="radio" accessibilityState={{ selected: x === value }} accessibilityLabel={`${A.manage.apply.color}${A.comma}${f.num(i + 1)}`} onPress={() => onPick(x)} style={[a.color, { borderColor: x === value ? c.ink : 'transparent' }]}>
          <View style={[a.dot, { backgroundColor: x }]} />
        </Pressable>
      ))}
    </View>
  );
}

function ApplicationCard({ x, children }: { x: ApplyForm; children?: React.ReactNode }) {
  return (
    <AcademyCard look={{ color: x.color, motion: 'stars', logo: '' }}>
      <View style={s.line}>
        <AcademyMark id="" name={x.name} color={x.color} />
        <View style={k.words}>
          <Text style={k.onColor}>{whole(x.name)}</Text>
          <Text style={k.onColorSub}>{whole(`${A.manage.kinds[x.kind]}${A.comma}${x.city}`)}</Text>
        </View>
        <AcademyLinks id="new" name={x.name} links={Object.fromEntries(Object.entries(tidyLinks(x.links)).map(([key, v]) => [key, /^https:/i.test(v) ? v : `https://${v}`]))} max={3} />
      </View>
      {children}
    </AcademyCard>
  );
}

/** On the academies' first page: what he asked for and where it stands; for the owner, who waits for his word. */
export function ApplicationsList({ data, reload, onOpen }: { data: Applications; reload: () => Promise<void>; onOpen: (x: Application) => void }) {
  const { tokens: c, rtl, lang } = useUi();
  const { api } = useAcademy();
  const [shown, setShown] = useState<Application | null>(null);
  const [no, setNo] = useState(false);
  const [reason, setReason] = useState('');
  const { busy, error, run, clear } = useWork();
  const t = A.manage.apply;
  const close = () => {
    setShown(null);
    setNo(false);
    setReason('');
    clear();
  };
  const answer = (yes: boolean) =>
    void run(async () => {
      await api.send('POST', `applications/${shown!.id}`, yes ? { answer: 'accept' } : { answer: 'decline', reason: reason.trim() });
      await reload();
      close();
    });
  const hues = { waiting: HUES.amber, accepted: HUES.green, declined: HUES.red } as const;
  return (
    <>
      {data.waiting.length ? (
        <Field label={t.owner}>
          <Card testID="applications-waiting">
            {data.waiting.map((x, i) => <Row key={x.id} testID={`application-${x.id}`} last={i === data.waiting.length - 1} lead={<Tile {...KIND_ICONS[x.kind]} />} title={x.name} sub={`${A.manage.kinds[x.kind]}${A.comma}${countryIn(countryOf(x.country), lang)}${A.comma}${x.city}`} end={<Pill hue={HUES.amber} text={A.circle.fresh} />} onPress={() => setShown(x)} />)}
          </Card>
        </Field>
      ) : null}
      {data.mine.length ? (
        <Field label={t.mine}>
          <Card testID="applications-mine">
            {data.mine.map((x, i) => <Row key={x.id} testID={`mine-${x.id}`} last={i === data.mine.length - 1} lead={<Tile {...KIND_ICONS[x.kind]} />} title={x.name} sub={x.state === 'waiting' ? t.waitingHint : x.state === 'accepted' ? t.open : x.reason || A.manage.kinds[x.kind]} end={<Pill hue={hues[x.state]} text={t.state[x.state]} />} onPress={x.state === 'accepted' ? () => onOpen(x) : undefined} />)}
          </Card>
        </Field>
      ) : null}
      <BottomSheet visible={!!shown} onClose={close} background={c.bg} rtl={rtl} maxHeight="88%" testID="application-sheet">
        {shown ? (
          <>
            <SheetBody>
              <ApplicationCard x={shown} />
              <Card>
                <Row lead={<Tile icon="userShield" hue={HUES.violet} />} title={shown.boss} sub={`\u2066+${shown.phone}\u2069`} />
                <Row last lead={<Tile icon="pin" hue={HUES.green} />} title={`${countryIn(countryOf(shown.country), lang)}${A.comma}${shown.city}`} sub={shown.way === 'both' ? `${t.ways.in}${A.comma}${t.ways.on}` : t.ways[shown.way]} />
              </Card>
              {no ? <Field label={t.reason}><Input testID="application-reason" value={reason} onChangeText={setReason} maxLength={300} accessibilityLabel={t.reason} /></Field> : <Hint>{t.acceptHint}</Hint>}
            </SheetBody>
            {error ? <Wrong>{A.error(error)}</Wrong> : null}
            {no ? null : <Button testID="application-yes" busy={busy} text={t.accept} onPress={() => answer(true)} />}
            <View style={k.buttons}>
              <Button testID="application-write" flex kind="soft" icon="whatsapp" text={A.manage.students.write} onPress={() => void Linking.openURL(waLink(shown.phone, '')).catch(() => undefined)} />
              <Button testID="application-no" flex kind="danger" busy={busy && no} text={no ? t.declineYes : t.decline} onPress={() => (no ? answer(false) : setNo(true))} />
            </View>
          </>
        ) : null}
      </BottomSheet>
    </>
  );
}

const a = StyleSheet.create({
  steps: { flexDirection: 'row', gap: 6, alignSelf: 'center', paddingVertical: 4 },
  step: { width: 18, height: 6, borderRadius: 3 },
  stepOn: { width: 42 },
  colors: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  color: { width: 48, height: 48, borderRadius: 24, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  dot: { width: 36, height: 36, borderRadius: 18 },
});
