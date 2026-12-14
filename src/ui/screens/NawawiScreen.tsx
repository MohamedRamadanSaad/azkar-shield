/**
 * «الأربعون النووية» (Mohamed, 14 Dec): beside «القرآن الكريم وعلومه» in
 * «الأحاديث». The encyclopedia's own entries in al-Nawawi's order, then Ibn
 * Rajab's additions, each with its memorisation mark (not started, reviewing,
 * memorised) that one press moves on. The progress line and the filter count
 * al-Nawawi's forty-two only; the additions are extra.
 */
import { useScreenSize } from '../useScreen';
import { useMemo, useState } from 'react';
import { SectionList, StyleSheet, Text, View } from 'react-native';
import { NAWAWI } from '../../data/nawawi';
import type { Hadith } from '../../domain/hadith';
import { NAWAWI_CORE, isCore, matchesFilter, memoCounts, memoOf, nextMemo, setMemo, type MemoFilter } from '../../domain/nawawi';
import { useApp } from '../../state/AppState';
import { ColorTile } from '../components/ColorTile';
import { HadithRow, SourceNote } from '../components/HadithBits';
import { MemoPill, memoColors } from '../components/MemoPill';
import { Segmented } from '../components/Segmented';
import { hadithData } from '../hadithData';
import { FONTS } from '../theme';
import { useUi } from '../useUi';

/** The tile's colour: a scholarly gold, apart from the seven topics. */
export const NAWAWI_TINT = '#B7791F';

interface Props {
  onOpenHadith: (id: number, list: readonly number[]) => void;
}

interface Row {
  n: number;
  hadith: Hadith;
}

