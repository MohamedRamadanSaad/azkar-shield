/** The academies' first page: finding one by its name, kind, country, students and rating (Mohamed, 25 Dec), or by an invitation's code. */
import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { countryIn } from '../../data/countryNames';
import { flagOf, type Academy } from '../../domain/academy';
import { FIND_ALL, findAcademies, findCount, inviteCode, KINDS, MEMBER_STEPS, STAR_STEPS, type Applications, type Find, type Invite } from '../../domain/academyManage';
import { academyText as A } from '../../i18n/academy';
import { BottomSheet } from '../components/BottomSheet';
import { Chevron } from '../components/Chevron';
import { Icon } from '../components/Icon';
import { FONTS, MIN_TOUCH } from '../theme';
import { useBackStep } from '../backSteps';
import { useUi } from '../useUi';
import { ApplicationsList } from './apply';
import { circleWhen } from './circles';
import { Asking, Button, Card, Chips, Field, Heading, Hint, HUES, Input, Page, Row, SheetBody, styles as k, tenths, Tile, whole, Wrong } from './kit';
import { AcademyLinks } from './links';
import { AcademyCard, AcademyMark } from './look';
import { countryOf } from './phoneField';
import { entryStyles as s } from './sheets';
import { academy, currentStaff, currentStudent, useAcademy, useAsk, useWork } from './store';
import type { AcademyNav } from './views';

export function Start({ nav }: { nav: AcademyNav }) {
  const { tokens: c, rtl, f } = useUi();
  const st = useAcademy();
  const { data, error, reload } = useAsk<{ academies: Academy[] }>('academies');
  const asked = useAsk<Applications>(st.session ? 'applications' : null);
  const [find, setFind] = useState<Find>(FIND_ALL);
  const [sheet, setSheet] = useState<'filter' | 'code' | null>(null);
  // Already in, from his own page: back returns to the roles he came from.
  useBackStep(!!st.session && !!(currentStudent(st) ?? currentStaff(st)), () => academy.set({ choosing: 'role' }));
  if (!data) return <Page testID="academy-start"><Asking error={error} onRetry={reload} /></Page>;
  const shown = findAcademies(data.academies, find);
  const on = findCount(find);
  const open = (a: Academy) => {
    academy.set({ academy: a, ...(st.session ? { choosing: 'role' as const } : {}) });
    if (!st.session) nav.go({ at: 'enter' });
  };
  return (
    <Page testID="academy-start">
      {/* An accepted one opens on its panel: he is its manager from the moment he was accepted. */}
      {asked.data ? (
        <ApplicationsList
          data={asked.data}
          reload={async () => {
            await Promise.all([asked.reload(), reload(), academy.refresh()]);
          }}
          onOpen={(x) => {
            void academy.refresh().then(() => {
              const mine = academy.get().me?.staff.find((p) => p.role === 'admin' && p.academy === x.name);
              if (mine) void academy.change({ role: 'admin', academyId: mine.academyId }).then(nav.home);
            });
          }}
        />
      ) : null}
      <Heading>{A.start.pick}</Heading>
      <View style={l.search}>
        <Input testID="find-query" value={find.query} onChangeText={(query) => setFind({ ...find, query })} placeholder={A.manage.find.search} accessibilityLabel={A.manage.find.search} style={l.query} />
        <Pressable testID="find-filter" accessibilityRole="button" accessibilityLabel={on ? `${A.manage.find.filter}${A.comma}${f.num(on)}` : A.manage.find.filter} onPress={() => setSheet('filter')} style={({ pressed }) => [l.filter, { backgroundColor: on ? c.accent : c.card, borderColor: on ? c.accent : c.line }, pressed && k.pressed]}>
          <Icon name="filter" size={22} color={on ? c.onAccent : c.ink} />
        </Pressable>
      </View>
      {shown.map((a) => (
        <Pressable key={a.id} testID={`academy-${a.id}`} accessibilityRole="button" accessibilityLabel={[a.name, a.place, ...facts(a, f)].filter(Boolean).join(A.comma)} onPress={() => open(a)} style={({ pressed }) => (pressed ? k.pressed : null)}>
          <AcademyTop a={a} end={<Chevron direction={rtl ? 'left' : 'right'} size={20} color="#FFFFFF" />} />
        </Pressable>
      ))}
      {shown.length ? null : (
        <>
          <Hint center testID="find-none">{A.manage.find.none}</Hint>
          <Button testID="find-clear" kind="soft" text={A.manage.find.clear} onPress={() => setFind(FIND_ALL)} />
        </>
      )}
      <Card>
        <Row last testID="find-code" lead={<Tile icon="link" hue={HUES.violet} />} title={A.manage.find.code} onPress={() => setSheet('code')} end={<Chevron direction={rtl ? 'left' : 'right'} size={20} color={c.muted} />} />
      </Card>
      <FilterSheet visible={sheet === 'filter'} onClose={() => setSheet(null)} list={data.academies} find={find} onChange={setFind} />
      <CodeSheet visible={sheet === 'code'} onClose={() => setSheet(null)} onFound={(x) => openInvite(x, data.academies, () => nav.go({ at: 'enter' }))} />
    </Page>
  );
}

