/**
 * Where the Quran search looks (Mohamed, 15 Dec): «سور» by name or number, «آيات» by a word,
 * or «صفحة» by its number. Three small chips beside the search box, in the index and in the
 * mushaf's search sheet.
 */
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { FONTS, MIN_TOUCH } from '../theme';
import { useUi } from '../useUi';

export type FindKind = 'suras' | 'ayat' | 'page';
export const FIND_KINDS: readonly FindKind[] = ['suras', 'ayat', 'page'];

interface Props {
  readonly value: FindKind;
  readonly onChange: (k: FindKind) => void;
  readonly testID: string;
  /** Colours for the mushaf's own palette; the app's tokens otherwise. */
  readonly colors?: { readonly on: string; readonly onInk: string; readonly off: string; readonly offInk: string };
}

export function FindKinds({ value, onChange, testID, colors }: Props) {
  const { t, tokens: c } = useUi();
  const k = colors ?? { on: c.accent, onInk: c.onAccent, off: c.card, offInk: c.ink };
  return (
    <View testID={testID} accessibilityRole="radiogroup" accessibilityLabel={t.quran.find.label} style={styles.row}>
      <Text maxFontSizeMultiplier={1.3} style={[styles.label, { color: c.muted }]}>{t.quran.find.label}</Text>
      {FIND_KINDS.map((x) => {
        const on = x === value;
        return (
          <Pressable
            key={x}
            testID={`${testID}-${x}`}
            accessibilityRole="radio"
            accessibilityState={{ checked: on }}
            onPress={() => onChange(x)}
            hitSlop={{ top: 6, bottom: 6 }}
            style={[styles.chip, { backgroundColor: on ? k.on : k.off }]}
          >
            <Text numberOfLines={1} maxFontSizeMultiplier={1.3} style={[styles.text, { color: on ? k.onInk : k.offInk }]}>
              {t.quran.find[x]}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6 },
  label: { fontFamily: FONTS.semibold, fontSize: 12.5 },
  chip: { minHeight: MIN_TOUCH - 8, paddingHorizontal: 14, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  text: { fontFamily: FONTS.bold, fontSize: 13.5 },
});
