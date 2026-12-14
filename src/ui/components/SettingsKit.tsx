/**
 * Building blocks shared by every settings surface (the settings screen and
 * the azkar settings sheet): a card, a titled row, a switch row and a stepper.
 * They take the theme tokens, so they follow light/dark and the colour theme.
 */
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import { FONTS, MIN_TOUCH, RADIUS, softCard, type Tokens } from '../theme';
import { softLayout } from '../motion';

export function SectionTitle({ tokens: c, children }: { tokens: Tokens; children: string }) {
  return <Text style={[styles.h2, { color: c.muted }]}>{children}</Text>;
}

export function SettingsCard({ tokens: c, children, testID }: { tokens: Tokens; children: ReactNode; testID?: string }) {
  return (
    <View testID={testID} style={[softCard(c, 20), styles.card]}>
      {children}
    </View>
  );
}

type RowProps = { tokens: Tokens; title: string; hint?: string; last?: boolean; children?: ReactNode; testID?: string; hintTestID?: string };

export function SettingRow({ tokens: c, title, hint, last, children, testID, hintTestID }: RowProps) {
  return (
    <View testID={testID} style={[styles.row, !last && { borderBottomWidth: 1, borderBottomColor: c.line }]}>
      <View style={styles.grow}>
        <Text style={[styles.title, { color: c.ink }]}>{title}</Text>
        {hint ? (
          <Text testID={hintTestID} style={[styles.hint, { color: c.muted }]}>
            {hint}
          </Text>
        ) : null}
      </View>
      {children}
    </View>
  );
}

export function SwitchRow({ tokens: c, value, onChange, testID, ...row }: Omit<RowProps, 'children' | 'testID'> & { value: boolean; onChange: (v: boolean) => void; testID: string }) {
  return (
    <SettingRow tokens={c} {...row}>
      <Switch testID={testID} accessibilityLabel={row.title} value={value} onValueChange={(v) => { softLayout(); onChange(v); }} trackColor={{ true: c.accent, false: c.line }} />
    </SettingRow>
  );
}

type StepperProps = {
  tokens: Tokens;
  value: string;
  onDown: () => void;
  onUp: () => void;
  downLabel: string;
  upLabel: string;
  testID: string;
};

/** −/+ around a value; buttons are full touch targets. */
export function Stepper({ tokens: c, value, onDown, onUp, downLabel, upLabel, testID }: StepperProps) {
  return (
    <View style={styles.stepper}>
      <Pressable testID={`${testID}-down`} accessibilityRole="button" accessibilityLabel={downLabel} onPress={onDown} style={[styles.step, { backgroundColor: c.bg }]}>
        <Text style={[styles.stepText, { color: c.ink }]}>−</Text>
      </Pressable>
      <Text testID={testID} style={[styles.value, { color: c.accent }]}>
        {value}
      </Text>
      <Pressable testID={`${testID}-up`} accessibilityRole="button" accessibilityLabel={upLabel} onPress={onUp} style={[styles.step, { backgroundColor: c.bg }]}>
        <Text style={[styles.stepText, { color: c.ink }]}>+</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  h2: { fontFamily: FONTS.semibold, fontSize: 14, marginTop: 10 },
  card: { paddingHorizontal: 14, paddingVertical: 4 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 60, gap: 8, paddingVertical: 6 },
  grow: { flex: 1, gap: 2 },
  title: { fontFamily: FONTS.semibold, fontSize: 15 },
  hint: { fontFamily: FONTS.regular, fontSize: 12, lineHeight: 18 },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  step: { width: MIN_TOUCH, height: MIN_TOUCH, borderRadius: RADIUS.control, alignItems: 'center', justifyContent: 'center' },
  stepText: { fontFamily: FONTS.bold, fontSize: 20 },
  value: { fontFamily: FONTS.bold, fontSize: 15, minWidth: 34, textAlign: 'center' },
});
