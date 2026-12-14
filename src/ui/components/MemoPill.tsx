/**
 * The memorisation mark of a hadith in «الأربعون النووية»: an empty ring (not
 * started), amber arrows (reviewing) or a green tick (memorised). Each press
 * moves it on one step; the spoken label says the state.
 */
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { MemoState } from '../../domain/nawawi';
import { FONTS, MIN_TOUCH, type Tokens } from '../theme';
import { Icon } from './Icon';

export function memoColors(state: MemoState | undefined, c: Tokens): { bg: string; ink: string; line: string } {
  const dark = c.mode === 'dark';
  if (state === 'done') return { bg: dark ? '#123F2F' : '#E3F5EC', ink: dark ? '#7FE0B4' : '#0B6B47', line: dark ? '#2E7D5B' : '#9AD8B9' };
  if (state === 'review') return { bg: dark ? '#43330E' : '#FCF1D9', ink: dark ? '#F2C76A' : '#8A5A00', line: dark ? '#8A6A1E' : '#EBC77A' };
  return { bg: c.card, ink: c.muted, line: c.line };
}

interface Props {
  state: MemoState | undefined;
  c: Tokens;
  a11y: string;
  onPress: () => void;
  testID?: string;
  /** With its word beside the mark (the reader), or the mark alone (lists). */
  label?: string;
}

export function MemoPill({ state, c, a11y, onPress, testID, label }: Props) {
  const k = memoColors(state, c);
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={a11y}
      onPress={onPress}
      hitSlop={6}
      style={[label ? styles.wide : styles.round, { backgroundColor: k.bg, borderColor: k.line }]}
    >
      <View style={styles.mark}>
        {state === 'done' ? (
          <Icon name="check" size={20} color={k.ink} strokeWidth={2.6} />
        ) : state === 'review' ? (
          <Icon name="restart" size={18} color={k.ink} strokeWidth={2.3} />
        ) : (
          <View style={[styles.ring, { borderColor: k.ink }]} />
        )}
      </View>
      {label ? <Text style={[styles.label, { color: k.ink }]}>{label}</Text> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  round: { width: MIN_TOUCH, height: MIN_TOUCH, borderRadius: MIN_TOUCH / 2, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  wide: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: MIN_TOUCH, paddingHorizontal: 14, borderRadius: 999, borderWidth: 1.5 },
  mark: { width: 22, height: 22, alignItems: 'center', justifyContent: 'center' },
  ring: { width: 16, height: 16, borderRadius: 8, borderWidth: 2 },
  label: { fontFamily: FONTS.bold, fontSize: 14, lineHeight: 22 },
});
