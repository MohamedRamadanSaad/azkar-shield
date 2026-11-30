/**
 * One topic of the encyclopedia: where it sits (the path from its main
 * topic), its sections as chips, then every hadith filed in it or under it.
 */
import { useMemo } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { categoryPath } from '../../domain/hadith';
import { useApp } from '../../state/AppState';
import { HadithRow, rootLook } from '../components/HadithBits';
import { Icon } from '../components/Icon';
import { hadithData } from '../hadithData';
import { FONTS, MIN_TOUCH } from '../theme';
import { useUi } from '../useUi';

interface Props {
  id: number;
  onOpenCategory: (id: number) => void;
  onOpenHadith: (id: number, list: readonly number[]) => void;
}

export function HadithCategoryScreen({ id, onOpenCategory, onOpenHadith }: Props) {
  const { settings } = useApp();
  const { t, f, tokens: c, lang } = useUi();
  const data = hadithData(lang);
  const cat = data.index.category.get(id);
  const path = categoryPath(data.index, id);
  const look = rootLook(path[0]?.id ?? id);
  const items = data.index.inCategory(id);
  const ids = useMemo(() => items.map((h) => h.id), [items]);
  const subs = (data.index.children.get(id) ?? []).map((s) => ({ ...s, n: data.index.inCategory(s.id).length })).filter((s) => s.n > 0);
  const sep = lang === 'ar' ? ' ‹ ' : ' › ';

  const head = (
    <View style={styles.head}>
      <View style={styles.titleRow}>
        <View style={[styles.icon, { backgroundColor: `${look.tint}1F` }]}>
          <Icon name={look.icon} size={26} color={look.tint} strokeWidth={1.9} />
        </View>
        <View style={styles.titleText}>
          {path.length > 1 ? (
            <Text testID="hadith-arabic-path" style={[styles.path, { color: c.muted }]}>
              {path
                .slice(0, -1)
                .map((p) => p.title)
                .join(sep)}
            </Text>
          ) : null}
          <Text testID="hadith-arabic-category-title" style={[styles.title, { color: c.ink }]}>
            {cat?.title}
          </Text>
          <Text style={[styles.meta, { color: c.muted }]}>{t.hadith.count(f.num(items.length))}</Text>
        </View>
      </View>
      {subs.length ? (
        <View style={styles.subsBlock}>
          <Text style={[styles.label, { color: c.muted }]}>{t.hadith.sub}</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
            {subs.map((s) => (
              <Pressable
                key={s.id}
                testID={`hadith-sub-${s.id}`}
                accessibilityRole="button"
                accessibilityLabel={t.hadith.openCategory(s.title, f.num(s.n))}
                onPress={() => onOpenCategory(s.id)}
                style={[styles.chip, { backgroundColor: c.card, borderColor: c.line }]}
              >
                <Text testID={`hadith-arabic-sub-${s.id}`} style={[styles.chipText, { color: c.ink }]}>
                  {s.title}
                </Text>
                <View style={[styles.chipCount, { backgroundColor: `${look.tint}1F` }]}>
                  <Text style={[styles.chipCountText, { color: c.ink }]}>{f.num(s.n)}</Text>
                </View>
              </Pressable>
            ))}
          </ScrollView>
        </View>
      ) : null}
      <Text style={[styles.label, { color: c.muted }]}>{t.hadith.all}</Text>
    </View>
  );

  return (
    <FlatList
      testID="hadith-category"
      data={items}
      keyExtractor={(h) => String(h.id)}
      ListHeaderComponent={head}
      contentContainerStyle={styles.list}
      initialNumToRender={12}
      renderItem={({ item, index }) => (
        <HadithRow
          hadith={item}
          number={f.num(index + 1)}
          fav={settings.hadithFavorites.includes(item.id)}
          c={c}
          onPress={() => onOpenHadith(item.id, ids)}
          a11y={t.hadith.open(data.tr?.hadiths[item.id]?.title || item.title)}
          gradeA11y={t.hadith.gradeA11y(item.grade)}
          translated={data.tr?.hadiths[item.id]?.title || undefined}
        />
      )}
    />
  );
}

const styles = StyleSheet.create({
  list: { paddingHorizontal: 16, paddingBottom: 16, gap: 8 },
  head: { gap: 12, paddingTop: 8, paddingBottom: 4 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  icon: { width: 52, height: 52, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  titleText: { flex: 1, minWidth: 0, gap: 2 },
  path: { fontFamily: FONTS.medium, fontSize: 12, lineHeight: 18 },
  title: { fontFamily: FONTS.bold, fontSize: 20, lineHeight: 30 },
  meta: { fontFamily: FONTS.medium, fontSize: 12, lineHeight: 18 },
  subsBlock: { gap: 8 },
  label: { fontFamily: FONTS.semibold, fontSize: 13, lineHeight: 20 },
  chips: { gap: 8, paddingVertical: 2 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: MIN_TOUCH, paddingHorizontal: 12, borderRadius: 999, borderWidth: 1 },
  chipText: { fontFamily: FONTS.semibold, fontSize: 13, lineHeight: 20 },
  chipCount: { minWidth: 24, borderRadius: 999, paddingHorizontal: 7, alignItems: 'center' },
  chipCountText: { fontFamily: FONTS.bold, fontSize: 12, lineHeight: 20 },
});
