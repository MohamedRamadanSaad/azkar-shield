/** Picks the app language from the four, each written in its own language. */
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { Lang } from '../../domain/types';
import { LANGUAGES } from '../../i18n/languages';
import { FONTS, MIN_TOUCH, RADIUS, type Tokens } from '../theme';
import { BottomSheet } from './BottomSheet';
import { Icon } from './Icon';

interface Props {
  visible: boolean;
  value: Lang;
  title: string;
  onPick: (lang: Lang) => void;
  onClose: () => void;
  tokens: Tokens;
  rtl: boolean;
}

export function LanguageSheet({ visible, value, title, onPick, onClose, tokens: c, rtl }: Props) {
  return (
    <BottomSheet visible={visible} onClose={onClose} background={c.card} rtl={rtl} testID="language-sheet">
      <Text accessibilityRole="header" style={[styles.title, { color: c.ink }]}>{title}</Text>
      <View accessibilityRole="radiogroup">
        {LANGUAGES.map((l) => {
          const selected = l.id === value;
          return (
            <Pressable
              key={l.id}
              testID={`language-${l.id}`}
              accessibilityRole="radio"
              accessibilityState={{ selected }}
              onPress={() => {
                onPick(l.id);
                onClose();
              }}
              style={[styles.row, selected && { backgroundColor: c.accentSoft }]}
            >
              <Text style={[styles.name, { color: c.ink, writingDirection: l.id === 'ar' ? 'rtl' : 'ltr' }, selected && styles.nameOn]}>{l.name}</Text>
              {selected ? <Icon name="check" size={20} color={c.accent} /> : null}
            </Pressable>
          );
        })}
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  title: { fontFamily: FONTS.bold, fontSize: 18 },
  row: { minHeight: MIN_TOUCH + 8, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 14, borderRadius: RADIUS.control },
  name: { fontFamily: FONTS.medium, fontSize: 17 },
  nameOn: { fontFamily: FONTS.bold },
});
