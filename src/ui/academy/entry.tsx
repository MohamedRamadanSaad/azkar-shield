/** Coming in: the academy and the role, the phone, and the code sent to us from WhatsApp. */
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { FlatList, Linking, Pressable, Text, View } from 'react-native';
import { ARAB_COUNTRIES, OTHER_COUNTRIES, type Country } from '../../data/countries';
import { clockOf, COUNTRIES, flagOf, fold, fullPhone, phoneProblem, searchCountries, type Academy, type AcademyRole } from '../../domain/academy';
import { countryIn } from '../../data/countryNames';
import { academyText as A } from '../../i18n/academy';
import { CODE_SECS, type LoginStart, type LoginState } from '../../services/academyApi';
import { BottomSheet } from '../components/BottomSheet';
import { Chevron } from '../components/Chevron';
import { Icon, type IconName } from '../components/Icon';
import { softCard } from '../theme';
import { useBackStep } from '../backSteps';
import { useAppActive } from '../useAppActive';
import { useUi } from '../useUi';
import { Asking, Button, Card, Check, Heading, Hint, HUES, Input, Page, Row, Spin, styles as k, Tile, useRed, whole, Wrong } from './kit';
import { AcademyCard, AcademyMark } from './look';
import { academy, currentStaff, currentStudent, useAcademy, useAsk, useWork, wordOf } from './store';
import { entryStyles as s, pageStyles as p } from './sheets';
import type { AcademyNav } from './views';

const ROLES: readonly { role: AcademyRole; icon: IconName; hue: string }[] = [
  { role: 'student', icon: 'school', hue: HUES.green },
  { role: 'teacher', icon: 'teacher', hue: HUES.blue },
  { role: 'admin', icon: 'userShield', hue: HUES.violet },
];

/** First the academy alone (Mohamed, 25 Dec); who he is and how he enters come on its own page. */
export function Start({ nav }: { nav: AcademyNav }) {
  const { rtl } = useUi();
  const st = useAcademy();
  const { data, error, reload } = useAsk<{ academies: Academy[] }>('academies');
  // Already in, from his own page: back returns to the roles he came from.
  useBackStep(!!st.session && hasPlace(st), () => academy.set({ choosing: 'role' }));
  return (
    <Page testID="academy-start">
      {!data ? (
        <Asking error={error} onRetry={reload} />
      ) : (
        <>
          <Heading>{A.start.pick}</Heading>
          {data.academies.map((a) => (
            <Pressable
              key={a.id}
              testID={`academy-${a.id}`}
              accessibilityRole="button"
              accessibilityLabel={`${a.name}${A.comma}${a.place}`}
              onPress={() => {
                academy.set({ academy: a, ...(st.session ? { choosing: 'role' as const } : {}) });
                if (!st.session) nav.go({ at: 'enter' });
              }}
              style={({ pressed }) => (pressed ? k.pressed : null)}
            >
              <AcademyTop a={a} end={<Chevron direction={rtl ? 'left' : 'right'} size={20} color="#FFFFFF" />} />
            </Pressable>
          ))}
        </>
      )}
    </Page>
  );
}

function AcademyTop({ a, end }: { a: Academy; end?: ReactNode }) {
  return (
    <AcademyCard look={a.look}>
      <View style={s.line}>
        <AcademyMark id={a.id} look={a.look} />
        <View style={k.words}>
          <Text style={k.onColor}>{whole(a.name)}</Text>
          <Text style={k.onColorSub}>{whole(a.place)}</Text>
        </View>
        <AcademyLinks a={a} />
        {end}
      </View>
    </AcademyCard>
  );
}

