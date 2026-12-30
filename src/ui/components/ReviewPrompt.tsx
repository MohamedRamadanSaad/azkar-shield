/**
 * «قيّمنا على المتجر» (Mohamed, 30 Dec): a small card over a dim page with two answers. «قيّم» opens the app's page in
 * the store and the card waits behind it; «قيّمت من قبل» ends the asking for good. Under them, a word asking for
 * support, and where to write to us. The × puts it away until a later day (domain/reviewPrompt).
 *
 * Google Play's policy: no reward for rating, and nothing here sorts people by their opinion before the store:
 * whoever chooses to rate goes there, and the link is offered to everyone alike.
 */
import { Image, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { CONTACT_URL } from '../links';
import { FONTS, MIN_TOUCH } from '../theme';
import { useUi } from '../useUi';
import { Icon } from './Icon';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const ICON = require('../../../assets/icon.png');

interface Props {
  readonly visible: boolean;
  /** Back from the store: «قيّمت من قبل» is the likely answer now, so it is the filled one. */
  readonly went?: boolean;
  readonly onRate: () => void;
  readonly onRated: () => void;
  readonly onWrite: () => void;
  readonly onLater: () => void;
}

export function ReviewPrompt({ visible, went = false, onRate, onRated, onWrite, onLater }: Props) {
  const { t, tokens, rtl } = useUi();
  const r = t.review;
  if (!visible) return null;
  const buttons = [
    { id: 'rate', label: r.rate, on: onRate, full: !went },
    { id: 'rated', label: r.rated, on: onRated, full: went },
  ];
  return (
    <Modal transparent visible animationType="fade" statusBarTranslucent onRequestClose={onLater}>
      <View style={[styles.dim, { direction: rtl ? 'rtl' : 'ltr' }]}>
        <View testID="review-prompt" accessibilityViewIsModal style={[styles.card, { backgroundColor: tokens.card }]}>
          <ScrollView style={styles.scroll} contentContainerStyle={styles.body} bounces={false}>
            <Image source={ICON} style={styles.icon} accessibilityIgnoresInvertColors />
            <Text accessibilityRole="header" style={[styles.title, { color: tokens.ink }]}>{r.title}</Text>
            <Text style={[styles.stars, { color: tokens.mode === 'dark' ? '#F2C94C' : '#A8741A' }]} importantForAccessibility="no" accessibilityElementsHidden>
              ★★★★★
            </Text>
            {buttons.map((b) => (
              <Pressable
                key={b.id}
                testID={`review-${b.id}`}
                accessibilityRole="button"
                onPress={b.on}
                style={({ pressed }) => [styles.button, { borderColor: tokens.accent, backgroundColor: b.full ? tokens.accent : 'transparent', opacity: pressed ? 0.85 : 1 }]}
              >
                <Text style={[styles.buttonText, { color: b.full ? tokens.onAccent : tokens.accent }]}>{b.label}</Text>
              </Pressable>
            ))}
            <View style={[styles.line, { backgroundColor: tokens.line }]} />
            <Text testID="review-body" style={[styles.text, { color: tokens.ink }]}>{r.body}</Text>
            <Pressable testID="review-write" accessibilityRole="link" onPress={onWrite} style={styles.link}>
              <Text testID="review-link-latin" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={[styles.linkText, { color: tokens.accent }]}>{CONTACT_URL.replace(/^https:\/\/|\?.*$/g, '')}</Text>
            </Pressable>
          </ScrollView>
          <Pressable testID="review-later" accessibilityRole="button" accessibilityLabel={r.later} onPress={onLater} style={styles.close}>
            <Icon name="close" size={22} color={tokens.muted} />
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  dim: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', alignItems: 'center', justifyContent: 'center', padding: 20 },
  card: { width: '100%', maxWidth: 380, maxHeight: '90%', borderRadius: 26, overflow: 'hidden' },
  scroll: { flexGrow: 0, flexShrink: 1 },
  body: { alignItems: 'center', paddingHorizontal: 20, paddingTop: 24, paddingBottom: 14, gap: 10 },
  icon: { width: 60, height: 60, borderRadius: 16 },
  title: { fontFamily: FONTS.bold, fontSize: 20, lineHeight: 32, textAlign: 'center' },
  stars: { fontSize: 24, letterSpacing: 4 },
  button: { alignSelf: 'stretch', minHeight: 50, borderRadius: 16, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 14, paddingVertical: 10 },
  buttonText: { fontFamily: FONTS.bold, fontSize: 16, lineHeight: 26, textAlign: 'center' },
  line: { alignSelf: 'stretch', height: 1, marginTop: 6 },
  text: { alignSelf: 'stretch', fontFamily: FONTS.regular, fontSize: 15, lineHeight: 26, textAlign: 'center' },
  link: { alignSelf: 'stretch', minHeight: MIN_TOUCH, alignItems: 'center', justifyContent: 'center' },
  linkText: { fontFamily: FONTS.semibold, fontSize: 15, lineHeight: 24, textDecorationLine: 'underline', textAlign: 'center', writingDirection: 'ltr' },
  close: { position: 'absolute', top: 8, end: 8, width: MIN_TOUCH, height: MIN_TOUCH, alignItems: 'center', justifyContent: 'center' },
});
