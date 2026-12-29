/** The pieces the academies' pages are built of, as the board drew them, in the app's own colours. */
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { ActivityIndicator, Animated, Image, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';
import Svg, { Defs, Path, Pattern, Rect } from 'react-native-svg';
import { ayahCount, ayahsIn, initialOf, type Ayah } from '../../domain/academy';
import type { Amount } from '../../domain/bookPart';
import { academyLang, academyText as A } from '../../i18n/academy';
import { SURAS } from '../../data/quranMeta';
import type { Fmt } from '../../i18n/format';
import { star8 } from '../components/AppBackground';
import { tintOf } from '../components/ColorTile';
import { useLoop } from '../components/CardMotion';
import { Icon, type IconName } from '../components/Icon';
import { Loading } from '../components/Loading';
import { FONTS, MIN_TOUCH, softCard } from '../theme';
import { suraName } from '../quranUi';
import { useAppActive } from '../useAppActive';
import { useReducedMotion } from '../useBreath';
import { useUi } from '../useUi';
import { useAcademy } from './store';

export const GREEN = '#0E7A53';
export const NAVY = '#1E3A66';
export const BROWN = '#8A5A12';
export const RED = { light: '#B3261E', dark: '#F2B8B5' } as const;
/** Quiet colours for the small tiles, by meaning. */
export const HUES = { green: '#0E7A53', amber: '#B7791F', violet: '#6B4FA0', blue: '#1F6FB5', red: '#B3392E' } as const;

/**
 * A line of text as wide as its own words is measured a hair too narrow on some phones (Samsung), and its last
 * word drops to a line nobody sees: «جرّب رقمًا» for «جرّب رقمًا آخر» (Mohamed, 25 Dec). A space at the end is
 * measured with the words but never needs room of its own, so the words always fit.
 * In Arabic and Urdu what starts with Latin letters still reads from the right: «Test محفظ ١» stood as «محفظ ١ Test»
 * alone and the other way round in a list (Mohamed, 26 Dec).
 */
export const whole = (text: string) => `${/^[A-Za-z]/.test(text) && (academyLang === 'ar' || academyLang === 'ur') ? '\u200F' : /^[\u0600-\u06FF]/.test(text) && academyLang !== 'ar' && academyLang !== 'ur' && /[A-Za-z]/.test(text) ? '\u200E' : ''}${text} `;

export function useRed() {
  return RED[useUi().tokens.mode];
}

/** Told when the page's end comes near, so a long list adds its next rows only then (Mohamed, 27 Dec). */
const PageEnd = createContext<Set<() => void> | null>(null);
/** How many rows a long list draws at a time. */
export const ROWS = 40;
/** The first rows of a long list, and more each time the page's end comes near. All of them outside a page. */
export function useRows<T>(items: readonly T[]): readonly T[] {
  const ends = useContext(PageEnd);
  const [count, setCount] = useState(ROWS);
  const more = !!ends && count < items.length;
  useEffect(() => {
    if (!more || !ends) return undefined;
    const add = () => setCount((n) => n + ROWS);
    ends.add(add);
    return () => {
      ends.delete(add);
    };
  }, [more, ends]);
  return more ? items.slice(0, count) : items;
}

/** A page: what scrolls, and its buttons kept at the bottom above the keyboard. */
export function Page({ children, footer, testID }: { children: ReactNode; footer?: ReactNode; testID: string }) {
  const { tokens: c } = useUi();
  const { api } = useAcademy();
  const [ends] = useState(() => new Set<() => void>());
  return (
    <KeyboardAvoidingView style={styles.fill} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <ScrollView
        testID={testID}
        contentContainerStyle={styles.page}
        keyboardShouldPersistTaps="handled"
        scrollEventThrottle={64}
        onScroll={({ nativeEvent: e }) => {
          if (e.contentOffset.y + 2 * e.layoutMeasurement.height > e.contentSize.height) [...ends].forEach((add) => add());
        }}
      >
        {api.demo ? <Text testID="academy-demo" style={[styles.demo, { color: c.ink, backgroundColor: tintOf(HUES.amber, c.mode === 'dark') }]}>{A.demo}</Text> : null}
        <PageEnd.Provider value={ends}>{children}</PageEnd.Provider>
      </ScrollView>
      {footer ? <View style={styles.footer}>{footer}</View> : null}
    </KeyboardAvoidingView>
  );
}

/** What a sheet holds, above its buttons: it scrolls where a small phone or large text leaves no room. */
export function SheetBody({ children }: { children: ReactNode }) {
  return (
    <ScrollView style={styles.sheetBody} contentContainerStyle={styles.sheetInside} keyboardShouldPersistTaps="handled">
      {children}
    </ScrollView>
  );
}

export function Heading({ children }: { children: string }) {
  const { tokens: c } = useUi();
  return <Text accessibilityRole="header" style={[styles.heading, { color: c.muted }]}>{children}</Text>;
}
export function Hint({ children, center = false, testID }: { children: string; center?: boolean; testID?: string }) {
  const { tokens: c } = useUi();
  return <Text testID={testID} style={[styles.hint, { color: c.muted }, center && styles.center]}>{children}</Text>;
}
/** Something is wrong, said beside where it is put right. */
export function Wrong({ children, testID = 'academy-wrong' }: { children: string; testID?: string }) {
  const red = useRed();
  return (
    <Text testID={testID} accessibilityLiveRegion="polite" accessibilityRole="alert" style={[styles.wrong, { color: red }]}>
      {children}
    </Text>
  );
}

export function Card({ children, testID, pad = true }: { children: ReactNode; testID?: string; pad?: boolean }) {
  const { tokens: c } = useUi();
  return (
    <View testID={testID} style={[softCard(c, 20), pad && styles.card]}>
      {children}
    </View>
  );
}

const STARS = [star8(27, 27, 12)].join(' ');
/** A coloured card with faint stars: the academy, a wird, the contest. */
export function StarCard({ color, children, testID }: { color: string; children: ReactNode; testID?: string }) {
  return (
    <View testID={testID} style={[styles.starCard, { backgroundColor: color }]}>
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        <Svg width="100%" height="100%">
          <Defs>
            <Pattern id="acStars" width={54} height={54} patternUnits="userSpaceOnUse">
              <Path d={STARS} fill="none" stroke="#FFFFFF" strokeWidth={1.2} opacity={0.16} />
            </Pattern>
          </Defs>
          <Rect width="100%" height="100%" fill="url(#acStars)" />
        </Svg>
      </View>
      {children}
    </View>
  );
}

export function Tile({ icon, hue, size = 40 }: { icon: IconName; hue: string; size?: number }) {
  const { tokens: c } = useUi();
  const dark = c.mode === 'dark';
  return (
    <View style={[styles.tile, { width: size, height: size, backgroundColor: tintOf(hue, dark) }]}>
      <Icon name={icon} size={Math.round(size * 0.56)} color={dark ? '#E8EDF5' : hue} />
    </View>
  );
}
/** A step darker than the tiles, for a letter on its own tint. */
const AVATARS = ['#0A5F40', '#17568D', '#5B4190', '#7A4E0C'];
/** His picture where he put one, else the first letter of his name. */
export function Avatar({ name, id, photo, size = 40, onWhite = false }: { name: string; id?: string; photo?: string | null; size?: number; onWhite?: boolean }) {
  const { tokens: c } = useUi();
  const { api } = useAcademy();
  const [failed, setFailed] = useState('');
  const source = id && photo && failed !== photo ? api.photo(id, photo) : null;
  const dark = c.mode === 'dark' && !onWhite;
  const hue = AVATARS[[...name].reduce((n, x) => n + x.charCodeAt(0), 0) % AVATARS.length];
  return (
    <View style={[styles.tile, { width: size, height: size, borderRadius: size > 40 ? size / 2 : 12, backgroundColor: tintOf(hue, dark), overflow: 'hidden' }]} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
      {source ? (
        <Image testID={`photo-${id}`} source={source} onError={() => setFailed(photo!)} style={{ width: size, height: size }} resizeMode="cover" accessibilityIgnoresInvertColors />
      ) : (
        <Text maxFontSizeMultiplier={size > 40 ? 1 : 1.2} style={[styles.avatarText, { color: dark ? '#E8EDF5' : hue }, size > 40 && { fontSize: size * 0.42, lineHeight: size * 0.65 }]}>{initialOf(name)}</Text>
      )}
    </View>
  );
}

/** A line of a card: a tile, two lines of words, and what stands at its end. */
export function Row({ lead, title, sub, end, last = false, onPress, testID, label, checked }: { /** A box to tick, not a page to open. */ checked?: boolean; lead?: ReactNode; title: string; sub?: string; end?: ReactNode; last?: boolean; onPress?: () => void; testID?: string; label?: string }) {
  const { tokens: c } = useUi();
  const style = [styles.row, !last && { borderBottomWidth: 1, borderBottomColor: c.line }];
  const inside = (
    <>
      {lead}
      <View style={styles.words}>
        <Text style={[styles.rowTitle, { color: c.ink }]}>{whole(title)}</Text>
        {sub ? <Text style={[styles.rowSub, { color: c.muted }]}>{whole(sub)}</Text> : null}
      </View>
      {end}
    </>
  );
  return onPress ? (
    <Pressable testID={testID} accessibilityRole={checked === undefined ? 'button' : 'checkbox'} accessibilityState={checked === undefined ? undefined : { checked }} accessibilityLabel={label ?? (sub ? `${title}${A.comma}${sub}` : title)} onPress={onPress} style={({ pressed }) => [style, pressed && styles.pressed]}>
      {inside}
    </Pressable>
  ) : (
    <View testID={testID} style={style}>
      {inside}
    </View>
  );
}

export function Check({ on = true }: { on?: boolean }) {
  const { tokens: c } = useUi();
  return on ? (
    <View style={[styles.check, { backgroundColor: c.accent }]}>
      <Icon name="check" size={16} color={c.onAccent} strokeWidth={2.6} />
    </View>
  ) : (
    <View style={[styles.check, styles.checkOff, { borderColor: c.muted }]} />
  );
}

/** Waiting for something: the same circle, turning. */
export function Spin() {
  const { tokens: c } = useUi();
  const turn = useMemo(() => new Animated.Value(0), []);
  const still = useReducedMotion();
  useLoop(turn, 900, useAppActive() && !still);
  return <Animated.View testID="academy-spin" style={[styles.check, styles.spin, { borderColor: c.line, borderTopColor: c.accent, transform: [{ rotate: turn.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] }) }] }]} />;
}

