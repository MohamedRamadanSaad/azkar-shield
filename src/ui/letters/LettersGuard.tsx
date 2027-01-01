/**
 * The mail is kept apart from the app (Mohamed, 31 Dec: «لازم تفصل الكمبوننت ده، لو حصل فيه خطأ لا يتأثر التطبيق»).
 *
 * Whatever goes wrong while a part of the mail is drawn stops at this frame: on home the icon and its words are taken away and
 * the rest of home stays as it was; on the mail's own pages a few words stand in their place, with «إعادة المحاولة» and the way
 * back. Nothing of it is sent anywhere.
 */
import { Component, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { LETTERS_TEXT } from '../../i18n/letters';
import { lettersStore } from '../../services/letters';
import { FONTS } from '../theme';
import { useUi } from '../useUi';

interface Props {
  readonly children: ReactNode;
  /** One of the mail's pages: the words stand in its place. Without it nothing is drawn. */
  readonly onBack?: () => void;
  readonly onBroken?: () => void;
}

export class LettersGuard extends Component<Props, { broken: boolean }> {
  state = { broken: false };

  static getDerivedStateFromError() {
    return { broken: true };
  }

  componentDidCatch() {
    try {
      // What was kept of the site's articles may be what could not be drawn: it is asked again.
      if (this.props.onBack) lettersStore.forget();
      this.props.onBroken?.();
    } catch {
      // The frame itself never fails.
    }
  }

  private again = () => this.setState({ broken: false });

  render() {
    if (!this.state.broken) return this.props.children;
    return this.props.onBack ? <LettersBroken onAgain={this.again} onBack={this.props.onBack} /> : null;
  }
}

function LettersBroken({ onAgain, onBack }: { onAgain: () => void; onBack: () => void }) {
  const { tokens: c, lang, t } = useUi();
  const w = LETTERS_TEXT[lang];
  return (
    <View testID="letters-broken" style={[styles.page, { backgroundColor: c.bg }]}>
      <Text style={[styles.text, { color: c.ink }]}>{w.broken}</Text>
      <Pressable testID="letters-broken-again" accessibilityRole="button" onPress={onAgain} style={[styles.pill, { backgroundColor: c.accent }]}>
        <Text style={[styles.pillText, { color: c.onAccent }]}>{w.retry}</Text>
      </Pressable>
      <Pressable testID="letters-broken-back" accessibilityRole="button" onPress={onBack} style={[styles.pill, { backgroundColor: c.card }]}>
        <Text style={[styles.pillText, { color: c.accent }]}>{t.common.back}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 14 },
  text: { fontFamily: FONTS.medium, fontSize: 16, lineHeight: 26, textAlign: 'center' },
  pill: { minHeight: 48, minWidth: 180, paddingHorizontal: 22, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  pillText: { fontFamily: FONTS.bold, fontSize: 15, lineHeight: 24, textAlign: 'center' },
});
