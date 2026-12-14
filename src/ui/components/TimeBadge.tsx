/**
 * A small pill with how long is left: «بعد ٢ س ١٥ د». Beside each coming prayer on the home page
 * (Mohamed, 13 Dec, design ب): filled with the theme colour for the next prayer, a soft tint for
 * the rest. One component wherever a time left is shown beside a name.
 */
import { StyleSheet, Text, View } from 'react-native';
import { FONTS } from '../theme';
import { useUi } from '../useUi';

interface Props {
  readonly text: string;
  readonly strong?: boolean;
  readonly testID?: string;
}

export function TimeBadge({ text, strong = false, testID }: Props) {
  const { tokens: c } = useUi();
  return (
    <View testID={testID} style={[styles.badge, { backgroundColor: strong ? c.accent : c.accentSoft }]}>
      <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} maxFontSizeMultiplier={1.2} style={[styles.text, { color: strong ? c.onAccent : c.accent }]}>
        {text}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: { minHeight: 24, paddingHorizontal: 9, borderRadius: 12, justifyContent: 'center', flexShrink: 1 },
  text: { fontFamily: FONTS.semibold, fontSize: 12 },
});
