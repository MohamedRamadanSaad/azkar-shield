/** One filter for every list of the academies (Mohamed, 26 Dec: «الفلترز لازم تكون موجودة في كل مكان»). */
import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { fold } from '../../domain/academy';
import { academyText as A } from '../../i18n/academy';
import type { AcademyApi } from '../../services/academyApi';
import { BottomSheet } from '../components/BottomSheet';
import { Icon } from '../components/Icon';
import { useUi } from '../useUi';
import { Button, Chips, Field, Hint, Input, SheetBody, styles as k, useRows } from './kit';
import { useAcademy } from './store';

export interface FilterGroup<T> {
  readonly id: string;
  readonly label: string;
  readonly options: readonly { readonly value: string; readonly label: string }[];
  readonly has: (x: T, value: string) => boolean;
  /** Its choices also stand under the search, a press each. */
  readonly quick?: boolean;
}
type Picks = Readonly<Record<string, string>>;

/** The search, and the button that opens every filter with how many are on. */
export function SearchRow({ testID, query, onQuery, hint, on, onOpen }: { testID: string; query?: string; onQuery?: (v: string) => void; hint: string; on: number; onOpen?: () => void }) {
  const { tokens: c, f } = useUi();
  const t = A.manage.find;
  return (
    <View style={l.search}>
      {onQuery ? <Input testID={`${testID}-query`} value={query} onChangeText={onQuery} placeholder={hint} accessibilityLabel={hint} style={l.query} /> : <View style={l.query} />}
      {onOpen ? (
        <Pressable testID={`${testID}-filter`} accessibilityRole="button" accessibilityLabel={on ? `${t.filter}${A.comma}${f.num(on)}` : t.filter} onPress={onOpen} style={({ pressed }) => [l.filter, { backgroundColor: on ? c.accent : c.card, borderColor: on ? c.accent : c.line }, pressed && k.pressed]}>
          <Icon name="filter" size={22} color={on ? c.onAccent : c.ink} />
          {on ? <Text maxFontSizeMultiplier={1.2} style={[k.pillText, { color: c.onAccent }]}>{f.num(on)}</Text> : null}
        </Pressable>
      ) : null}
    </View>
  );
}

/** What was picked on each list stays while the app is open. */
const kept = new WeakMap<AcademyApi, Map<string, Picks>>();
const shelf = (api: AcademyApi) => {
  if (!kept.has(api)) kept.set(api, new Map());
  return kept.get(api)!;
};
const QUICK = 4;

