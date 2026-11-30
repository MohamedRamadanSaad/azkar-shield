/**
 * «المصادر»: where every text in the app comes from, under what permission,
 * with the version and a link to the source. Errors in a text are reported
 * to its source; the app never edits them.
 */
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { HADEETHENC } from '../../data/hadeethenc';
import { QURAN_SOURCE, TAFSIR_SOURCE } from '../../data/quranMeta';
import { Icon, type IconName } from '../components/Icon';
import { FONTS, softCard, type Tokens } from '../theme';
import { useUi } from '../useUi';

export function SourcesScreen() {
  const { t, f, tokens: c, lang } = useUi();
  const s = t.sources;
  const ver = (v: string) => v.split('.').map((n) => f.num(Number(n))).join(lang === 'ar' ? '٫' : '.');
  return (
    <ScrollView testID="sources-screen" contentContainerStyle={styles.body}>
      <Text style={[styles.sub, { color: c.muted }]}>{s.sub}</Text>
      <Item c={c} icon="quran" title={s.quran} name={s.quranName(ver(QURAN_SOURCE.textVersion))} body={s.quranBody} url={QURAN_SOURCE.url} licence={QURAN_SOURCE.licence} testID="source-quran" />
      <Item c={c} icon="scroll" title={s.tafsir} name={`${TAFSIR_SOURCE.name} (${f.num(Number(TAFSIR_SOURCE.updated.slice(-4)))})`} body={s.tafsirBody} url={TAFSIR_SOURCE.url} testID="source-tafsir" />
      <Item c={c} icon="hadith" title={s.hadith} name={s.hadithName(ver(HADEETHENC.version))} body={s.hadithBody} url={HADEETHENC.url} testID="source-hadith" />
      <Item c={c} icon="hisn" title={s.hisn} name={s.hisnName} body={s.hisnBody} testID="source-hisn" />
      <Item c={c} icon="globe" title={s.fonts} name={s.fontsName} body={s.fontsBody} licence="OFL 1.1" testID="source-fonts" />
      <Text style={[styles.report, { color: c.muted, borderColor: c.line }]}>{s.report}</Text>
    </ScrollView>
  );
}

function Item({ c, icon, title, name, body, url, licence, testID }: { c: Tokens; icon: IconName; title: string; name: string; body: string; url?: string; licence?: string; testID: string }) {
  return (
    <View testID={testID} style={[softCard(c, 18), styles.card]}>
      <View style={styles.head}>
        <View style={[styles.icon, { backgroundColor: c.accentSoft }]}>
          <Icon name={icon} size={20} color={c.accent} />
        </View>
        <Text style={[styles.title, { color: c.ink }]}>{title}</Text>
        {licence ? (
          <View style={[styles.badge, { backgroundColor: c.bg }]}>
            <Text style={[styles.badgeText, { color: c.muted }]}>{licence}</Text>
          </View>
        ) : null}
      </View>
      <Text style={[styles.name, { color: c.ink }]}>{name}</Text>
      <Text style={[styles.text, { color: c.muted }]}>{body}</Text>
      {url ? (
        <Pressable accessibilityRole="link" onPress={() => Linking.openURL(url).catch(() => undefined)} hitSlop={8}>
          <Text style={[styles.link, { color: c.accent }]}>{url.replace(/^https:\/\//, '')}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  body: { padding: 16, paddingBottom: 32, gap: 10 },
  sub: { fontFamily: FONTS.medium, fontSize: 13, lineHeight: 20 },
  card: { padding: 14, gap: 6 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  icon: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  title: { fontFamily: FONTS.bold, fontSize: 15, flex: 1 },
  badge: { borderRadius: 999, paddingHorizontal: 8, paddingVertical: 3 },
  badgeText: { fontFamily: FONTS.semibold, fontSize: 11 },
  name: { fontFamily: FONTS.semibold, fontSize: 13.5 },
  text: { fontFamily: FONTS.regular, fontSize: 13, lineHeight: 20 },
  link: { fontFamily: FONTS.semibold, fontSize: 13, writingDirection: 'ltr' },
  report: { fontFamily: FONTS.regular, fontSize: 12.5, lineHeight: 19, borderWidth: 1, borderRadius: 14, padding: 12 },
});
