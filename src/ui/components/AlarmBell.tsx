/**
 * The bell of the alarm before a prayer, one look everywhere it appears (Mohamed, 13 Dec: «عاوز
 * consistency… reusable components»): on, a filled bell on the accent's soft tint; off, a bell
 * struck through inside a thin ring. In settings, in the home page's prayer rows and in a prayer's
 * sheet. With `onPress` it is its own button; without, it only shows the state.
 */
import { Pressable, StyleSheet, View } from 'react-native';
import { MIN_TOUCH } from '../theme';
import { useUi } from '../useUi';
import { Icon } from './Icon';

interface Props {
  readonly on: boolean;
  /** Settings and sheets: a full touch target; home rows: a smaller bell with the same touch area. */
  readonly size?: 'md' | 'sm';
  readonly onPress?: () => void;
  readonly label?: string;
  readonly testID?: string;
}

const BOX = { md: MIN_TOUCH, sm: 32 } as const;
const GLYPH = { md: 19, sm: 16 } as const;

export function AlarmBell({ on, size = 'md', onPress, label, testID }: Props) {
  const { tokens: c } = useUi();
  const box = BOX[size];
  const look = [
    styles.bell,
    { width: box, height: box, borderRadius: box / 2 },
    on ? { backgroundColor: c.accentSoft, borderColor: c.accentSoft } : { borderColor: c.line },
  ];
  const glyph = <Icon name={on ? 'bell' : 'bellOff'} size={GLYPH[size]} color={on ? c.accent : c.muted} />;
  if (!onPress) {
    return (
      <View testID={testID} style={look}>
        {glyph}
      </View>
    );
  }
  const slop = (MIN_TOUCH - box) / 2;
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: on }}
      onPress={onPress}
      hitSlop={slop > 0 ? slop : undefined}
      style={({ pressed }) => [look, pressed && styles.pressed]}
    >
      {glyph}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  bell: { alignItems: 'center', justifyContent: 'center', borderWidth: 1 },
  pressed: { opacity: 0.7 },
});
