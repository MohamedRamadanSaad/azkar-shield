/**
 * «مكتبة المواقع الإسلامية» (Mohamed, 22 Dec; board «kunuz», design أ «الخزائن»): Arabic Islamic sites in
 * fourteen sections under four headings, two tiles a row, each with its count; a section opens its
 * list. A search over every site stays on top. A tap opens the site in the browser; the bookmark
 * keeps it under «المحفوظة», the first tile once anything is saved.
 */
import { useMemo, useState } from 'react';
import { FlatList, Linking, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { KUNUZ, type KunuzGroup, type KunuzId, type KunuzSection } from '../../data/kunuz';
import { kunuzHost, kunuzUrl, savedKunuz, searchKunuz, type KunuzHit } from '../../domain/kunuz';
import { useApp } from '../../state/AppState';
import { ColorTile, SECTION_COLORS } from '../components/ColorTile';
import { Icon, type IconName } from '../components/Icon';
import { Kept } from '../components/Kept';
import { FONTS, MIN_TOUCH, softCard } from '../theme';
import { useScreenSize } from '../useScreen';
import { useUi } from '../useUi';
import { comma } from '../../i18n/format';

const GROUPS: readonly KunuzGroup[] = ['quran', 'ilm', 'talab', 'usra'];

export function KunuzScreen({ onOpen, initialQuery = '' }: { onOpen: (id: KunuzId | 'saved') => void; initialQuery?: string }) {
  const { settings } = useApp();
  const { t, f, tokens: c, lang } = useUi();
  const k = t.kunuz;
  const [query, setQuery] = useState(initialQuery);
  const name = (s: KunuzSection) => k.sections[s.id];
  const found = useMemo(() => (query.trim() ? searchKunuz(query, (s) => k.sections[s.id]) : null), [query, k]);
  const { fontScale, width } = useScreenSize();
  // Two tiles a row; one where long translated names with large text would break inside a word.
  const one = lang !== 'ar' && fontScale > 1.15 && width < 380;
  const saved = savedKunuz(settings.kunuzSaved);
  const tile = (id: KunuzId | 'saved', icon: IconName, color: string, title: string, n: number, wide = one) => (
    <Pressable
      key={id}
      testID={`kunuz-${id}`}
      accessibilityRole="button"
      accessibilityLabel={`${title}${comma(lang)}${k.count(n, f.num(n))}`}
      onPress={() => onOpen(id)}
      style={({ pressed }) => [softCard(c, 20), styles.tile, wide ? styles.full : styles.half, pressed && styles.pressed]}
    >
      <ColorTile icon={icon} color={color} size={40} iconSize={24} />
      <Text style={[styles.tileTitle, { color: c.ink }]}>{title}</Text>
      <Text style={[styles.tileCount, { color: c.muted }]}>{k.count(n, f.num(n))}</Text>
    </Pressable>
  );
  return (
    <View style={styles.root}>
      <View style={[styles.search, { backgroundColor: c.card, borderColor: c.line }]}>
        <Icon name="search" size={20} color={c.muted} />
        <TextInput
          testID="kunuz-search"
          value={query}
          onChangeText={setQuery}
          placeholder={k.search}
          placeholderTextColor={c.muted}
          accessibilityLabel={k.search}
          returnKeyType="search"
          style={[styles.input, { color: c.ink }]}
        />
        {query ? (
          <Pressable testID="kunuz-search-clear" accessibilityRole="button" accessibilityLabel={t.common.close} onPress={() => setQuery('')} hitSlop={10}>
            <Icon name="close" size={18} color={c.muted} />
          </Pressable>
        ) : null}
      </View>
      {found ? (
        <SiteList sites={found} testID="kunuz-results" empty={k.noResults} withSection />
      ) : (
        <ScrollView testID="kunuz-screen" contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
          {saved.length ? <View style={styles.grid}>{tile('saved', 'bookmark', SECTION_COLORS.kunuz, k.saved, saved.length, true)}</View> : null}
          {GROUPS.map((g) => {
            const own = KUNUZ.filter((s) => s.group === g);
            return (
              <View key={g} style={styles.group}>
                <Text accessibilityRole="header" style={[styles.heading, { color: c.muted }]}>{k.groups[g]}</Text>
                {/* The last of an odd number takes the whole row, so no hole is left beside it. */}
                <View style={styles.grid}>{own.map((s, i) => tile(s.id, s.icon, s.color, name(s), s.sites.length, one || (i === own.length - 1 && i % 2 === 0)))}</View>
              </View>
            );
          })}
          <Text testID="kunuz-source" style={[styles.note, { color: c.muted }]}>{k.source}</Text>
        </ScrollView>
      )}
    </View>
  );
}

/** One section's sites, or the saved ones. */
export function KunuzSectionScreen({ id }: { id: KunuzId | 'saved' }) {
  const { settings } = useApp();
  const sites = useMemo((): KunuzHit[] => {
    if (id === 'saved') return savedKunuz(settings.kunuzSaved);
    const section = KUNUZ.find((s) => s.id === id)!;
    return section.sites.map((s) => ({ ...s, section }));
  }, [id, settings.kunuzSaved]);
  const { t } = useUi();
  return <SiteList sites={sites} testID="kunuz-sites" empty={t.kunuz.noResults} withSection={id === 'saved'} />;
}

function SiteList({ sites, testID, empty, withSection = false }: { sites: readonly KunuzHit[]; testID: string; empty: string; withSection?: boolean }) {
  const { settings, updateSettings } = useApp();
  const { t, f, tokens: c } = useUi();
  const k = t.kunuz;
  const toggle = (at: string) => updateSettings((s) => ({ ...s, kunuzSaved: s.kunuzSaved.includes(at) ? s.kunuzSaved.filter((x) => x !== at) : [...s.kunuzSaved, at] }));
  return (
    <FlatList
      testID={testID}
      data={sites}
      keyExtractor={(s) => s.at}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={styles.list}
      initialNumToRender={12}
      ListHeaderComponent={sites.length ? <Text style={[styles.note, { color: c.muted }]}>{`${k.count(sites.length, f.num(sites.length))}. ${k.note}`}</Text> : undefined}
      ListEmptyComponent={<Text testID="kunuz-empty" style={[styles.empty, { color: c.muted }]}>{empty}</Text>}
      renderItem={({ item }) => {
        const on = settings.kunuzSaved.includes(item.at);
        const draw = () => (
          <View style={[softCard(c, 16), styles.row]}>
            <Pressable testID={`kunuz-site-${item.at}`} accessibilityRole="link" accessibilityLabel={k.open(item.name)} onPress={() => Linking.openURL(kunuzUrl(item)).catch(() => undefined)} style={({ pressed }) => [styles.site, pressed && styles.pressed]}>
              <ColorTile icon={item.section.icon} color={item.section.color} size={38} iconSize={22} />
              <View style={styles.texts}>
                <Text testID="kunuz-name-arabic" style={[styles.name, { color: c.ink }]}>{item.name}</Text>
                <Text testID={withSection ? undefined : 'kunuz-host'} style={[styles.host, { color: c.muted }]}>{withSection ? k.sections[item.section.id] : kunuzHost(item)}</Text>
              </View>
              <Icon name="external" size={18} color={c.muted} />
            </Pressable>
            <Pressable testID={`kunuz-save-${item.at}`} accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={on ? k.unsave(item.name) : k.save(item.name)} onPress={() => toggle(item.at)} style={styles.save}>
              <Icon name="bookmark" size={20} color={on ? SECTION_COLORS.kunuz : c.muted} fill={on ? SECTION_COLORS.kunuz : 'none'} />
            </Pressable>
          </View>
        );
        return <Kept of={[item, on, c, t, withSection]} draw={draw} />;
      }}
    />
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  search: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: MIN_TOUCH, marginHorizontal: 16, marginBottom: 10, paddingHorizontal: 14, borderRadius: 16, borderWidth: 1 },
  input: { flex: 1, minWidth: 0, height: MIN_TOUCH, fontFamily: FONTS.regular, fontSize: 15, paddingVertical: 0 },
  body: { paddingHorizontal: 16, paddingBottom: 28, gap: 16 },
  group: { gap: 8 },
  heading: { fontFamily: FONTS.semibold, fontSize: 14, lineHeight: 22, paddingHorizontal: 4 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  tile: { padding: 12, gap: 6 },
  half: { flexBasis: '45%', flexGrow: 1, maxWidth: '49%' },
  full: { width: '100%' },
  tileTitle: { fontFamily: FONTS.bold, fontSize: 15, lineHeight: 23, marginTop: 2 },
  tileCount: { fontFamily: FONTS.medium, fontSize: 12.5, lineHeight: 19 },
  list: { paddingHorizontal: 16, paddingBottom: 28, gap: 8 },
  note: { fontFamily: FONTS.regular, fontSize: 13, lineHeight: 21, paddingHorizontal: 4, paddingBottom: 4 },
  empty: { fontFamily: FONTS.regular, fontSize: 14, lineHeight: 24, textAlign: 'center', marginTop: 40, paddingHorizontal: 24 },
  row: { flexDirection: 'row', alignItems: 'center' },
  site: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 11, paddingVertical: 10, paddingStart: 12, minHeight: 60 },
  texts: { flex: 1, minWidth: 0 },
  name: { alignSelf: 'flex-start', fontFamily: FONTS.semibold, fontSize: 15, lineHeight: 23 },
  host: { alignSelf: 'flex-start', fontFamily: FONTS.regular, fontSize: 12.5, lineHeight: 19 },
  save: { width: 50, minHeight: 60, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.7 },
});