export function Pill({ text, hue = HUES.green, testID }: { text: string; hue?: string; testID?: string }) {
  const { tokens: c } = useUi();
  const dark = c.mode === 'dark';
  return (
    <View testID={testID} style={[styles.pill, { backgroundColor: tintOf(hue, dark) }]}>
      <Text style={[styles.pillText, { color: c.ink }]}>{whole(text)}</Text>
    </View>
  );
}

export function Button({ text, onPress, testID, kind = 'main', icon, busy = false, disabled = false, flex = false }: { text: string; onPress: () => void; testID: string; kind?: 'main' | 'soft' | 'danger'; icon?: IconName; busy?: boolean; disabled?: boolean; flex?: boolean }) {
  const { tokens: c } = useUi();
  const red = useRed();
  const main = kind === 'main';
  const ink = main ? c.onAccent : kind === 'danger' ? red : c.mode === 'dark' ? c.ink : c.accent;
  const off = busy || disabled;
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={text}
      accessibilityState={{ disabled: off, busy }}
      disabled={off}
      onPress={onPress}
      style={({ pressed }) => [styles.button, flex && styles.flex, main ? { backgroundColor: c.accent } : { backgroundColor: c.card, borderWidth: 1, borderColor: c.line }, (pressed || off) && styles.pressed]}
    >
      {busy ? <ActivityIndicator color={ink} /> : icon ? <Icon name={icon} size={20} color={ink} /> : null}
      <Text style={[styles.buttonText, !icon && !busy && styles.grow, { color: ink }]}>{whole(text)}</Text>
    </Pressable>
  );
}

