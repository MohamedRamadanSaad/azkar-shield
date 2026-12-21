/**
 * «قيِّم درع المسلم» (Mohamed, 21 Dec, design ب): a small card of ours, asked politely, over a dim
 * page. «قيِّم في المتجر» opens Google Play's rating sheet (else the store page); «أرسل ملاحظة» writes to
 * us; «لاحقًا» asks again later; «لا تسألني مرة أخرى» closes it for good.
 *
 * Google Play's policy: no reward for rating, and nothing here sorts users by their opinion before
 * the store; whoever chooses to rate goes there, and the note is offered to everyone alike.
 */
import { Image, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { FONTS } from '../theme';
import { useUi } from '../useUi';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const ICON = require('../../../assets/icon.png');

interface Props {
  readonly visible: boolean;
  readonly onRate: () => void;
  readonly onFeedback: () => void;
  readonly onLater: () => void;
  readonly onNever: () => void;
}

export function ReviewPrompt({ visible, onRate, onFeedback, onLater, onNever }: Props) {
  const { t, tokens } = useUi();
  const r = t.review;
  if (!visible) return null;
  return (
    <Modal transparent visible animationType="fade" statusBarTranslucent onRequestClose={onLater}>
      <View style={styles.dim}>
        <View testID="review-prompt" accessibilityViewIsModal style={[styles.card, { backgroundColor: tokens.card }]}>
          {/* The words scroll on a small screen with a large font; the buttons stay in sight. */}
          <ScrollView style={styles.scroll} contentContainerStyle={styles.body} bounces={false}>
            <Image source={ICON} style={styles.icon} accessibilityIgnoresInvertColors />
            <Text accessibilityRole="header" style={[styles.title, { color: tokens.ink }]}>
              {r.title}
            </Text>
            <Text style={[styles.stars, { color: tokens.mode === 'dark' ? '#F2C94C' : '#A8741A' }]} importantForAccessibility="no" accessibilityElementsHidden>
              ★★★★★
            </Text>
            <Text testID="review-body" style={[styles.text, { color: tokens.ink }]}>
              {r.body}
            </Text>
            <Text testID="review-source" style={[styles.source, { color: tokens.muted }]}>
              {r.source}
            </Text>
          </ScrollView>
          <View style={styles.foot}>
            <Pressable
              testID="review-rate"
              accessibilityRole="button"
              onPress={onRate}
              style={({ pressed }) => [styles.button, { backgroundColor: tokens.accent, opacity: pressed ? 0.85 : 1 }]}
            >
              <Text style={[styles.buttonText, { color: tokens.onAccent }]}>{r.rate}</Text>
            </Pressable>
            <Pressable
              testID="review-feedback"
              accessibilityRole="button"
              onPress={onFeedback}
              style={({ pressed }) => [styles.button, styles.outline, { borderColor: tokens.accent, opacity: pressed ? 0.85 : 1 }]}
            >
              <Text style={[styles.buttonText, { color: tokens.accent }]}>{r.feedback}</Text>
            </Pressable>
            <View style={styles.row}>
              <Pressable testID="review-later" accessibilityRole="button" onPress={onLater} hitSlop={8} style={styles.link}>
                <Text style={[styles.linkText, { color: tokens.ink }]}>{r.later}</Text>
              </Pressable>
              <Pressable testID="review-never" accessibilityRole="button" onPress={onNever} hitSlop={8} style={styles.link}>
                <Text style={[styles.linkText, { color: tokens.muted }]}>{r.never}</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  dim: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', alignItems: 'center', justifyContent: 'center', padding: 20 },
  card: { width: '100%', maxWidth: 380, maxHeight: '90%', borderRadius: 26, overflow: 'hidden' },
  scroll: { flexGrow: 0, flexShrink: 1 },
  body: { alignItems: 'center', paddingHorizontal: 20, paddingTop: 22, paddingBottom: 6, gap: 10 },
  foot: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 14, gap: 10 },
  icon: { width: 60, height: 60, borderRadius: 16 },
  title: { fontFamily: FONTS.bold, fontSize: 20, textAlign: 'center' },
  stars: { fontSize: 24, letterSpacing: 4 },
  text: { fontFamily: FONTS.regular, fontSize: 15, lineHeight: 25, textAlign: 'center' },
  source: { fontFamily: FONTS.regular, fontSize: 12, lineHeight: 19, textAlign: 'center' },
  button: { alignSelf: 'stretch', minHeight: 48, borderRadius: 16, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 14, paddingVertical: 10 },
  outline: { borderWidth: 1.5 },
  buttonText: { fontFamily: FONTS.bold, fontSize: 16, textAlign: 'center' },
  row: { alignSelf: 'stretch', flexDirection: 'row', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, marginTop: 2 },
  link: { minHeight: 44, minWidth: 64, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
  linkText: { fontFamily: FONTS.medium, fontSize: 14.5, textAlign: 'center' },
});
