/** A square icon button with a full touch target, shared by headers and toolbars. */
import { Pressable, StyleSheet } from 'react-native';
import { MIN_TOUCH } from '../theme';
import { Icon, type IconName } from './Icon';

type Props = {
  icon: IconName;
  onPress: () => void;
  label: string;
  background: string;
  color: string;
  testID?: string;
  size?: number;
};

export function IconButton({ icon, onPress, label, background, color, testID, size = 20 }: Props) {
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={[styles.btn, { backgroundColor: background }]}>
      <Icon name={icon} size={size} color={color} strokeWidth={2.1} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  btn: { width: MIN_TOUCH, height: MIN_TOUCH, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
});
