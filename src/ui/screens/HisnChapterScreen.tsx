/**
 * One chapter of حصن المسلم: every dhikr in its own card with the book's
 * reference, a tap counter for its count (tapping the card counts too) and
 * share. The header holds the chapter number, title and the favourite star;
 * the foot moves to the previous and next chapters. Opening a chapter makes it
 * «أكمل من حيث توقفت» on the list.
 */
import { useEffect, useState, type ReactNode } from 'react';
import { Pressable, ScrollView, Share, StyleSheet, Text, View } from 'react-native';
import { HISN } from '../../data/hisn';
import { hisnBook, hisnTitle } from '../../data/hisnI18n';
import { toggleFavorite } from '../../domain/hisn';
import { useApp } from '../../state/AppState';
import { Chevron } from '../components/Chevron';
import { HisnBadge } from '../components/HisnBadge';
import { DhikrText } from '../components/DhikrText';
import { useSuras, type SuraSteps } from '../useSuras';
import { Icon } from '../components/Icon';
import { FONTS, MIN_TOUCH, nastaliq } from '../theme';
import { useUi } from '../useUi';
import { HISN_STAR } from './HisnScreen';
import { listSep } from '../../i18n/format';

interface Props {
  id: number;
  onOpen: (id: number) => void;
}

export function HisnChapterScreen({ id, onOpen }: Props) {
  const { settings, updateSettings } = useApp();
  const { t, f, tokens: c, rtl, lang } = useUi();
  // Arabic separates with a comma: « · » reads like the digit zero there.
  const sep = listSep(lang);
  const chapter = HISN[id - 1];
  const title = hisnTitle(chapter, lang);
  // The book in the app's language (Urdu): each dhikr's meaning under it, and its own references.
  const tr = hisnBook(lang)?.[id];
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
    const own = tr?.items[i];
    Share.share({ message: `${z.text}\n\n${own ? `${own.text}\n\n${own.ref || z.ref}` : z.ref}\n— ${t.hisn.source}` }).catch(() => undefined);
  };

  return (
    <View style={styles.root}>
      <View style={styles.head}>
        <HisnBadge label={f.num(id)} size={40} fill={c.accent} stroke={c.accent} ink={c.onAccent} />
        <View style={styles.headText}>
          <Text testID="hisn-arabic-chapter-title" style={[styles.title, { color: c.ink }]}>
            {title}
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
          accessibilityLabel={fav ? t.hisn.favRemove(title) : t.hisn.favAdd(title)}
          accessibilityState={{ selected: fav }}
          onPress={() => updateSettings((s) => ({ ...s, hisnFavorites: toggleFavorite(s.hisnFavorites, id) }))}
          style={[styles.iconBtn, { backgroundColor: c.card }]}
        >
          <Icon name="star" size={24} color={fav ? HISN_STAR : c.muted} fill={fav ? HISN_STAR : 'none'} strokeWidth={1.8} />
        </Pressable>
      </View>

      <ScrollView testID="hisn-chapter" contentContainerStyle={styles.list}>
        {chapter.items.map((z, i) => (
          <Item key={`${id}-${i}`} text={z.text} left={z.count - counts[i]} count={z.count} onCount={() => tap(i)}>
            {(suras, tapItem) => {
          const finished = counts[i] >= z.count;
          const left = z.count - counts[i];
          const own = tr?.items[i];
          return (
            <View testID={`hisn-item-${i}`} style={[styles.card, { backgroundColor: c.card, borderColor: finished ? c.accentSoft : c.line }]}>
              <Pressable accessibilityRole="button" accessibilityLabel={t.hisn.countA11y(f.num(left))} disabled={finished} onPress={tapItem} style={styles.textTap}>
                <DhikrText testID={`hisn-arabic-text-${i}`} text={z.text} size={20} lineHeight={38} style={styles.text} ink={c.ink} accent={c.accent} soft={c.accentSoft} part={suras.at} />
                {own ? <Text testID={`hisn-meaning-${i}`} style={[styles.meaning, { color: c.ink }, nastaliq(lang, 14)]}>{own.text}</Text> : null}
              </Pressable>
              {/* Design أ (15 Dec): the reference, share and count share one line under the dhikr. */}
              <View style={[styles.foot, { borderTopColor: c.line }]}>
                <Text testID={`hisn-arabic-ref-${i}`} style={[styles.ref, { color: c.muted }]}>
                  {own?.ref || z.ref}
                </Text>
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
                    onPress={tapItem}
                    style={[styles.count, { backgroundColor: c.accent }]}
                  >
                    {suras.parts ? (
                      <View testID={`hisn-suras-${i}`} style={styles.suras}>
                        <Text style={[styles.countText, { color: c.onAccent }]}>{z.count > 1 ? `${suras.parts.name}${t.common.comma}${suras.parts.round}` : suras.parts.name}</Text>
                        <View style={styles.bars}>
                          {Array.from({ length: suras.parts.total }, (_, k) => (
                            <View key={k} style={[styles.bar, { backgroundColor: c.onAccent, opacity: k < (suras.at ?? 0) ? 1 : k === suras.at ? 0.65 : 0.28 }]} />
                          ))}
                        </View>
                      </View>
                    ) : (
                      <Text style={[styles.countText, { color: c.onAccent }]}>{t.hisn.tapToCount(f.num(left))}</Text>
                    )}
                  </Pressable>
                )}
              </View>
            </View>
          );
            }}
          </Item>
        ))}
      </ScrollView>

      <View style={[styles.nav, { borderTopColor: c.line }]}>
        {prev ? (
          <Pressable testID="hisn-prev" accessibilityRole="button" accessibilityLabel={t.hisn.prev(hisnTitle(prev, lang))} onPress={() => onOpen(prev.id)} style={[styles.navBtn, { backgroundColor: c.card }]}>
            <Chevron direction={rtl ? 'right' : 'left'} color={c.ink} size={16} />
            <Text testID="hisn-prev-arabic" style={[styles.navText, { color: c.ink }]}>
              {f.num(prev.id)}
              {sep}
              {hisnTitle(prev, lang)}
            </Text>
          </Pressable>
        ) : (
          <View style={styles.navSpacer} />
        )}
        {next ? (
          <Pressable testID="hisn-next" accessibilityRole="button" accessibilityLabel={t.hisn.next(hisnTitle(next, lang))} onPress={() => onOpen(next.id)} style={[styles.navBtn, styles.navEnd, { backgroundColor: c.card }]}>
            <Text testID="hisn-next-arabic" style={[styles.navText, { color: c.ink }]}>
              {f.num(next.id)}
              {sep}
              {hisnTitle(next, lang)}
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

/** A dhikr of the chapter with its own place in its suras, where it is several. */
function Item({ text, left, count, onCount, children }: { text: string; left: number; count: number; onCount: () => void; children: (suras: SuraSteps, tap: () => void) => ReactNode }) {
  const suras = useSuras(0, text, left, count);
  return children(suras, () => {
    if (suras.said()) onCount();
  });
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, paddingTop: 8, paddingBottom: 6 },
  headText: { flex: 1, minWidth: 0, gap: 2 },
  title: { fontFamily: FONTS.bold, fontSize: 18, lineHeight: 27 },
  meta: { fontFamily: FONTS.medium, fontSize: 12 },
  iconBtn: { width: MIN_TOUCH, height: MIN_TOUCH, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  list: { paddingHorizontal: 12, paddingBottom: 12, gap: 8 },
  card: { borderRadius: 16, borderWidth: 1.5, paddingHorizontal: 12, paddingTop: 8, paddingBottom: 6, gap: 4 },
  textTap: { minHeight: MIN_TOUCH, justifyContent: 'center' },
  text: { fontFamily: FONTS.quran, fontSize: 20, lineHeight: 38, textAlign: 'justify', writingDirection: 'rtl' },
  meaning: { fontFamily: FONTS.regular, fontSize: 14, lineHeight: 24, paddingTop: 4 },
  ref: { flex: 1, minWidth: 0, fontFamily: FONTS.regular, fontSize: 12, lineHeight: 18 },
  foot: { flexDirection: 'row', alignItems: 'center', gap: 8, borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 6 },
  small: { width: MIN_TOUCH, height: MIN_TOUCH, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  count: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: MIN_TOUCH, paddingHorizontal: 14, borderRadius: 999 },
  suras: { alignItems: 'center', gap: 3 },
  bars: { flexDirection: 'row', gap: 4 },
  bar: { width: 24, height: 4, borderRadius: 2 },
  countText: { fontFamily: FONTS.bold, fontSize: 13 },
  nav: { flexDirection: 'row', gap: 8, paddingHorizontal: 12, paddingVertical: 4, borderTopWidth: StyleSheet.hairlineWidth },
  navBtn: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: MIN_TOUCH, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 14 },
  navEnd: { justifyContent: 'flex-end' },
  navText: { flexShrink: 1, fontFamily: FONTS.semibold, fontSize: 12, lineHeight: 18 },
  navSpacer: { flex: 1 },
});
