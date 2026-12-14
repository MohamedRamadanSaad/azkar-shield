/**
 * Small pieces shared by the «الأحاديث» screens: the grade chip, a hadith row
 * for lists, the root-topic look (icon and tint) and the source line the
 * encyclopedia's terms ask for (its name and version).
 */
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { gradeTone, type Hadith } from '../../domain/hadith';
import { FONTS, MIN_TOUCH, type Tokens } from '../theme';
import { Icon, type IconName } from './Icon';

/** صحيح green, حسن amber, others neutral; readable on light and dark cards. */
export function gradeColors(grade: string, c: Tokens): { bg: string; ink: string } {
  const tone = gradeTone(grade);
  if (tone === 'sahih') return { bg: c.mode === 'dark' ? '#123F2F' : '#E3F5EC', ink: c.mode === 'dark' ? '#7FE0B4' : '#0B6B47' };
  if (tone === 'hasan') return { bg: c.mode === 'dark' ? '#43330E' : '#FCF1D9', ink: c.mode === 'dark' ? '#F2C76A' : '#8A5A00' };
  return { bg: c.track, ink: c.ink };
}

export function GradeChip({ grade, c, label, testID }: { grade: string; c: Tokens; label: string; testID?: string }) {
  if (!grade) return null;
  const g = gradeColors(grade, c);
  return (
    <View testID={testID} accessible accessibilityLabel={label} style={[styles.chip, { backgroundColor: g.bg }]}>
      <Text style={[styles.chipText, { color: g.ink }]}>{grade}</Text>
    </View>
  );
}

/** The seven roots: an icon and a bright colour each (design ب), the same in every theme. */
export const ROOT_LOOK: Readonly<Record<number, { icon: IconName; tint: string }>> = {
  1: { icon: 'quran', tint: '#16A34A' },
  2: { icon: 'scroll', tint: '#0891B2' },
  3: { icon: 'creed', tint: '#7C3AED' },
  4: { icon: 'scale', tint: '#F59E0B' },
  5: { icon: 'heart', tint: '#E11D48' },
  6: { icon: 'dawah', tint: '#2563EB' },
  7: { icon: 'history', tint: '#B45309' },
};
export const rootLook = (id: number) => ROOT_LOOK[id] ?? { icon: 'hadith' as IconName, tint: '#0F8A5F' };

interface RowProps {
  hadith: Hadith;
  /** Shown in the badge: the position in the list. */
  number: string;
  fav: boolean;
  c: Tokens;
  onPress: () => void;
  a11y: string;
  gradeA11y: string;
  /** The encyclopedia's translated title, under the Arabic one. */
  translated?: string;
  /** Shown at the row's end, e.g. the memorisation pill of «الأربعون النووية». */
  trailing?: ReactNode;
}

export function HadithRow({ hadith, number, fav, c, onPress, a11y, gradeA11y, translated, trailing }: RowProps) {
  return (
    <Pressable
      testID={`hadith-row-${hadith.id}`}
      accessibilityRole="button"
      accessibilityLabel={a11y}
      onPress={onPress}
      style={[styles.row, { backgroundColor: c.card, borderColor: c.line }]}
    >
      <View style={[styles.num, { backgroundColor: c.accentSoft }]}>
        <Text adjustsFontSizeToFit numberOfLines={1} minimumFontScale={0.6} style={[styles.numText, { color: c.accent }]}>
          {number}
        </Text>
      </View>
      <View style={styles.rowBody}>
        <Text testID={`hadith-arabic-title-${hadith.id}`} style={[styles.rowTitle, { color: c.ink }]}>
          {hadith.title}
        </Text>
        {translated ? (
          <Text testID={`hadith-original-tr-title-${hadith.id}`} style={[styles.rowTr, { color: c.muted }]}>
            {translated}
          </Text>
        ) : null}
        <View style={styles.rowMeta}>
          <GradeChip testID={`hadith-arabic-grade-${hadith.id}`} grade={hadith.grade} c={c} label={gradeA11y} />
          {hadith.attribution ? (
            <Text testID={`hadith-arabic-attr-${hadith.id}`} style={[styles.attr, { color: c.muted }]}>
              {hadith.attribution}
            </Text>
          ) : null}
        </View>
      </View>
      {fav ? <Icon name="star" size={18} color="#2F6FE0" fill="#2F6FE0" strokeWidth={1.8} /> : null}
      {trailing}
    </Pressable>
  );
}

interface SourceProps {
  c: Tokens;
  source: string;
  version: string;
  /** The translation's own version line, when one is shown. */
  translation?: string;
  terms: string;
  testID?: string;
}

export function SourceNote({ c, source, version, translation, terms, testID }: SourceProps) {
  return (
    <View testID={testID} style={[styles.source, { borderColor: c.line }]}>
      <Icon name="hadith" size={18} color={c.muted} />
      <View style={styles.sourceText}>
        <Text style={[styles.sourceTitle, { color: c.ink }]}>{source}</Text>
        <Text style={[styles.sourceSmall, { color: c.muted }]}>HadeethEnc.com</Text>
        <Text style={[styles.sourceSmall, { color: c.muted }]}>{version}</Text>
        {translation ? <Text style={[styles.sourceSmall, { color: c.muted }]}>{translation}</Text> : null}
        <Text style={[styles.sourceSmall, { color: c.muted }]}>{terms}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  chip: { borderRadius: 999, paddingHorizontal: 10, paddingVertical: 2, alignSelf: 'flex-start' },
  chipText: { fontFamily: FONTS.bold, fontSize: 12, lineHeight: 20 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 16, borderWidth: 1, paddingVertical: 10, paddingHorizontal: 12, minHeight: 64 },
  num: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  numText: { fontFamily: FONTS.bold, fontSize: 14 },
  rowBody: { flex: 1, minWidth: 0, gap: 6 },
  rowTitle: { fontFamily: FONTS.semibold, fontSize: 15, lineHeight: 25 },
  rowTr: { fontFamily: FONTS.regular, fontSize: 13, lineHeight: 20 },
  rowMeta: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  attr: { flexShrink: 1, fontFamily: FONTS.medium, fontSize: 12, lineHeight: 20 },
  source: { flexDirection: 'row', gap: 10, borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 12, marginTop: 4, minHeight: MIN_TOUCH },
  sourceText: { flex: 1, minWidth: 0, gap: 2 },
  sourceTitle: { fontFamily: FONTS.semibold, fontSize: 13, lineHeight: 20 },
  sourceSmall: { fontFamily: FONTS.regular, fontSize: 12, lineHeight: 18 },
});