/** An invitation opens its academy with the new account chosen, and its circle goes with the request. */
export function openInvite(invite: Invite, list: readonly Academy[], enter: () => void): void {
  const at = list.find((a) => a.id === invite.academy);
  if (!at) return;
  const { session } = academy.get();
  academy.set({ invite, academy: at, role: 'student', signUp: true, ...(session ? { choosing: 'role' as const } : {}) });
  if (!session) enter();
}

/** The same from a link: the server and the list are asked first. A code that is over leaves him on the academies. */
export async function acceptInvite(code: string, enter: () => void): Promise<void> {
  try {
    await academy.open();
    const { api } = academy.get();
    const [invite, { academies }] = await Promise.all([api.get<Invite>(`invites/${code}`), api.get<{ academies: Academy[] }>('academies')]);
    openInvite(invite, academies, enter);
  } catch {
    // No network, or an invitation that ended: the academies are open before him.
  }
}

const facts = (a: Academy, f: ReturnType<typeof useUi>['f']): string[] => [
  ...(a.rating?.raters ? [A.manage.stars(tenths(a.rating.stars, f), f.num(a.rating.raters))] : []),
  ...(a.members ? [A.manage.members(a.members, f.num(a.members))] : []),
];

/** An academy's card. `all`: on its own page, with every one of its pages; on the list only the first two. */
export function AcademyTop({ a, end, all = false }: { a: Academy; end?: ReactNode; all?: boolean }) {
  const { f } = useUi();
  const kind = A.manage.kinds[a.kind ?? 'academy'];
  const links = a.links ?? {};
  return (
    <AcademyCard look={a.look}>
      <View style={s.line}>
        <AcademyMark id={a.id} look={a.look} name={a.name} />
        <View style={k.words}>
          <Text style={k.onColor}>{whole(a.name)}</Text>
          <Text style={k.onColorSub}>{whole([kind, a.place].filter(Boolean).join(A.comma))}</Text>
          {a.rating?.raters || a.members ? (
            <View style={l.facts}>
              {a.rating?.raters ? (
                <View testID={`academy-stars-${a.id}`} style={l.fact}>
                  <Icon name="star" size={15} color="#FFD479" fill="#FFD479" />
                  <Text style={l.factText}>{whole(tenths(a.rating.stars, f))}</Text>
                </View>
              ) : null}
              {a.members ? <Text style={l.factText}>{whole(A.manage.members(a.members, f.num(a.members)))}</Text> : null}
            </View>
          ) : null}
        </View>
        {all ? null : <AcademyLinks id={a.id} name={a.name} links={links} max={2} />}
        {end}
      </View>
      {all ? <AcademyLinks id={a.id} name={a.name} links={links} /> : null}
    </AcademyCard>
  );
}

/** Where his invitation takes him: the circle, its teacher and its times. */
export function InviteCard({ x }: { x: Invite }) {
  const { f } = useUi();
  const when = circleWhen(x.circle, f);
  return (
    <Card testID="invite-card">
      <Row last lead={<Tile icon="users" hue={HUES.green} />} title={A.manage.find.invited(x.circle.name)} sub={[x.circle.teacher && A.manage.find.with(x.circle.teacher), when].filter(Boolean).join(A.comma) || undefined} />
    </Card>
  );
}