/** Its site and its Facebook page (Mohamed, 25 Dec), each only when the owner wrote it. */
function AcademyLinks({ a }: { a: Academy }) {
  const links = ([['website', 'globe'], ['facebook', 'facebook']] as const).filter(([key]) => /^https?:\/\//i.test(a[key] ?? ''));
  if (!links.length) return null;
  return (
    <View style={s.links}>
      {links.map(([key, icon]) => (
        <Pressable key={key} testID={`academy-${key}-${a.id}`} accessibilityRole="link" accessibilityLabel={`${A.enter[key]}${A.comma}${a.name}`} hitSlop={4} onPress={() => void Linking.openURL(a[key]!).catch(() => undefined)} style={({ pressed }) => [s.link, pressed && k.pressed]}>
          <Icon name={icon} size={20} color="#FFFFFF" />
        </Pressable>
      ))}
    </View>
  );
}

const hasPlace = (st: ReturnType<typeof useAcademy>) => !!(st.session?.role === 'student' ? currentStudent(st) : currentStaff(st));

/** One academy: his role in it, then «تسجيل الدخول» or, for a student, «إنشاء حساب» (Mohamed, 25 Dec). */
export function Enter({ nav }: { nav: AcademyNav }) {
  const { tokens: c } = useUi();
  const st = useAcademy();
  const { data } = useAsk<{ academies: Academy[] }>('academies');
  const { session } = st;
  const chosen = (st.academy ?? data?.academies.find((x) => x.id === session?.academyId)) || null;
  // Already in: back is to his own page when he has one, else to the academies.
  useBackStep(!!session, () => academy.set(hasPlace(st) ? { choosing: false, role: session?.role, academy: null } : { choosing: 'academy' }));
  const go = (signUp: boolean) => {
    academy.set({ signUp });
    if (!session) return nav.go({ at: 'phone' });
    // The number was already proved: only the place changes.
    void academy.change({ role: st.role, academyId: chosen?.id ?? session.academyId, student: undefined }).then(nav.home);
  };
  return (
    <Page
      testID="academy-enter"
      footer={
        <>
          <Button testID="academy-sign-in" text={session ? A.enter.go : A.enter.signIn} onPress={() => go(false)} />
          {st.role === 'student' ? <Button testID="academy-sign-up" kind="soft" text={A.enter.signUp} onPress={() => go(true)} /> : null}
        </>
      }
    >
      {chosen ? <AcademyTop a={chosen} /> : null}
      {session ? <Button testID="academy-other" kind="soft" text={A.enter.other} onPress={() => academy.set({ choosing: 'academy' })} /> : null}
      <Heading>{A.start.as}</Heading>
      {ROLES.map(({ role, icon, hue }) => {
        const on = st.role === role;
        return (
          <Pressable
            key={role}
            testID={`academy-role-${role}`}
            accessibilityRole="radio"
            accessibilityState={{ selected: on }}
            accessibilityLabel={`${A.start.roles[role]}${A.comma}${A.start.roleHints[role]}`}
            onPress={() => academy.set({ role })}
            style={[softCard(c, 20), s.role, { borderWidth: 2, borderColor: on ? c.accent : 'transparent' }]}
          >
            <Row last lead={<Tile icon={icon} hue={hue} />} title={A.start.roles[role]} sub={A.start.roleHints[role]} end={<Check on={on} />} />
          </Pressable>
        );
      })}
      {st.role === 'student' ? null : <Hint>{A.start.note}</Hint>}
    </Page>
  );
}

export function CountrySheet({ visible, onClose, onPick, current }: { visible: boolean; onClose: () => void; onPick: (c: Country) => void; current: string }) {
  const { tokens: c, rtl, f, lang } = useUi();
  const [query, setQuery] = useState('');
  const items = useMemo((): (Country | string)[] => {
    if (query.trim()) return [...searchCountries(query, (x) => countryIn(x, lang))];
    // By name: the list is in the Arabic order.
    const rest = lang === 'ar' ? OTHER_COUNTRIES : [...OTHER_COUNTRIES].sort((a, b) => fold(countryIn(a, lang)).localeCompare(fold(countryIn(b, lang))));
    return [A.phone.arab, ...ARAB_COUNTRIES, A.phone.rest, ...rest];
  }, [query, lang]);
  return (
    <BottomSheet visible={visible} onClose={onClose} background={c.bg} rtl={rtl} maxHeight="85%" testID="country-sheet">
      <Text style={[k.sheetTitle, { color: c.ink }]}>{A.phone.countries}</Text>
      <Input testID="country-search" value={query} onChangeText={setQuery} placeholder={A.phone.search} accessibilityLabel={A.phone.search} />
      <FlatList
        data={items}
        keyExtractor={(x) => (typeof x === 'string' ? x : x[0])}
        keyboardShouldPersistTaps="handled"
        initialNumToRender={14}
        style={s.countries}
        ListEmptyComponent={<Hint center testID="country-none">{A.phone.none}</Hint>}
        renderItem={({ item }) =>
          typeof item === 'string' ? (
            <Heading>{item}</Heading>
          ) : (
            <Pressable
              testID={`country-${item[0]}`}
              accessibilityRole="button"
              accessibilityState={{ selected: item[0] === current }}
              accessibilityLabel={`${countryIn(item, lang)}${A.comma}${f.num(item[1])}`}
              onPress={() => {
                onPick(item);
                setQuery('');
                onClose();
              }}
              style={({ pressed }) => [s.country, { borderBottomColor: c.line }, item[0] === current && { backgroundColor: c.accentSoft }, pressed && k.pressed]}
            >
              <Text style={s.flag}>{flagOf(item[0])}</Text>
              <Text style={[s.countryName, { color: c.ink }]}>{countryIn(item, lang)}</Text>
              <Text testID="phone-code-latin" style={[s.code, { color: c.muted }]}>{`+${item[1]}`}</Text>
            </Pressable>
          )
        }
      />
    </BottomSheet>
  );
}

export function Phone({ nav }: { nav: AcademyNav }) {
  const { tokens: c, lang } = useUi();
  const st = useAcademy();
  const [open, setOpen] = useState(false);
  const [tried, setTried] = useState(false);
  const { busy, error, run } = useWork();
  const country = COUNTRIES.find((x) => x[0] === st.country) ?? COUNTRIES[0];
  const problem = phoneProblem(country[1], st.phone);
  const go = () => {
    setTried(true);
    if (problem) return;
    void run(async () => {
      const login = await st.api.send<LoginStart>('POST', 'login/start', { phone: fullPhone(country[1], st.phone) });
      academy.code(login);
      nav.go({ at: 'confirm' });
    });
  };
  return (
    <Page testID="academy-phone" footer={<Button testID="phone-whatsapp" icon="whatsapp" text={A.phone.verify} busy={busy} onPress={go} />}>
      <View style={s.head}>
        <Tile icon="phone" hue={HUES.green} size={48} />
        <Text accessibilityRole="header" style={[k.big, { color: c.ink }]}>{A.phone.ask}</Text>
        <Hint center>{st.role !== 'student' ? A.phone.staffWhy : st.signUp ? A.phone.why : A.phone.whyIn}</Hint>
      </View>
      {/* A number is written from the left in every language, its code first. */}
      <View style={s.phoneRow}>
        <Pressable testID="phone-country" accessibilityRole="button" accessibilityLabel={A.phone.code(countryIn(country, lang), country[1])} onPress={() => setOpen(true)} style={[k.input, s.codeBox, { backgroundColor: c.card, borderColor: c.line }]}>
          <Text maxFontSizeMultiplier={1.15} style={s.flag}>{flagOf(country[0])}</Text>
          <Text testID="phone-code-latin" maxFontSizeMultiplier={1.15} style={[s.codeText, { color: c.ink }]}>{`+${country[1]}`}</Text>
          <Icon name="down" size={16} color={c.muted} />
        </Pressable>
        <Input
          testID="phone-number"
          value={st.phone}
          onChangeText={(phone) => academy.set({ phone })}
          keyboardType="phone-pad"
          autoComplete="tel"
          maxLength={20}
          maxFontSizeMultiplier={1.15}
          accessibilityLabel={A.phone.title}
          bad={tried && !!problem}
          style={s.number}
          onSubmitEditing={go}
        />
      </View>
      <Card>
        <Pressable testID="phone-remember" accessibilityRole="checkbox" accessibilityState={{ checked: st.remember }} accessibilityLabel={A.phone.remember} onPress={() => academy.set({ remember: !st.remember })}>
          <Row last title={A.phone.remember} sub={st.remember ? A.phone.rememberHint : A.phone.forgetHint} end={<Check on={st.remember} />} />
        </Pressable>
      </Card>
      {tried && problem ? <Wrong testID="phone-wrong">{A.phone.problems[problem]}</Wrong> : error ? <Wrong>{A.error(error)}</Wrong> : null}
      <CountrySheet visible={open} onClose={() => setOpen(false)} current={country[0]} onPick={(x) => academy.set({ country: x[0] })} />
    </Page>
  );
}

/** How often we ask whether his message arrived, while the app is in front of him. */
export const POLL_MS = 2500;

export function Confirm({ nav }: { nav: AcademyNav }) {
  const { tokens: c, f } = useUi();
  const red = useRed();
  const { api, login, loginAt, sending: opened } = useAcademy();
  const active = useAppActive();
  const [state, setState] = useState<'waiting' | 'other' | 'hidden' | 'expired' | 'ok'>('waiting');
  const [problem, setProblem] = useState<string | null>(null);
  // By the clock, not by counting: the phone stops us while he is in WhatsApp (Mohamed, 25 Dec: «عد تنازلي ٣ دقائق»).
  const leftNow = () => Math.max(0, Math.ceil((loginAt + CODE_SECS * 1000 - Date.now()) / 1000));
  const [left, setLeft] = useState(leftNow);
  useEffect(() => {
    if (!login || state !== 'waiting') return;
    const timer = setInterval(() => {
      const n = leftNow();
      setLeft(n);
      // A message that came in its last second is still collected by the next question.
      if (n === 0 && Date.now() > loginAt + CODE_SECS * 1000 + 2 * POLL_MS) setState('expired');
    }, 1000);
    return () => clearInterval(timer);
  }, [login, loginAt, state]); // eslint-disable-line react-hooks/exhaustive-deps
  const open = useCallback(async () => {
    if (!login) return;
    setProblem(null);
    if (api.demo) return academy.sending();
    const text = `${A.confirm.message}: ${login.code}\n${A.confirm.warn}`;
    try {
      // Kept before leaving: the phone may close the app while he is in WhatsApp.
      await academy.sending();
      await Linking.openURL(`https://wa.me/${login.to}?text=${encodeURIComponent(text)}`);
    } catch {
      void academy.stopSending();
      setProblem(A.confirm.noApp);
    }
  }, [api, login]);
  useEffect(() => () => void academy.stopSending(), []);
  useEffect(() => {
    if (!login || !opened || !active || state !== 'waiting') return;
    let alive = true;
    let timer: ReturnType<typeof setTimeout>;
    const ask = async () => {
      try {
        const r = await api.send<LoginState>('POST', 'login/poll', { id: login.id, secret: login.secret });
        if (!alive) return;
        if (r.state === 'ok') {
          setState('ok');
          const { token, phone, students, staff } = r;
          await academy.enter(token, { phone, students, staff });
          nav.home();
          return;
        }
        if (r.state !== 'waiting') return setState(r.state);
      } catch (e) {
        if (!alive) return;
        // No network for a moment is not the end; a code past its time is.
        if (wordOf(e) === 'expired') return setState('expired');
      }
      if (alive) timer = setTimeout(() => void ask(), POLL_MS);
    };
    void ask();
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [api, login, opened, active, state]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!login) return <Page testID="academy-confirm"><Button testID="confirm-change" kind="soft" text={A.confirm.change} onPress={nav.back} /></Page>;
  const bad = state === 'other' || state === 'hidden' || state === 'expired';
  const step = (on: boolean, text: string, end?: ReactNode, going = false) => (
    <View style={s.step}>
      {going ? <Spin /> : <Check on={on} />}
      <Text style={[k.rowTitle, k.words, { color: on ? c.ink : c.muted, alignSelf: 'center' }]}>{text}</Text>
      {end}
    </View>
  );
  return (
    <Page
      testID="academy-confirm"
      footer={
        bad ? (
          <Button testID="confirm-change" text={state === 'expired' ? A.confirm.fresh : A.confirm.change} onPress={nav.back} />
        ) : (
          <Button testID="confirm-open" icon="whatsapp" kind={opened ? 'soft' : 'main'} text={opened ? A.confirm.again : A.confirm.open} onPress={() => void open()} disabled={state === 'ok'} />
        )
      }
    >
      <Text accessibilityRole="header" style={[k.big, { color: c.ink }]}>{A.confirm.ask}</Text>
      <Hint center>{A.confirm.how}</Hint>
      <View style={s.chat}>
        <View style={s.bubble}>
          <Text style={s.bubbleText}>{A.confirm.message}</Text>
          <Text testID="confirm-code" style={s.bubbleCode}>{f.num(login.code)}</Text>
          <Text style={s.bubbleWarn}>{A.confirm.warn}</Text>
        </View>
      </View>
      {bad ? <Card><Wrong testID="confirm-wrong">{A.confirm[state as 'other' | 'hidden' | 'expired']}</Wrong></Card> : (
        <Card>
          {step(opened, A.confirm.opened)}
          {step(
            state === 'ok',
            A.confirm.waiting,
            state === 'ok' ? null : <Text testID="confirm-left" accessibilityLabel={`${A.confirm.left}${A.comma}${f.num(clockOf(left))}`} style={[p.time, { color: left < 30 ? red : c.ink }]}>{whole(f.num(clockOf(left)))}</Text>,
            opened && state === 'waiting',
          )}
          {state === 'ok' ? step(false, A.confirm.entering) : null}
        </Card>
      )}
      {problem ? <Wrong>{problem}</Wrong> : null}
      <Hint>{A.confirm.privacy}</Hint>
    </Page>
  );
}

/** The phone is his, but nobody added it as a teacher or a manager. */
export function NotStaff({ nav }: { nav: AcademyNav }) {
  const { tokens: c } = useUi();
  const st = useAcademy();
  const role = st.session?.role ?? 'teacher';
  useBackStep(!currentStaff(st), () => academy.set({ choosing: 'role' }));
  if (currentStaff(st)) return null;
  return (
    <Page
      testID="academy-not-staff"
      footer={
        <>
          <Button testID="not-staff-student" text={A.notStaff.asStudent} onPress={() => {
            academy.set({ signUp: true });
            void academy.change({ role: 'student' });
          }} />
          <Button
            testID="not-staff-other"
            kind="soft"
            text={A.notStaff.other}
            onPress={() => {
              void academy.leave().then(() => nav.go({ at: 'phone' }));
            }}
          />
        </>
      }
    >
      <Card>
        <View style={s.head}>
          <Tile icon="userShield" hue={HUES.amber} size={48} />
          <Text accessibilityRole="header" style={[k.big, { color: c.ink }]}>{A.notStaff.title(A.start.roles[role])}</Text>
          <Hint center>{A.notStaff.body}</Hint>
        </View>
      </Card>
    </Page>
  );
}

/** The phone is his, and no student of this academy has it: he signed in where he needs a new account. */
export function NoStudent({ nav }: { nav: AcademyNav }) {
  const { tokens: c } = useUi();
  useBackStep(true, () => academy.set({ choosing: 'role' }));
  return (
    <Page
      testID="academy-no-student"
      footer={
        <>
          <Button testID="no-student-sign-up" text={A.enter.signUp} onPress={() => academy.set({ signUp: true })} />
          <Button testID="no-student-other" kind="soft" text={A.notStaff.other} onPress={() => void academy.leave().then(() => nav.go({ at: 'phone' }))} />
        </>
      }
    >
      <Card>
        <View style={s.head}>
          <Tile icon="school" hue={HUES.amber} size={48} />
          <Text accessibilityRole="header" style={[k.big, { color: c.ink }]}>{A.enter.none}</Text>
          <Hint center>{A.enter.noneBody}</Hint>
        </View>
      </Card>
    </Page>
  );
}
