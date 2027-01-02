/**
 * «عن التطبيق» (Mohamed, 8 Dec): no developer's name. The app is made seeking
 * the reward of Allah, and readers are asked for a supplication in absence, with
 * the hadith of Muslim (2733) as the Hadith Encyclopedia gives it, word for word.
 * Then: share the app, rate it, and the sources, website and privacy policy.
 */
import { Linking, Pressable, ScrollView, Share, StyleSheet, Text, View } from 'react-native';
import { FONTS, MIN_TOUCH, RADIUS } from '../theme';
import { useUi } from '../useUi';
import { Icon, type IconName } from '../components/Icon';
import { shareUrl } from '../../domain/store';
import { IPHONE } from '../../phone';
import { rateInStore } from '../../services/reviewPrompt';
import { FACEBOOK_URL, PRIVACY_POLICY_URL, WEBSITE_URL } from '../links';

/** The app's page in the phone's store. */
export const PLAY_URL = shareUrl(IPHONE);

/** The hadith's number in the Hadith Encyclopedia (HadeethEnc), opened in the Hadith section. */
export const DUA_HADITH_ID = 3219;

/** Hadith Encyclopedia 3219, the Prophet's words ﷺ as the encyclopedia writes them (never edited). */
export const DUA_HADITH =
  '«دَعْوَةُ الْمَرْءِ الْمُسْلِمِ لِأَخِيهِ بِظَهْرِ الْغَيْبِ مُسْتَجَابَةٌ، عِنْدَ رَأْسِهِ مَلَكٌ مُوَكَّلٌ كُلَّمَا دَعَا لِأَخِيهِ بِخَيْرٍ، قَالَ الْمَلَكُ الْمُوَكَّلُ بِهِ: آمِينَ وَلَكَ بِمِثْلٍ»';

/** Opens the share sheet with a short invitation and the store link (used by «المزيد» too). */
export function shareApp(message: (url: string) => string): Promise<void> {
  return Share.share({ message: message(PLAY_URL) })
    .then(() => undefined)
    .catch(() => undefined);
}

interface Props {
  /** Opens the hadith in the Hadith section, with its explanation. */
  onOpenHadith?: (id: number) => void;
  /** Opens the sources page. */
  onSources?: () => void;
}

export function AboutScreen({ onOpenHadith, onSources }: Props) {
  const { t, rtl, tokens: c } = useUi();
  const a = t.about;
  const row = (id: string, icon: IconName, label: string, onPress: () => void) => (
    <Pressable key={id} testID={id} accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.row, { borderTopColor: id === 'about-share' ? 'transparent' : c.line }, pressed && { backgroundColor: c.highlightRow }]}>
      <View style={[styles.rowIcon, { backgroundColor: c.accentSoft }]}>
        <Icon name={icon} size={20} color={c.accent} />
      </View>
      <Text style={[styles.rowText, { color: c.ink }]}>{label}</Text>
      <Icon name={rtl ? 'chevronLeft' : 'chevronRight'} size={18} color={c.muted} />
    </Pressable>
  );
  return (
    <ScrollView testID="about-screen" style={{ backgroundColor: 'transparent' }} contentContainerStyle={styles.content}>
      <View style={[styles.card, { backgroundColor: c.card, borderColor: c.line }]}>
        <View style={[styles.heart, { backgroundColor: c.accentSoft }]}>
          <Icon name="heart" size={30} color={c.accent} />
        </View>
        <Text testID="about-intention" style={[styles.lead, { color: c.ink }]}>{a.intention}</Text>
        <Text style={[styles.body, { color: c.muted }]}>{a.free}</Text>
        <Text testID="about-ask" style={[styles.ask, { color: c.ink }]}>{a.ask}</Text>
      </View>

      <View style={[styles.card, { backgroundColor: c.card, borderColor: c.line }]}>
        <Text style={[styles.label, { color: c.muted }]}>{a.hadithLabel}</Text>
        {/* The hadith in Arabic in every language, as the encyclopedia gives it. */}
        <Text testID="about-hadith-arabic" style={[styles.hadith, { color: c.ink }]}>{DUA_HADITH}</Text>
        <Text style={[styles.source, { color: c.muted }]}>{a.hadithSource}</Text>
        {onOpenHadith ? (
          <Pressable testID="about-hadith-open" accessibilityRole="button" onPress={() => onOpenHadith(DUA_HADITH_ID)} style={styles.link} hitSlop={6}>
            <Text style={[styles.linkText, { color: c.accent }]}>{a.hadithOpen}</Text>
          </Pressable>
        ) : null}
      </View>

      <View style={[styles.card, styles.list, { backgroundColor: c.card, borderColor: c.line }]}>
        {row('about-share', 'share', a.share, () => void shareApp(t.about.shareMessage))}
        {row('about-rate', 'star', a.rate, () => (IPHONE ? void rateInStore() : Linking.openURL(PLAY_URL).catch(() => undefined)))}
        {onSources ? row('about-sources', 'scroll', t.sources.title, onSources) : null}
        {row('about-website', 'globe', t.settings.website, () => Linking.openURL(WEBSITE_URL).catch(() => undefined))}
        {row('about-facebook', 'community', t.settings.facebook, () => Linking.openURL(FACEBOOK_URL).catch(() => undefined))}
        {row('about-privacy', 'link', t.settings.privacy, () => Linking.openURL(PRIVACY_POLICY_URL).catch(() => undefined))}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, gap: 14, paddingBottom: 32 },
  card: { borderRadius: RADIUS.card, borderWidth: 1, padding: 18, gap: 10 },
  list: { paddingVertical: 4, paddingHorizontal: 14, gap: 0 },
  heart: { width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center', alignSelf: 'center' },
  lead: { fontFamily: FONTS.bold, fontSize: 17, lineHeight: 28, textAlign: 'center' },
  body: { fontFamily: FONTS.regular, fontSize: 14.5, lineHeight: 24, textAlign: 'center' },
  ask: { fontFamily: FONTS.semibold, fontSize: 15.5, lineHeight: 27, textAlign: 'center' },
  label: { fontFamily: FONTS.medium, fontSize: 13 },
  hadith: { fontFamily: FONTS.quran, fontSize: 20, lineHeight: 38 },
  source: { fontFamily: FONTS.regular, fontSize: 12.5, lineHeight: 20 },
  link: { minHeight: MIN_TOUCH, justifyContent: 'center', alignSelf: 'flex-start' },
  linkText: { fontFamily: FONTS.semibold, fontSize: 14 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56, borderTopWidth: StyleSheet.hairlineWidth },
  rowIcon: { width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  rowText: { flex: 1, fontFamily: FONTS.semibold, fontSize: 15 },
});
