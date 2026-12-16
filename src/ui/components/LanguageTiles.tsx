/**
 * The app's languages as tiles in settings: the country flag above, the
 * language's own name below; the chosen one is outlined. Five fit in a row on
 * most phones and wrap on narrow ones.
 */
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { Lang } from '../../domain/types';
import { LANGUAGES } from '../../i18n/languages';
import { FONTS, MIN_TOUCH, type Tokens } from '../theme';

interface Props {
  value: Lang;
  onPick: (lang: Lang) => void;
  tokens: Tokens;
  label: string;
}

export function LanguageTiles({ value, onPick, tokens: c, label }: Props) {
  return (
    <View testID="language-tiles" accessibilityRole="radiogroup" accessibilityLabel={label} style={styles.row}>
      {LANGUAGES.map((l) => {
        const on = l.id === value;
        return (
          <Pressable
            key={l.id}
            testID={`language-${l.id}`}
            accessibilityRole="radio"
            accessibilityLabel={l.name}
            accessibilityState={{ selected: on, checked: on }}
            onPress={() => onPick(l.id)}
            style={[styles.tile, { backgroundColor: on ? c.chip : c.bg, borderColor: on ? c.accent : c.track }]}
          >
            <Text style={styles.flag} accessible={false}>{l.flag}</Text>
            <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} maxFontSizeMultiplier={1.15} style={[styles.name, { color: on ? c.chipInk : c.ink }]}>
              {l.name}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tile: { flexGrow: 1, flexBasis: 56, minWidth: 56, minHeight: MIN_TOUCH + 12, borderRadius: 14, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4, paddingVertical: 8, gap: 4 },
  flag: { fontSize: 20, lineHeight: 26 },
  name: { fontFamily: FONTS.semibold, fontSize: 12, alignSelf: 'stretch', textAlign: 'center' },
});