function FilterSheet({ visible, onClose, list, find, onChange }: { visible: boolean; onClose: () => void; list: readonly Academy[]; find: Find; onChange: (f: Find) => void }) {
  const { tokens: c, rtl, f, lang } = useUi();
  const t = A.manage.find;
  // Only the countries there are academies in.
  const countries = [...new Set(list.map((a) => a.country ?? '').filter(Boolean))];
  const n = findAcademies(list, find).length;
  return (
    <BottomSheet visible={visible} onClose={onClose} background={c.bg} rtl={rtl} maxHeight="88%" testID="find-sheet">
      <Text style={[k.sheetTitle, { color: c.ink }]}>{t.filter}</Text>
      <SheetBody>
        <Field label={t.kind}>
          <Chips testID="find-kind" label={t.kind} options={[{ value: 'all', label: t.all }, ...KINDS.map((x) => ({ value: x as string, label: A.manage.kinds[x] }))]} value={find.kind || 'all'} onPick={(v) => onChange({ ...find, kind: v === 'all' ? '' : (v as Find['kind']) })} />
        </Field>
        {countries.length ? (
          <Field label={t.country}>
            <Chips testID="find-country" label={t.country} options={[{ value: 'all', label: t.all }, ...countries.map((x) => ({ value: x, label: `${flagOf(x)} ${countryIn(countryOf(x), lang)}` }))]} value={find.country || 'all'} onPick={(v) => onChange({ ...find, country: v === 'all' ? '' : v })} />
          </Field>
        ) : null}
        <Field label={t.members}>
          <Chips testID="find-members" label={t.members} options={MEMBER_STEPS.map((x) => ({ value: String(x), label: x ? t.from(f.num(x)) : t.all }))} value={String(find.members)} onPick={(v) => onChange({ ...find, members: Number(v) })} />
        </Field>
        <Field label={t.rating}>
          <Chips testID="find-stars" label={t.rating} options={STAR_STEPS.map((x) => ({ value: String(x), label: x ? t.from(tenths(x, f)) : t.all }))} value={String(find.stars)} onPick={(v) => onChange({ ...find, stars: Number(v) })} />
        </Field>
        <Field label={t.sort}>
          <Chips testID="find-sort" label={t.sort} options={(['name', 'members', 'stars'] as const).map((x) => ({ value: x, label: t.sorts[x] }))} value={find.sort} onPick={(sort) => onChange({ ...find, sort })} />
        </Field>
      </SheetBody>
      <View style={k.buttons}>
        <Button testID="find-show" flex text={t.show(f.num(n))} onPress={onClose} />
        <Button testID="find-reset" kind="soft" text={t.clear} onPress={() => onChange({ ...FIND_ALL, query: find.query })} />
      </View>
    </BottomSheet>
  );
}

function CodeSheet({ visible, onClose, onFound }: { visible: boolean; onClose: () => void; onFound: (x: Invite) => void }) {
  const { tokens: c, rtl } = useUi();
  const { api } = useAcademy();
  const [typed, setTyped] = useState('');
  const { busy, error, run } = useWork();
  const code = inviteCode(typed);
  const go = () =>
    void run(async () => {
      const x = await api.get<Invite>(`invites/${code}`);
      onClose();
      setTyped('');
      onFound(x);
    });
  return (
    <BottomSheet visible={visible} onClose={onClose} background={c.bg} rtl={rtl} testID="code-sheet">
      <Text style={[k.sheetTitle, { color: c.ink }]}>{A.manage.find.code}</Text>
      <Field label={A.manage.find.codeAsk}>
        <Input testID="code-input" value={typed} onChangeText={setTyped} autoCapitalize="characters" autoCorrect={false} maxLength={120} accessibilityLabel={A.manage.find.codeAsk} style={l.code} onSubmitEditing={() => (code.length === 6 ? go() : undefined)} />
      </Field>
      {error ? <Wrong>{A.manage.errors[error] ?? A.error(error)}</Wrong> : null}
      <Button testID="code-go" busy={busy} disabled={code.length !== 6} text={A.manage.find.codeGo} onPress={go} />
    </BottomSheet>
  );
}

const l = StyleSheet.create({
  search: { flexDirection: 'row', gap: 8 },
  query: { flex: 1, minWidth: 0 },
  filter: { width: 48, minHeight: MIN_TOUCH, borderRadius: 14, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  facts: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 12 },
  fact: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  factText: { fontFamily: FONTS.semibold, fontSize: 13, lineHeight: 21, color: '#FFFFFF' },
  code: { fontFamily: FONTS.bold, fontSize: 20, letterSpacing: 3, textAlign: 'center' },
});
