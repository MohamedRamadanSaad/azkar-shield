/**
 * One chapter of حصن المسلم: every dhikr in its own card with the book's
 * reference, a tap counter for its count (tapping the card counts too) and
 * share. The header holds the chapter number, title and the favourite star;
 * the foot moves to the previous and next chapters. Opening a chapter makes it
 * «أكمل من حيث توقفت» on the list.
 */
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, Share, StyleSheet, Text, View } from 'react-native';
import { HISN } from '../../data/hisn';
import { toggleFavorite } from '../../domain/hisn';
import { useApp } from '../../state/AppState';
import { Chevron } from '../components/Chevron';
import { HisnBadge } from '../components/HisnBadge';
import { Icon } from '../components/Icon';
import { FONTS, MIN_TOUCH } from '../theme';
import { useUi } from '../useUi';
import { HISN_STAR } from './HisnScreen';

interface Props {
  id: number;
  onOpen: (id: number) => void;
}

export function HisnChapterScreen({ id, onOpen }: Props) {
  const { settings, updateSettings } = useApp();
  const { t, f, tokens: c, rtl, lang } = useUi();
  // Arabic separates with a comma: « · » reads like the digit zero there.
  const sep = lang === 'ar' ? '، ' : ' · ';
  const chapter = HISN[id - 1];
  const [counts, setCounts] = useState<number[]>(() => chapter.items.map(() => 0));
  const fav = settings.hisnFavorites.includes(id);
  const done = chapter.items.filter((z, i) => counts[i] >= z.count).length;
  const prev = id > 1 ? HISN[id - 2] : null;
  const next = id < HISN.length ? HISN[id] : null;

  useEffect(() => {
    if (settings.hisnLast !== id) updateSettings((s) => ({ ...s, hisnLast: id }));
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

  const tap = (i: number) => setCounts((cs) => cs.map((n, j) => (j === i ? Math.min(chapter.items[i].count, n + 1) : n)));
  const share = (i: number) => {
    const z = chapter.items[i];
    Share.share({ message: `${z.text}\n\n${z.ref}\n— ${t.hisn.source}` }).catch(() => undefined);
  };

  return (
    <View style={styles.root}>
      <View style={styles.head}>
        <HisnBadge label={f.num(id)} size={48} fill={c.accent} stroke={c.accent} ink={c.onAccent} />
        <View style={styles.headText}>
          <Text testID="hisn-arabic-chapter-title" style={[styles.title, { color: c.ink }]}>
            {chapter.title}
          </Text>
          <Text style={[styles.meta, { color: c.muted }]}>
            {t.hisn.chapterOf(f.num(id), f.num(HISN.length))}
            {sep}
            {t.hisn.progress(f.num(done), f.num(chapter.items.length))}
          </Text>
        </View>
        <Pressable
          testID="hisn-chapter-star"
          accessibilityRole="button"
          accessibilityLabel={fav ? t.hisn.favRemove(chapter.title) : t.hisn.favAdd(chapter.title)}
          accessibilityState={{ selected: fav }}
          onPress={() => updateSettings((s) => ({ ...s, hisnFavorites: toggleFavorite(s.hisnFavorites, id) }))}
          style={[styles.iconBtn, { backgroundColor: c.card }]}
        >
          <Icon name="star" size={24} color={fav ? HISN_STAR : c.muted} fill={fav ? HISN_STAR : 'none'} strokeWidth={1.8} />
        </Pressable>
      </View>

      <ScrollView testID="hisn-chapter" contentContainerStyle={styles.list}>
        {chapter.items.map((z, i) => {
          const finished = counts[i] >= z.count;
          const left = z.count - counts[i];
          return (
            <View key={i} testID={`hisn-item-${i}`} style={[styles.card, { backgroundColor: c.card, borderColor: finished ? c.accentSoft : c.line }]}>
              <Pressable accessibilityRole="button" accessibilityLabel={t.hisn.countA11y(f.num(left))} disabled={finished} onPress={() => tap(i)} style={styles.textTap}>
                <Text testID={`hisn-arabic-text-${i}`} style={[styles.text, { color: c.ink }]}>
                  {z.text}
                </Text>
              </Pressable>
              <Text testID={`hisn-arabic-ref-${i}`} style={[styles.ref, { color: c.muted, borderTopColor: c.line }]}>
                {z.ref}
              </Text>
              <View style={styles.foot}>
                <Pressable testID={`hisn-share-${i}`} accessibilityRole="button" accessibilityLabel={t.hisn.share} onPress={() => share(i)} style={[styles.small, { backgroundColor: c.bg }]}>
                  <Icon name="share" size={18} color={c.muted} />
                </Pressable>
                {finished ? (
                  <View testID={`hisn-done-${i}`} style={[styles.count, { backgroundColor: c.accentSoft }]}>
                    <Icon name="check" size={16} color={c.accent} strokeWidth={2.4} />
                    <Text style={[styles.countText, { color: c.ink }]}>{t.hisn.done}</Text>
                  </View>
                ) : (
                  <Pressable
                    testID={`hisn-count-${i}`}
                    accessibilityRole="button"
                    accessibilityLabel={t.hisn.countA11y(f.num(left))}
                    onPress={() => tap(i)}
                    style={[styles.count, { backgroundColor: c.accent }]}
                  >
                    <Text style={[styles.countText, { color: c.onAccent }]}>{t.hisn.tapToCount(f.num(left))}</Text>
                  </Pressable>
                )}
              </View>
            </View>
          );
        })}
      </ScrollView>

      <View style={[styles.nav, { borderTopColor: c.line }]}>
        {prev ? (
          <Pressable testID="hisn-prev" accessibilityRole="button" accessibilityLabel={t.hisn.prev(prev.title)} onPress={() => onOpen(prev.id)} style={[styles.navBtn, { backgroundColor: c.card }]}>
            <Chevron direction={rtl ? 'right' : 'left'} color={c.ink} size={16} />
            <Text testID="hisn-prev-arabic" style={[styles.navText, { color: c.ink }]}>
              {f.num(prev.id)}
              {sep}
              {prev.title}
            </Text>
          </Pressable>
        ) : (
          <View style={styles.navSpacer} />
        )}
        {next ? (
          <Pressable testID="hisn-next" accessibilityRole="button" accessibilityLabel={t.hisn.next(next.title)} onPress={() => onOpen(next.id)} style={[styles.navBtn, styles.navEnd, { backgroundColor: c.card }]}>
            <Text testID="hisn-next-arabic" style={[styles.navText, { color: c.ink }]}>
              {f.num(next.id)}
              {sep}
              {next.title}
            </Text>
            <Chevron direction={rtl ? 'left' : 'right'} color={c.ink} size={16} />
          </Pressable>
        ) : (
          <View style={styles.navSpacer} />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingTop: 12, paddingBottom: 10 },
  headText: { flex: 1, minWidth: 0, gap: 2 },
  title: { fontFamily: FONTS.bold, fontSize: 20, lineHeight: 30 },
  meta: { fontFamily: FONTS.medium, fontSize: 12 },
  iconBtn: { width: MIN_TOUCH, height: MIN_TOUCH, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  list: { paddingHorizontal: 16, paddingBottom: 16, gap: 10 },
  card: { borderRadius: 18, borderWidth: 1.5, padding: 14, gap: 10 },
  textTap: { minHeight: MIN_TOUCH, justifyContent: 'center' },
  text: { fontFamily: FONTS.quran, fontSize: 20, lineHeight: 38, textAlign: 'justify', writingDirection: 'rtl' },
  // The reference on its own line, the share and count buttons under it at the end.
  ref: { fontFamily: FONTS.regular, fontSize: 12, lineHeight: 18, borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 8 },
  foot: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', flexWrap: 'wrap', gap: 8 },
  small: { width: MIN_TOUCH, height: MIN_TOUCH, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  count: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: MIN_TOUCH, paddingHorizontal: 14, borderRadius: 999 },
  countText: { fontFamily: FONTS.bold, fontSize: 13 },
  nav: { flexDirection: 'row', gap: 8, paddingHorizontal: 16, paddingVertical: 8, borderTopWidth: StyleSheet.hairlineWidth },
  navBtn: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: MIN_TOUCH, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 14 },
  navEnd: { justifyContent: 'flex-end' },
  navText: { flexShrink: 1, fontFamily: FONTS.semibold, fontSize: 12, lineHeight: 18 },
  navSpacer: { flex: 1 },
});
