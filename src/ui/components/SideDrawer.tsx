/** A side menu: it slides in from the reading side over the page, and closes by its button, the dimmed page or the phone's back button. */
import { useEffect, useRef, type ReactNode } from 'react';
import { Animated, Easing, Modal, Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { runThen } from '../motion';
import { MIN_TOUCH } from '../theme';
import { useUi } from '../useUi';
import { Icon } from './Icon';

interface Props {
  visible: boolean;
  onClose: () => void;
  /** Its name for the tests; `tools` names its backdrop and its button. */
  testID: string;
  tools: string;
  title: ReactNode;
  children: ReactNode;
}

export function SideDrawer({ visible, onClose, testID, tools, title, children }: Props) {
  const { t, tokens: c, rtl } = useUi();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const panel = Math.min(Math.round(width * 0.86), 380);
  const slide = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!visible) return;
    slide.setValue(0);
    Animated.timing(slide, { toValue: 1, duration: 220, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [visible, slide]);
  const close = () => void runThen(Animated.timing(slide, { toValue: 0, duration: 160, easing: Easing.in(Easing.cubic), useNativeDriver: true }), 160, () => onClose());
  return (
    <Modal visible={visible} transparent animationType="none" onRequestClose={close} statusBarTranslucent navigationBarTranslucent>
      <View style={[styles.root, { direction: rtl ? 'rtl' : 'ltr' }]}>
        <Animated.View style={[StyleSheet.absoluteFill, styles.dim, { opacity: slide }]}>
          <Pressable testID={`${tools}-backdrop`} accessible={false} onPress={close} style={StyleSheet.absoluteFill} />
        </Animated.View>
        <Animated.View testID={testID} style={[styles.panel, { width: panel, backgroundColor: c.bg, paddingTop: insets.top + 8, paddingBottom: insets.bottom + 8 }, { transform: [{ translateX: slide.interpolate({ inputRange: [0, 1], outputRange: [rtl ? panel : -panel, 0] }) }] }]}>
          <View style={styles.head}>
            <View style={styles.grow}>{title}</View>
            <Pressable testID={`${tools}-close`} accessibilityRole="button" accessibilityLabel={t.more.close} onPress={close} style={styles.close}>
              <Icon name="close" size={22} color={c.muted} />
            </Pressable>
          </View>
          {children}
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, flexDirection: 'row' },
  dim: { backgroundColor: 'rgba(8,16,40,0.55)' },
  panel: { height: '100%', shadowColor: '#000', shadowOpacity: 0.25, shadowRadius: 16, elevation: 16 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, paddingBottom: 6 },
  grow: { flex: 1, minWidth: 0 },
  close: { width: MIN_TOUCH, height: MIN_TOUCH, alignItems: 'center', justifyContent: 'center' },
});
