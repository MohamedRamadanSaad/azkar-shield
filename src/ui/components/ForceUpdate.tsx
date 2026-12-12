/**
 * The forced update (domain/appUpdate): an install older than update.json's minBuild sees only
 * this screen, with one button that opens Play's update (or the store page). The back button
 * cannot pass it either.
 */
import { useEffect } from 'react';
import { BackHandler, Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { Lang } from '../../domain/types';
import { FONTS } from '../theme';
import { useUi } from '../useUi';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const ICON = require('../../../assets/icon.png');

interface Props {
  /** From update.json: shown in the reader's language when given, the standard text otherwise. */
  readonly messages?: Partial<Record<Lang, string>>;
  readonly onUpdate: () => void;
}

export function ForceUpdate({ messages, onUpdate }: Props) {
  const { t, tokens, lang } = useUi();
  const insets = useSafeAreaInsets();
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => true);
    return () => sub.remove();
  }, []);
  return (
    <View testID="force-update" style={[StyleSheet.absoluteFill, { backgroundColor: tokens.bg }]} accessibilityViewIsModal>
      <StatusBar style={tokens.mode === 'dark' ? 'light' : 'dark'} />
      <ScrollView
        contentContainerStyle={[styles.body, { paddingTop: insets.top + 32, paddingBottom: insets.bottom + 24 }]}
      >
        <Image source={ICON} style={styles.icon} accessibilityIgnoresInvertColors />
        <Text accessibilityRole="header" style={[styles.title, { color: tokens.ink }]}>
          {t.update.title}
        </Text>
        <Text testID="force-update-message" style={[styles.text, { color: tokens.muted }]}>
          {messages?.[lang] ?? t.update.body}
        </Text>
        <Pressable
          testID="force-update-button"
          accessibilityRole="button"
          onPress={onUpdate}
          style={({ pressed }) => [styles.button, { backgroundColor: tokens.accent, opacity: pressed ? 0.85 : 1 }]}
        >
          <Text style={[styles.buttonText, { color: tokens.onAccent }]}>{t.update.button}</Text>
        </Pressable>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  body: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 28, gap: 16 },
  icon: { width: 88, height: 88, borderRadius: 22 },
  title: { fontFamily: FONTS.bold, fontSize: 22, textAlign: 'center' },
  text: { fontFamily: FONTS.regular, fontSize: 16, lineHeight: 26, textAlign: 'center' },
  button: { marginTop: 8, minHeight: 52, minWidth: 200, borderRadius: 14, paddingHorizontal: 24, alignItems: 'center', justifyContent: 'center' },
  buttonText: { fontFamily: FONTS.bold, fontSize: 17, textAlign: 'center' },
});
