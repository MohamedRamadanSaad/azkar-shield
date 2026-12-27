/** The academies' first page: finding one by its name, kind, country, students and rating (Mohamed, 25 Dec), or by an invitation's code. */
import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { countryIn } from '../../data/countryNames';
import { flagOf, type Academy } from '../../domain/academy';
import { FIND_ALL, findAcademies, findCount, inviteCode, KINDS, MEMBER_STEPS, registeredOf, STAR_STEPS, type Applications, type Find, type Invite } from '../../domain/academyManage';
import { academyText as A } from '../../i18n/academy';
import { BottomSheet } from '../components/BottomSheet';
import { Chevron } from '../components/Chevron';
import { Icon } from '../components/Icon';
import { FONTS } from '../theme';
import { useBackStep } from '../backSteps';
import { useUi } from '../useUi';
import { ApplicationsList } from './apply';
import { circleWhen } from './circles';
import { SearchRow } from './filter';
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
      {data.academies.length ? <Heading>{A.start.pick}</Heading> : null}
      {data.academies.length ? <SearchRow testID="find" query={find.query} onQuery={(query) => setFind({ ...find, query })} hint={A.manage.find.search} on={on} onOpen={() => setSheet('filter')} /> : null}
      {shown.map((a) => (
        <Pressable key={a.id} testID={`academy-${a.id}`} accessibilityRole="button" accessibilityLabel={[a.name, a.place, ...facts(a, f)].filter(Boolean).join(A.comma)} onPress={() => open(a)} style={({ pressed }) => (pressed ? k.pressed : null)}>
          <AcademyTop a={a} end={<Chevron direction={rtl ? 'left' : 'right'} size={20} color="#FFFFFF" />} />
        </Pressable>
      ))}
      {shown.length || !data.academies.length ? null : (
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

/** «النشطون» waits: at the start the few in the app would stand beside hundreds (Mohamed, 27 Dec, before production). */
const SHOW_ACTIVE = false;

const facts = (a: Academy, f: ReturnType<typeof useUi>['f']): string[] => [
  ...(a.rating?.raters ? [A.manage.stars(tenths(a.rating.stars, f), f.num(a.rating.raters))] : []),
  ...(registeredOf(a) ? [`${A.gone.registered} ${f.num(registeredOf(a))}`] : []),
  ...(SHOW_ACTIVE && a.members ? [`${A.gone.active} ${f.num(a.members)}`] : []),
];

/** The five stars of an academy, its average and how many gave it; empty ones while nobody has (Mohamed, 27 Dec). */
function Stars({ id, stars, raters }: { id: string; stars: number; raters: number }) {
  const { f } = useUi();
  const full = Math.round(stars / 10);
  return (
    <View testID={`academy-stars-${id}`} style={l.fact}>
      {[1, 2, 3, 4, 5].map((n) => <Icon key={n} name="star" size={15} color={n <= full ? '#FFD479' : 'rgba(255,255,255,0.55)'} fill={n <= full ? '#FFD479' : 'none'} />)}
      <Text style={l.factText}>{whole(raters ? `${tenths(stars, f)} (${f.num(raters)})` : A.manage.panel.noRating)}</Text>
    </View>
  );
}

/** «الطلاب المسجّلون» as its manager wrote them, and beside them «النشطون», those in the app (Mohamed, 27 Dec). */
function Counts({ a }: { a: Academy }) {
  const { f } = useUi();
  const items = [{ id: 'registered', text: A.gone.registered, n: registeredOf(a) }, { id: 'active', text: A.gone.active, n: SHOW_ACTIVE ? a.members ?? 0 : 0 }].filter((x) => x.n > 0);
  if (!items.length) return null;
  return (
    <View testID={`academy-counts-${a.id}`} style={l.counts}>
      {items.map((x) => (
        <View key={x.id} style={l.count}>
          <Text style={l.factText}>{whole(x.text)}</Text>
          <Text testID={`academy-${x.id}-${a.id}`} style={l.countN}>{f.num(x.n)}</Text>
        </View>
      ))}
    </View>
  );
}

/** An academy's card. `all`: on its own page, with every one of its pages; on the list only the first two. */
export function AcademyTop({ a, end, all = false }: { a: Academy; end?: ReactNode; all?: boolean }) {
  const kind = A.manage.kinds[a.kind ?? 'academy'];
  const links = a.links ?? {};
  return (
    <AcademyCard look={a.look}>
      <View style={s.line}>
        <AcademyMark id={a.id} look={a.look} name={a.name} />
        <View style={k.words}>
          <Text style={k.onColor}>{whole(a.name)}</Text>
          <Text style={k.onColorSub}>{whole([kind, a.place].filter(Boolean).join(A.comma))}</Text>
        </View>
        {all ? null : <AcademyLinks id={a.id} name={a.name} links={links} max={2} />}
        {end}
      </View>
      {/* Under the name and its links, the whole width of the card: nothing of it breaks in two. */}
      <View style={l.facts}>
        <Stars id={a.id} stars={a.rating?.raters ? a.rating.stars : 0} raters={a.rating?.raters ?? 0} />
      </View>
      <Counts a={a} />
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
        <Button testID="find-reset" flex kind="soft" text={t.clear} onPress={() => onChange({ ...FIND_ALL, query: find.query })} />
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
  facts: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: 12 },
  fact: { flexShrink: 1, flexDirection: 'row', alignItems: 'center', gap: 4 },
  counts: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  count: { flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: 12, paddingHorizontal: 10, paddingVertical: 3, backgroundColor: 'rgba(255,255,255,0.16)' },
  countN: { fontFamily: FONTS.bold, fontSize: 15, lineHeight: 24, color: '#FFFFFF' },
  factText: { flexShrink: 1, fontFamily: FONTS.semibold, fontSize: 13, lineHeight: 21, color: '#FFFFFF' },
  code: { fontFamily: FONTS.bold, fontSize: 20, letterSpacing: 3, textAlign: 'center' },
});