/** Only what is in the list can be picked, and a list of one is not filtered. */
export function Filtered<T>({ id, items, groups = [], nameOf, children }: { id: string; items: readonly T[]; groups?: readonly FilterGroup<T>[]; nameOf?: (x: T) => string; children: (shown: readonly T[]) => ReactNode }) {
  const { tokens: c, rtl, f } = useUi();
  const { api, session } = useAcademy();
  const key = [session?.token, session?.role, session?.academyId, session?.student, id].join(' ');
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [, tick] = useState(0);
  const picks = shelf(api).get(key) ?? {};
  const pick = (next: Picks) => {
    shelf(api).set(key, next);
    tick((n) => n + 1);
  };
  const toggle = (group: string, value: string) => {
    const { [group]: old, ...rest } = picks;
    pick(old === value ? rest : { ...rest, [group]: value });
  };
  const live = groups.map((g) => ({ ...g, options: g.options.filter((o) => items.some((x) => g.has(x, o.value))) })).filter((g) => g.options.length > 1);
  const on = live.filter((g) => g.options.some((o) => o.value === picks[g.id]));
  const word = fold(query);
  const shown = items.filter((x) => (!word || !nameOf || fold(nameOf(x)).includes(word)) && on.every((g) => g.has(x, picks[g.id])));
  const rows = useRows(shown);
  if (items.length < 2) return <>{children(items)}</>;
  const quick = live.filter((g) => g.quick).flatMap((g) => g.options.map((o) => ({ value: `${g.id}:${o.value}`, label: o.label }))).slice(0, QUICK);
  // The button opens what the quick ones do not already show.
  const more = live.reduce((n, g) => n + g.options.length, 0) > quick.length;
  const clear = () => {
    setQuery('');
    pick({});
  };
  return (
    <>
      {nameOf || more ? <SearchRow testID="list" query={query} onQuery={nameOf && setQuery} hint={A.more.filter.search} on={on.length} onOpen={more ? () => setOpen(true) : undefined} /> : null}
      {quick.length ? <Chips testID="quick" label={A.manage.find.filter} options={quick} value={on.map((g) => `${g.id}:${picks[g.id]}`)} onPick={(v) => toggle(v.slice(0, v.indexOf(':')), v.slice(v.indexOf(':') + 1))} /> : null}
      {on.length || word ? <Hint testID="list-count">{A.contest.count(f.num(shown.length), f.num(items.length))}</Hint> : null}
      {shown.length ? children(rows) : (
        <>
          <Hint center testID="list-none">{A.more.filter.none}</Hint>
          <Button testID="list-clear" kind="soft" text={A.manage.find.clear} onPress={clear} />
        </>
      )}
      <BottomSheet visible={open} onClose={() => setOpen(false)} background={c.bg} rtl={rtl} maxHeight="88%" testID="list-sheet">
        <Text accessibilityRole="header" style={[k.sheetTitle, { color: c.ink }]}>{A.manage.find.filter}</Text>
        <SheetBody>
          {live.map((g) => (
            <Field key={g.id} label={g.label}>
              <Chips testID={`by-${g.id}`} label={g.label} options={[{ value: '', label: A.manage.find.all }, ...g.options]} value={picks[g.id] ?? ''} onPick={(v) => pick({ ...picks, [g.id]: v })} />
            </Field>
          ))}
        </SheetBody>
        <Button testID="list-show" text={A.manage.find.show(f.num(shown.length))} onPress={() => setOpen(false)} />
        {on.length ? <Button testID="list-reset" kind="soft" text={A.manage.find.clear} onPress={clear} /> : null}
      </BottomSheet>
    </>
  );
}

// ---- the filters many lists share ------------------------------------------------------------------

export const AGES: readonly (readonly [number, number])[] = [[0, 9], [10, 12], [13, 15], [16, 200]];
const JUZ: readonly (readonly [number, number])[] = [[0, 0], [1, 5], [6, 15], [16, 30]];
const within = (steps: readonly (readonly [number, number])[], v: string, n: number) => n >= steps[Number(v)][0] && n <= steps[Number(v)][1];

export const byAge = <T,>(ageOf: (x: T) => number): FilterGroup<T> => ({ id: 'age', label: A.request.age, options: A.committee.ages.map((label, i) => ({ value: String(i), label })), has: (x, v) => within(AGES, v, ageOf(x)) });
export const byJuz = <T,>(juzOf: (x: T) => number): FilterGroup<T> => ({ id: 'juz', label: A.more.filter.juz, options: A.more.juz.map((label, i) => ({ value: String(i), label })), has: (x, v) => within(JUZ, v, juzOf(x)) });
export const byGender = <T extends { readonly gender: string }>(quick = false): FilterGroup<T> => ({ id: 'gender', label: A.more.filter.gender, quick, options: (['m', 'f'] as const).map((v) => ({ value: v, label: A.manage.staff.whoAll[v] })), has: (x, v) => x.gender === v });
/** Those with their teacher and in no circle have a choice of their own, where there are circles at all. */
export const byCircle = <T,>(circles: readonly { readonly id: string; readonly name: string }[], circleOf: (x: T) => string, quick = false): FilterGroup<T> => ({ id: 'circle', label: A.more.filter.circle, quick, options: circles.length ? [...circles.map((x) => ({ value: x.id, label: x.name })), { value: '-', label: A.manage.students.direct }] : [], has: (x, v) => (circleOf(x) || '-') === v });
export const byTeacher = <T,>(teachers: readonly { readonly id: string; readonly name: string }[], teacherOf: (x: T) => string): FilterGroup<T> => ({ id: 'teacher', label: A.more.filter.teacher, options: teachers.map((x) => ({ value: x.id, label: x.name })), has: (x, v) => teacherOf(x) === v });

const l = StyleSheet.create({
  search: { flexDirection: 'row', gap: 8 },
  query: { flex: 1, minWidth: 0 },
  filter: { minWidth: 48, minHeight: 48, flexDirection: 'row', gap: 5, paddingHorizontal: 10, borderRadius: 14, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
});
