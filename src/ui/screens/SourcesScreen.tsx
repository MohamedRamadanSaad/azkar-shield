/**
 * «المصادر»: where every text in the app comes from, under what permission,
 * with the version and a link to the source. Errors in a text are reported
 * to its source; the app never edits them.
 */
import { RIYADH_SOURCE } from '../../data/riyadhToc';
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { HADEETHENC } from '../../data/hadeethencMeta';
import { QURAN_SOURCE, SARF_SOURCE, TAFSIRS, TAFSIR_SOURCE, TAJWEED_SOURCE } from '../../data/quranMeta';
import { TILAWA_LICENSE } from '../../data/tasmeeModels';
import { LIBRARY_TEXT } from '../../i18n/library';
import { AUDIO_SOURCE } from '../../domain/quranSettings';
import { Icon, type IconName } from '../components/Icon';
import { FONTS, softCard, type Tokens } from '../theme';
import { tafsirVersion } from '../quranUi';
import { useUi } from '../useUi';

export function SourcesScreen() {
  const { t, f, tokens: c, lang } = useUi();
  const s = t.sources;
  const ver = (v: string) => v.split('.').map((n) => f.num(Number(n))).join(lang === 'ar' ? '٫' : '.');
  return (
    <ScrollView testID="sources-screen" contentContainerStyle={styles.body}>
      <Text style={[styles.sub, { color: c.muted }]}>{s.sub}</Text>
      <Item c={c} icon="quran" title={s.quran} name={s.quranName(ver(QURAN_SOURCE.textVersion))} body={s.quranBody} url={QURAN_SOURCE.url} testID="source-quran" />
      <Item c={c} icon="quran" title={s.riwayat} name={s.riwayatName} body={s.riwayatBody} testID="source-riwayat" />
      <Item c={c} icon="scroll" title={s.tafsir} name={s.tafsirName} body={s.tafsirBody(...(TAFSIRS.map((x) => tafsirVersion(x.version, lang)) as [string, string, string]))} url={TAFSIR_SOURCE.url} testID="source-tafsir" />
      <Item c={c} icon="scroll" title={s.sarf} name={s.sarfName(tafsirVersion(SARF_SOURCE.version, lang))} body={s.sarfBody} url={SARF_SOURCE.url} testID="source-sarf" />
      <Item c={c} icon="quran" title={s.tajweed} name={s.tajweedName} body={s.tajweedBody} url={TAJWEED_SOURCE.url} testID="source-tajweed" />
      <Item c={c} icon="mic" title={t.tasmee.sourceTitle} name={t.tasmee.sourceName} body={t.tasmee.sourceBody} url="https://github.com/yazinsai/tilawa" testID="source-tasmee" />
      {/* The engine's copyright line and licence, as they are, and the text its word reference comes from (Islamic review, 18 Dec). */}
      <View testID="source-tasmee-licence" style={[softCard(c, 18), styles.card]}>
        <Text style={[styles.name, { color: c.ink }]}>{t.tasmee.sourceLicence}</Text>
        <Text testID="source-tasmee-licence-original" style={[styles.licence, { color: c.muted }]}>
          {TILAWA_LICENSE}
        </Text>
      </View>
      <Item c={c} icon="quran" title={t.tasmee.sourceTitle} name={t.tasmee.tanzil} body="" url="https://tanzil.net" testID="source-tasmee-tanzil" />
      <Item c={c} icon="quran" title={s.audio} name={s.audioName} body={s.audioBody} url={AUDIO_SOURCE.url} testID="source-audio" />
      <Item c={c} icon="hadith" title={s.hadith} name={s.hadithName(ver(HADEETHENC.version))} body={s.hadithBody} url={HADEETHENC.url} testID="source-hadith" />
      <Item c={c} icon="hisn" title={s.hisn} name={s.hisnName} body={s.hisnBody} testID="source-hisn" />
      <Item c={c} icon="riyadh" title={s.riyadh} name={s.riyadhName(RIYADH_SOURCE.retrieved.split('-').reverse().map((n) => f.num(Number(n))).join('/'))} body={s.riyadhBody} url={RIYADH_SOURCE.url} testID="source-riyadh" />
      <Item c={c} icon="books" title={LIBRARY_TEXT[lang].title} name={LIBRARY_TEXT[lang].source} body={LIBRARY_TEXT[lang].sourceBody} url="https://islamhouse.com/ar" testID="source-library" />
      <Item c={c} icon="sun" title={s.weather} name={s.weatherName} body={s.weatherBody} url="https://open-meteo.com" testID="source-weather" />
      <Item c={c} icon="globe" title={s.fonts} name={s.fontsName} body={s.fontsBody} testID="source-fonts" />
      <Text style={[styles.report, { color: c.muted, borderColor: c.line }]}>{s.report}</Text>
    </ScrollView>
  );
}

function Item({ c, icon, title, name, body, url, testID }: { c: Tokens; icon: IconName; title: string; name: string; body: string; url?: string; testID: string }) {
  const inner = (
    <>
      <View style={styles.head}>
        <View style={[styles.icon, { backgroundColor: c.accentSoft }]}>
          <Icon name={icon} size={20} color={c.accent} />
        </View>
        <Text style={[styles.title, { color: c.ink }]}>{title}</Text>
        {url ? <Icon name="link" size={18} color={c.accent} /> : null}
      </View>
      <Text style={[styles.name, { color: c.ink }]}>{name}</Text>
      <Text style={[styles.text, { color: c.muted }]}>{body}</Text>
    </>
  );
  // A source with a page opens it: the whole card is the link (the address itself is not shown).
  return url ? (
    <Pressable testID={testID} accessibilityRole="link" accessibilityHint={url} onPress={() => Linking.openURL(url).catch(() => undefined)} style={[softCard(c, 18), styles.card]}>
      {inner}
    </Pressable>
  ) : (
    <View testID={testID} style={[softCard(c, 18), styles.card]}>
      {inner}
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
  name: { fontFamily: FONTS.semibold, fontSize: 13.5 },
  text: { fontFamily: FONTS.regular, fontSize: 13, lineHeight: 20 },
  licence: { fontFamily: FONTS.regular, fontSize: 11.5, lineHeight: 17, writingDirection: 'ltr' },
  report: { fontFamily: FONTS.regular, fontSize: 12.5, lineHeight: 19, borderWidth: 1, borderRadius: 14, padding: 12 },
});