export function NawawiScreen({ onOpenHadith }: Props) {
  const small = useScreenSize().width < 360;
  const { settings, updateSettings } = useApp();
  const { t, f, tokens: c, lang } = useUi();
  const data = hadithData(lang);
  const memo = settings.nawawiMemo;
  const [filter, setFilter] = useState<MemoFilter>('all');

  const rows = useMemo(
    () =>
      NAWAWI.map((e) => ({ n: e.n, hadith: data.index.byId.get(e.id) }))
        .filter((r): r is Row => !!r.hadith),
    [data],
  );
  const core = rows.filter((r) => r.n <= NAWAWI_CORE);
  const counts = memoCounts(
    memo,
    NAWAWI.filter((e) => isCore(e) && data.index.byId.has(e.id)),
  );
  const shown = rows.filter((r) => matchesFilter(memo, r.hadith.id, filter));
  const sections = [
    { key: 'core', title: t.nawawi.core, note: undefined as string | undefined, data: shown.filter((r) => r.n <= NAWAWI_CORE) },
    { key: 'extra', title: t.nawawi.extra, note: t.nawawi.extraNote, data: shown.filter((r) => r.n > NAWAWI_CORE) },
  ].filter((s) => s.data.length);
  // Previous and next in the reader follow what is shown, in order.
  const ids = shown.map((r) => r.hadith.id);
  const version = t.hadith.version(data.meta.version, data.meta.updated);
  const trVersion = data.tr ? t.hadith.translationVersion(data.tr.version, data.tr.updated) : undefined;
  const pct = counts.total ? counts.done / counts.total : 0;
  const reviewPct = counts.total ? counts.review / counts.total : 0;
  const doneInk = memoColors('done', c).ink;
  const reviewInk = memoColors('review', c).ink;

  const head = (
    <View style={styles.head}>
      <View style={styles.titleRow}>
        {/* On small phones the subtitle takes the tile's width, so a hadith row still shows on the first screen. */}
        {small ? null : <ColorTile icon="scroll" color={NAWAWI_TINT} size={48} iconSize={30} />}
        <View style={styles.titleText}>
          <Text testID="nawawi-title" style={[styles.title, { color: c.ink }]}>
            {t.nawawi.title}
          </Text>
          <Text style={[styles.sub, { color: c.muted }]}>{t.nawawi.subtitle}</Text>
        </View>
      </View>
      <View testID="nawawi-progress" style={[styles.progress, { backgroundColor: c.card, borderColor: c.line }]}>
        <View style={styles.progressText}>
          <Text testID="nawawi-progress-done" style={[styles.progressMain, { color: doneInk }]}>
            {t.nawawi.progress(f.num(counts.done), f.num(counts.total))}
          </Text>
          {counts.review ? (
            <Text testID="nawawi-progress-review" style={[styles.progressSide, { color: reviewInk }]}>
              {t.nawawi.reviewing(f.num(counts.review))}
            </Text>
          ) : null}
        </View>
        <View style={[styles.bar, { backgroundColor: c.track }]}>
          <View style={[styles.barFill, { backgroundColor: doneInk, flex: pct }]} />
          <View style={[styles.barFill, { backgroundColor: reviewInk, opacity: 0.55, flex: reviewPct }]} />
          <View style={{ flex: Math.max(0, 1 - pct - reviewPct) }} />
        </View>
      </View>
      <Segmented
        testID="nawawi-filter"
        fill
        compact
        maxScale={1.1}
        label={t.nawawi.filterA11y}
        value={filter}
        onChange={setFilter}
        options={(['all', 'none', 'review', 'done'] as const).map((v) => ({ value: v, label: t.nawawi.filters[v] }))}
        colors={{ track: c.track, active: c.accent, activeInk: c.onAccent, ink: c.ink }}
      />
    </View>
  );

  return (
    <SectionList
      testID="nawawi-list"
      sections={sections}
      keyExtractor={(r) => String(r.hadith.id)}
      stickySectionHeadersEnabled={false}
      contentContainerStyle={styles.list}
      initialNumToRender={14}
      ListHeaderComponent={head}
      renderSectionHeader={({ section }) => (
        <View style={styles.section}>
          <Text testID={`nawawi-section-${section.key}`} style={[styles.sectionTitle, { color: c.ink }]}>
            {section.title}
          </Text>
          {section.note ? <Text style={[styles.sectionNote, { color: c.muted }]}>{section.note}</Text> : null}
        </View>
      )}
      renderItem={({ item }) => {
        const state = memoOf(memo, item.hadith.id);
        const title = data.tr?.hadiths[item.hadith.id]?.title || item.hadith.title;
        return (
          <HadithRow
            hadith={item.hadith}
            number={f.num(item.n)}
            fav={settings.hadithFavorites.includes(item.hadith.id)}
            c={c}
            onPress={() => onOpenHadith(item.hadith.id, ids)}
            a11y={t.nawawi.open(f.num(item.n), title)}
            gradeA11y={t.hadith.gradeA11y(item.hadith.grade)}
            translated={data.tr?.hadiths[item.hadith.id]?.title || undefined}
            trailing={
              <MemoPill
                testID={`nawawi-memo-${item.n}`}
                state={state}
                c={c}
                a11y={t.nawawi.memoA11y(f.num(item.n), t.nawawi.states[state ?? 'none'])}
                onPress={() => updateSettings((s) => ({ ...s, nawawiMemo: setMemo(s.nawawiMemo, item.hadith.id, nextMemo(memoOf(s.nawawiMemo, item.hadith.id))) }))}
              />
            }
          />
        );
      }}
      ListEmptyComponent={<Text style={[styles.empty, { color: c.muted }]}>{t.nawawi.empty}</Text>}
      ListFooterComponent={
        core.length ? (
          <View style={styles.foot}>
            <SourceNote testID="nawawi-source" c={c} source={t.hadith.source} version={version} translation={trVersion} terms={t.hadith.terms} />
          </View>
        ) : undefined
      }
    />
  );
}

const styles = StyleSheet.create({
  list: { paddingHorizontal: 16, paddingBottom: 20, gap: 8 },
  head: { gap: 12, paddingTop: 8, paddingBottom: 4 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  titleText: { flex: 1, minWidth: 0, gap: 2 },
  title: { fontFamily: FONTS.bold, fontSize: 20, lineHeight: 30 },
  sub: { fontFamily: FONTS.medium, fontSize: 12, lineHeight: 19 },
  progress: { borderRadius: 16, borderWidth: 1, padding: 12, gap: 10 },
  progressText: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 },
  progressMain: { fontFamily: FONTS.bold, fontSize: 15, lineHeight: 24 },
  progressSide: { fontFamily: FONTS.semibold, fontSize: 13, lineHeight: 20 },
  bar: { height: 8, borderRadius: 4, overflow: 'hidden', flexDirection: 'row' },
  barFill: { height: 8 },
  section: { paddingTop: 10, paddingBottom: 2, gap: 2 },
  sectionTitle: { fontFamily: FONTS.bold, fontSize: 15, lineHeight: 24 },
  sectionNote: { fontFamily: FONTS.regular, fontSize: 12, lineHeight: 19 },
  empty: { fontFamily: FONTS.regular, fontSize: 14, lineHeight: 24, textAlign: 'center', marginTop: 30, paddingHorizontal: 24 },
  foot: { paddingTop: 12 },
});