export function Chips<T extends string>({ options, value, onPick, testID, label }: { options: readonly { value: T; label: string }[]; value: T | readonly T[] | null; onPick: (v: T) => void; testID: string; label: string }) {
  const { tokens: c } = useUi();
  const many = Array.isArray(value);
  return (
    <View testID={testID} accessibilityRole={many ? undefined : 'radiogroup'} accessibilityLabel={label} style={styles.chips}>
      {options.map((o) => {
        const on = many ? value.includes(o.value) : value === o.value;
        return (
          <Pressable
            key={o.value}
            testID={`${testID}-${o.value}`}
            accessibilityRole={many ? 'checkbox' : 'radio'}
            accessibilityState={many ? { checked: on } : { selected: on }}
            accessibilityLabel={o.label}
            onPress={() => onPick(o.value)}
            style={[styles.chip, on ? { backgroundColor: c.accent, borderColor: c.accent } : { backgroundColor: c.card, borderColor: c.line }]}
          >
            <Text style={[styles.chipText, { color: on ? c.onAccent : c.ink }]}>{whole(o.label)}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Field({ label, wrong, children }: { label?: string; wrong?: string | false | null; children: ReactNode }) {
  const { tokens: c } = useUi();
  return (
    <View style={styles.field}>
      {label ? <Text style={[styles.label, { color: c.ink }]}>{whole(label)}</Text> : null}
      {children}
      {wrong ? <Wrong>{wrong}</Wrong> : null}
    </View>
  );
}

export function Input({ bad = false, style, ...p }: TextInputProps & { bad?: boolean; testID: string }) {
  const { tokens: c } = useUi();
  const red = useRed();
  return <TextInput placeholderTextColor={c.muted} {...p} style={[styles.input, { color: c.ink, backgroundColor: c.card, borderColor: bad ? red : c.line }, p.multiline && styles.area, style]} />;
}

/** A field that opens a list. */
export function Opener({ text, hint, onPress, testID, bad = false, label }: { text: string | null; hint: string; onPress: () => void; testID: string; bad?: boolean; label: string }) {
  const { tokens: c } = useUi();
  const red = useRed();
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={`${label}${A.comma}${text ?? hint}`} onPress={onPress} style={({ pressed }) => [styles.input, styles.opener, { backgroundColor: c.card, borderColor: bad ? red : c.line }, pressed && styles.pressed]}>
      <Text style={[styles.openerText, { color: text ? c.ink : c.muted }]}>{text ?? hint}</Text>
      <Icon name="down" size={18} color={c.muted} />
    </Pressable>
  );
}

export function Numbers({ items }: { items: readonly { n: string; text: string }[] }) {
  const { tokens: c } = useUi();
  return (
    <View style={styles.numbers}>
      {items.map((x) => (
        <View key={x.text} style={[softCard(c, 16), styles.number]}>
          <Text style={[styles.numberN, { color: c.ink }]}>{x.n}</Text>
          <Text style={[styles.numberText, { color: c.muted }]}>{x.text}</Text>
        </View>
      ))}
    </View>
  );
}

/** Waiting for the first answer, or the reason there is none and a way to try again. */
export function Asking({ error, onRetry }: { error: string | null; onRetry: () => void }) {
  if (!error)
    return (
      <View style={styles.gap}>
        <Loading height={92} />
        <Loading height={180} />
      </View>
    );
  return (
    <Card testID="academy-error">
      <View style={styles.gap}>
        <Wrong>{A.error(error)}</Wrong>
        <Button testID="academy-retry" kind="soft" text={A.retry} onPress={onRetry} />
      </View>
    </Card>
  );
}

/** Tenths of a mark as the language writes them: «٨٥٫٨», "85.8", «85,8»; a whole mark has no point. */
export function tenths(n: number, f: Fmt): string {
  const point = academyLang === 'ar' ? '٫' : academyLang === 'en' || academyLang === 'ur' ? '.' : ',';
  return `${f.num(Math.trunc(n / 10))}${n % 10 ? `${point}${f.num(n % 10)}` : ''}`;
}

/** One part of a mark: what it is, how much of it he has, and the bar of it. Tenths. */
export function Bar({ title, sub, n, max, color, last = false, testID, children }: { title: string; sub: string; n: number | null; max: number; color: string; last?: boolean; testID?: string; children?: ReactNode }) {
  const { tokens: c, f } = useUi();
  if (!max) return null;
  return (
    <View testID={testID} style={[styles.barRow, !last && { borderBottomWidth: 1, borderBottomColor: c.line }]}>
      <View style={styles.barHead}>
        <Text style={[styles.rowTitle, { color: c.ink, flexShrink: 1 }]}>{whole(title)}</Text>
        <Text style={[styles.barN, { color: c.ink }]}>{n === null ? A.contest.noMark : academyLang === 'ur' ? `${A.contest.of(tenths(max, f))} ${tenths(n, f)}` : `${tenths(n, f)} ${A.contest.of(tenths(max, f))}`}</Text>
      </View>
      <View style={[styles.bar, { backgroundColor: c.track }]}><View style={{ width: `${Math.round((100 * (n ?? 0)) / max)}%`, backgroundColor: color }} /></View>
      <Text style={[styles.rowSub, { color: c.muted }]}>{whole(sub)}</Text>
      {children}
    </View>
  );
}

/** Less and more, a step at a time. */
export function Stepper({ label, value, min = 0, max, step, show, onChange, testID }: { label: string; value: number; min?: number; max: number; step: number; show: string; onChange: (n: number) => void; testID: string }) {
  const { tokens: c } = useUi();
  const button = (sign: '−' | '+', to: number, off: boolean, word: string) => (
    <Pressable testID={`${testID}-${sign === '+' ? 'up' : 'down'}`} accessibilityRole="button" accessibilityLabel={`${label}${A.comma}${word}`} accessibilityState={{ disabled: off }} disabled={off} onPress={() => onChange(to)} style={({ pressed }) => [styles.step, { backgroundColor: c.cardAlt }, (pressed || off) && styles.pressed]}>
      <Text maxFontSizeMultiplier={1.2} style={[styles.stepSign, { color: c.ink }]}>{sign}</Text>
    </Pressable>
  );
  return (
    <View style={styles.stepper}>
      {button('−', Math.max(min, value - step), value <= min, A.committee.less)}
      <Text testID={`${testID}-value`} maxFontSizeMultiplier={1.2} accessibilityLiveRegion="polite" style={[styles.stepValue, { color: c.ink }]}>{show}</Text>
      {button('+', Math.min(max, value + step), value >= max, A.committee.more)}
    </View>
  );
}

// ---- the words of an ayah range and a day --------------------------------------------------------

export const suraOf = (n: number) => (SURAS[n - 1] ? suraName(n, academyLang) : '');
export function rangeText(from: Ayah, to: Ayah, f: Fmt): string {
  const [a, b] = [suraOf(from[0]), suraOf(to[0])];
  if (from[0] === to[0] && from[1] === 1 && to[1] === ayahsIn(to[0])) return A.whole(a);
  if (ayahCount(from, to) === 1) return A.one(a, f.num(from[1]));
  return A.range(a, f.num(from[1]), b, f.num(to[1]));
}
/** Of the Quran, or of a book of the library: «تحفة الأطفال، من البيت ١ إلى البيت ١٠». */
export function amountText(x: Amount, f: Fmt): string {
  const b = x.book;
  if (!b) return rangeText(x.from, x.to, f);
  const where = b.from === b.to ? [`${A.parts.one[b.unit]} ${f.num(b.from)}`, ''] : [`${A.parts.from[b.unit]} ${f.num(b.from)}`, `${A.parts.to[b.unit]} ${f.num(b.to)}`];
  return b.name ? A.parts.text(b.name, where[0], where[1]).trim() : where.join(' ').trim();
}
export const dayOf = (key: string) => new Date(Number(key.slice(0, 4)), Number(key.slice(5, 7)) - 1, Number(key.slice(8, 10)));
const DAY_MS = 86_400_000;
/** «اليوم», «غدًا», «الخميس» within the week, then the date. */
export function dayText(key: string, today: string, f: Fmt): string {
  const n = Math.round((dayOf(key).getTime() - dayOf(today).getTime()) / DAY_MS);
  if (n === 0) return A.days.today;
  if (n === 1) return A.days.tomorrow;
  return n > 1 && n < 7 ? f.weekday(dayOf(key)) : f.dayMonth(dayOf(key));
}

export const styles = StyleSheet.create({
  fill: { flex: 1 },
  flex: { flex: 1 },
  page: { paddingHorizontal: 16, paddingTop: 4, paddingBottom: 24, gap: 10 },
  footer: { paddingHorizontal: 16, paddingTop: 8, paddingBottom: 12, gap: 8 },
  demo: { fontFamily: FONTS.medium, fontSize: 12.5, lineHeight: 20, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 6, overflow: 'hidden' },
  heading: { fontFamily: FONTS.semibold, fontSize: 14, lineHeight: 22, paddingHorizontal: 4, marginTop: 6 },
  hint: { fontFamily: FONTS.regular, fontSize: 13, lineHeight: 21, paddingHorizontal: 4 },
  center: { textAlign: 'center' },
  wrong: { fontFamily: FONTS.medium, fontSize: 13, lineHeight: 21, paddingHorizontal: 4 },
  card: { paddingHorizontal: 14, paddingVertical: 12 },
  starCard: { borderRadius: 22, padding: 14, overflow: 'hidden', gap: 10 },
  tile: { borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  avatarText: { fontFamily: FONTS.bold, fontSize: 17, lineHeight: 26 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 11, minHeight: 56, paddingVertical: 9 },
  words: { flex: 1, minWidth: 0 },
  // As wide as the button where the button has a width, and its own words where it has none: with no basis of its own
  // the words of a button in a row counted as nothing, and «إلغاء» was a strip (Mohamed, 26 Dec).
  grow: { flexGrow: 1, flexShrink: 1, flexBasis: 'auto', minWidth: 0 },
  rowTitle: { alignSelf: 'flex-start', fontFamily: FONTS.semibold, fontSize: 15, lineHeight: 23 },
  rowSub: { alignSelf: 'flex-start', fontFamily: FONTS.regular, fontSize: 12.5, lineHeight: 20 },
  check: { width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  spin: { borderWidth: 3 },
  checkOff: { borderWidth: 1.5, opacity: 0.6 },
  pill: { borderRadius: 99, paddingHorizontal: 12, paddingVertical: 4, flexShrink: 0 },
  pillText: { fontFamily: FONTS.bold, fontSize: 12.5, lineHeight: 20 },
  button: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 9, minHeight: 50, borderRadius: 16, paddingHorizontal: 14, paddingVertical: 8 },
  buttonText: { flexShrink: 1, fontFamily: FONTS.bold, fontSize: 15.5, lineHeight: 24, textAlign: 'center' },
  buttons: { flexDirection: 'row', gap: 8 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  chip: { minHeight: MIN_TOUCH, minWidth: MIN_TOUCH, borderRadius: 22, borderWidth: 1, paddingHorizontal: 14, justifyContent: 'center', alignItems: 'center' },
  chipText: { fontFamily: FONTS.semibold, fontSize: 13.5, lineHeight: 21 },
  field: { gap: 6 },
  label: { alignSelf: 'flex-start', fontFamily: FONTS.semibold, fontSize: 14, lineHeight: 22, paddingHorizontal: 4 },
  input: { minHeight: 48, borderRadius: 14, borderWidth: 1, paddingHorizontal: 14, paddingVertical: 8, fontFamily: FONTS.medium, fontSize: 15 },
  area: { minHeight: 96, textAlignVertical: 'top', paddingTop: 12 },
  opener: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  openerText: { flex: 1, minWidth: 0, fontFamily: FONTS.medium, fontSize: 15, lineHeight: 23 },
  numbers: { flexDirection: 'row', gap: 8 },
  number: { flex: 1, minWidth: 0, alignItems: 'center', paddingVertical: 10, paddingHorizontal: 4 },
  numberN: { fontFamily: FONTS.bold, fontSize: 20, lineHeight: 30 },
  numberText: { fontFamily: FONTS.regular, fontSize: 12.5, lineHeight: 20, textAlign: 'center' },
  gap: { gap: 10 },
  barRow: { gap: 6, paddingVertical: 11 },
  barHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  barN: { fontFamily: FONTS.bold, fontSize: 15, lineHeight: 24 },
  bar: { height: 7, borderRadius: 4, overflow: 'hidden', flexDirection: 'row' },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  step: { width: MIN_TOUCH, height: MIN_TOUCH, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  stepSign: { fontFamily: FONTS.bold, fontSize: 20, lineHeight: 28 },
  stepValue: { minWidth: 46, fontFamily: FONTS.bold, fontSize: 17, lineHeight: 26, textAlign: 'center' },
  pressed: { opacity: 0.65 },
  sheetBody: { flexGrow: 0, flexShrink: 1 },
  sheetInside: { gap: 10, padding: 2 },
  sheetTitle: { fontFamily: FONTS.bold, fontSize: 18, lineHeight: 28, textAlign: 'center' },
  big: { fontFamily: FONTS.bold, fontSize: 19, lineHeight: 30, textAlign: 'center' },
  onColor: { alignSelf: 'flex-start', fontFamily: FONTS.bold, fontSize: 17, lineHeight: 27, color: '#FFFFFF' },
  onColorSub: { alignSelf: 'flex-start', fontFamily: FONTS.regular, fontSize: 13, lineHeight: 21, color: '#E9EFEA' },
});
