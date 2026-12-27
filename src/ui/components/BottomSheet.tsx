/**
 * The app's one bottom sheet. It draws edge to edge (Android draws the app
 * under the system bars) and keeps its content clear of them: the bottom
 * padding adds the navigation bar's height (gesture bar or the three
 * buttons), and the keyboard pushes the sheet up instead of covering it.
 * Tapping the dimmed backdrop closes it; the phone's back button first undoes what was opened inside it.
 */
import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, StyleSheet, View, type DimensionValue } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { takeBackStep, useSheetStep } from '../backSteps';

interface Props {
  visible: boolean;
  onClose: () => void;
  background: string;
  rtl: boolean;
  children: ReactNode;
  maxHeight?: DimensionValue;
  gap?: number;
  testID?: string;
}

/** Room kept under the sheet's content, above the navigation bar. */
export const SHEET_BOTTOM_GAP = 16;

export function BottomSheet({ visible, onClose, background, rtl, children, maxHeight = '90%', gap = 10, testID }: Props) {
  const insets = useSafeAreaInsets();
  useSheetStep(visible, onClose);
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={() => void takeBackStep()} statusBarTranslucent navigationBarTranslucent>
      <KeyboardAvoidingView style={styles.fill} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <View style={styles.backdrop}>
          <Pressable testID={testID ? `${testID}-backdrop` : undefined} accessible={false} style={StyleSheet.absoluteFill} onPress={onClose} />
          <View
            testID={testID}
            style={[styles.sheet, { backgroundColor: background, direction: rtl ? 'rtl' : 'ltr', maxHeight, gap, paddingBottom: insets.bottom + SHEET_BOTTOM_GAP }]}
          >
            {children}
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'flex-end' },
  sheet: { borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingTop: 16, paddingHorizontal: 16 },
});
