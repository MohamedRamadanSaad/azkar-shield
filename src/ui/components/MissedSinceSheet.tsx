/**
 * Choosing where counting the missed azkar starts: a day (stepped one at a
 * time or picked from quick choices) and whether that day starts with the
 * morning or the evening, since people begin at different times.
 */
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { MissedSince } from '../../domain/stats';
import type { SessionKind } from '../../domain/types';
import type { Fmt } from '../../i18n/format';
import type { Strings } from '../../i18n/strings';
import { FONTS, MIN_TOUCH, RADIUS, type Tokens } from '../theme';
import { BottomSheet } from './BottomSheet';
import { Chevron } from './Chevron';
import { Segmented } from './Segmented';

interface Props {
  visible: boolean;
  value: MissedSince | null;
  today: Date;
  onSave: (since: MissedSince | null) => void;
  onClose: () => void;
  tokens: Tokens;
  t: Strings;
  f: Fmt;
  rtl: boolean;
}

/** How far back the start may go (the stats screen loads about a year). */
export const SINCE_MAX_DAYS = 365;

const key = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const fromKey = (k: string) => {
  const [y, m, d] = k.split('-').map(Number);
  return new Date(y, m - 1, d);
};
const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);

export function MissedSinceSheet({ visible, value, today, onSave, onClose, tokens: c, t, f, rtl }: Props) {
  const startOfToday = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const minDay = addDays(startOfToday, -SINCE_MAX_DAYS);
  const [day, setDay] = useState<Date>(() => (value ? fromKey(value.day) : new Date(today.getFullYear(), today.getMonth(), 1)));
  const [kind, setKind] = useState<SessionKind>(value?.kind ?? 'm');
  useEffect(() => {
    if (!visible) return;
    setDay(value ? fromKey(value.day) : new Date(today.getFullYear(), today.getMonth(), 1));
    setKind(value?.kind ?? 'm');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);
  const clamp = (d: Date) => (d < minDay ? minDay : d > startOfToday ? startOfToday : d);
  const quick: { id: string; label: string; day: Date }[] = [
    { id: 'month', label: t.stats.sinceStartMonth, day: new Date(today.getFullYear(), today.getMonth(), 1) },
    { id: 'week', label: t.stats.sinceWeek, day: addDays(startOfToday, -7) },
    { id: 'thirty', label: t.stats.sinceMonth, day: addDays(startOfToday, -30) },
  ];
  const canBack = day > minDay;
  const canForward = day < startOfToday;

  return (
    <BottomSheet visible={visible} onClose={onClose} background={c.card} rtl={rtl} testID="since-sheet">
      <Text accessibilityRole="header" style={[styles.title, { color: c.ink }]}>{t.stats.sinceTitle}</Text>
      <Text style={[styles.hint, { color: c.muted }]}>{t.stats.sinceHint}</Text>
      <View style={styles.quick}>
        {quick.map((q) => {
          const on = key(q.day) === key(day);
          return (
            <Pressable
              key={q.id}
              testID={`since-${q.id}`}
              accessibilityRole="button"
              accessibilityState={{ selected: on }}
              onPress={() => setDay(clamp(q.day))}
              style={[styles.chip, { backgroundColor: on ? c.chip : c.bg, borderColor: on ? c.accent : c.track }]}
            >
              <Text numberOfLines={1} style={[styles.chipText, { color: on ? c.chipInk : c.ink }]}>{q.label}</Text>
            </Pressable>
          );
        })}
      </View>
      {/* The day itself, a day at a time: "previous" on the start side, "next" on the end side. */}
      <View style={[styles.stepper, { backgroundColor: c.bg }]}>
        <Pressable testID="since-prev" accessibilityRole="button" accessibilityLabel={t.stats.prevDay} disabled={!canBack} onPress={() => setDay(clamp(addDays(day, -1)))} style={[styles.step, !canBack && styles.dim]}>
          <Chevron direction={rtl ? 'right' : 'left'} color={c.ink} />
        </Pressable>
        <Text testID="since-day" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={[styles.day, { color: c.ink }]}>{f.gregorian(day)}</Text>
        <Pressable testID="since-next" accessibilityRole="button" accessibilityLabel={t.stats.nextDay} disabled={!canForward} onPress={() => setDay(clamp(addDays(day, 1)))} style={[styles.step, !canForward && styles.dim]}>
          <Chevron direction={rtl ? 'left' : 'right'} color={c.ink} />
        </Pressable>
      </View>
      <Segmented
        testID="since-kind"
        label={t.azkar.chooser}
        value={kind}
        onChange={setKind}
        options={[{ value: 'm', label: t.sessions.m }, { value: 'e', label: t.sessions.e }]}
        colors={{ track: c.bg, active: c.accent, activeInk: c.onAccent, ink: c.muted }}
        fill
      />
      <Pressable testID="since-save" accessibilityRole="button" onPress={() => onSave({ day: key(day), kind })} style={[styles.save, { backgroundColor: c.accent }]}>
        <Text style={[styles.saveText, { color: c.onAccent }]}>{t.stats.sinceSave}</Text>
      </Pressable>
      {value ? (
        <Pressable testID="since-clear" accessibilityRole="button" onPress={() => onSave(null)} style={styles.clear}>
          <Text style={[styles.clearText, { color: c.accent }]}>{t.stats.sinceClear}</Text>
        </Pressable>
      ) : null}
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  title: { fontFamily: FONTS.bold, fontSize: 18 },
  hint: { fontFamily: FONTS.regular, fontSize: 13, lineHeight: 20 },
  quick: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { minHeight: MIN_TOUCH - 4, paddingHorizontal: 12, borderRadius: RADIUS.pill, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  chipText: { fontFamily: FONTS.semibold, fontSize: 13 },
  stepper: { flexDirection: 'row', alignItems: 'center', borderRadius: 14, paddingHorizontal: 4, minHeight: MIN_TOUCH + 8 },
  step: { width: MIN_TOUCH, height: MIN_TOUCH, alignItems: 'center', justifyContent: 'center' },
  dim: { opacity: 0.3 },
  day: { flex: 1, fontFamily: FONTS.bold, fontSize: 16, textAlign: 'center' },
  save: { minHeight: MIN_TOUCH + 4, borderRadius: 14, alignItems: 'center', justifyContent: 'center', marginTop: 4 },
  saveText: { fontFamily: FONTS.bold, fontSize: 15 },
  clear: { minHeight: MIN_TOUCH, alignItems: 'center', justifyContent: 'center' },
  clearText: { fontFamily: FONTS.semibold, fontSize: 14 },
});
