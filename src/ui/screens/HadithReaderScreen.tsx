/**
 * Reading one hadith: the text (the narrator line quieter, the words of the
 * Prophet ﷺ in the accent colour), its grade and narrators, then the
 * explanation, word meanings, benefits and sources, each as the encyclopedia
 * wrote it. In another app language the encyclopedia's translation follows the
 * Arabic, and the explanation, meanings and benefits are its translated ones
 * where it has them (Arabic for any part it has not translated). Star, copy, share and text size sit above the text; previous and
 * next step through the list it was opened from. Opening a hadith makes it
 * «أكمل من حيث توقفت».
 */
import * as Clipboard from 'expo-clipboard';
import { useEffect, useState } from 'react';
import { Linking, Pressable, ScrollView, Share, StyleSheet, Text, View } from 'react-native';
import { categoryPath, textParts } from '../../domain/hadith';
import { toggleFavorite } from '../../domain/hisn';
import { memoOf, NAWAWI_CORE, nawawiEntry, nextMemo, setMemo } from '../../domain/nawawi';
import { useApp } from '../../state/AppState';
import { MemoPill } from '../components/MemoPill';
import { Chevron } from '../components/Chevron';
import { GradeChip, SourceNote, rootLook } from '../components/HadithBits';
import { Icon, type IconName } from '../components/Icon';
import { hadithData, hadithUrl } from '../hadithData';
import { FONTS, MIN_TOUCH, type Tokens, nastaliq } from '../theme';
import { useUi } from '../useUi';
import { isRtl } from '../../domain/types';

const STAR = '#2F6FE0';
const SIZES = [17, 19, 21, 24, 27] as const;
/** Kept while the app is open, so the next hadith opens at the same size. */
let sizeStep = 1;

interface Props {
  id: number;
  list: readonly number[];
  onOpen: (id: number, list: readonly number[]) => void;
}

export function HadithReaderScreen({ id, list, onOpen }: Props) {
  const { settings, updateSettings } = useApp();
  const { t, f, tokens: c, rtl, lang } = useUi();
  const data = hadithData(lang);
  const h = data.index.byId.get(id);
  const x = data.tr?.hadiths[id];
  const [step, setStep] = useState(sizeStep);
  const [copied, setCopied] = useState(false);
  const at = list.indexOf(id);
  const prevId = at > 0 ? list[at - 1] : undefined;
  const nextId = at >= 0 && at < list.length - 1 ? list[at + 1] : undefined;

  useEffect(() => {
    if (settings.hadithLast !== id) updateSettings((s) => ({ ...s, hadithLast: id }));
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!h) return null;
  const fav = settings.hadithFavorites.includes(id);
  const nawawi = nawawiEntry(id);
  const nawawiN = nawawi?.n;
  const memo = memoOf(settings.nawawiMemo, id);
  const size = SIZES[step];
  const setSize = (s: number) => {
    sizeStep = Math.max(0, Math.min(SIZES.length - 1, s));
    setStep(sizeStep);
  };
  const path = h.categories.length ? categoryPath(data.index, h.categories[0]) : [];
  const look = rootLook(path[0]?.id ?? 0);
  const sep = isRtl(lang) ? ' ‹ ' : ' › ';
  // Copy and share carry the text as published, with its narrators, grade and source.
  const trVersion = data.tr ? t.hadith.translationVersion(data.tr.version, data.tr.updated) : undefined;
  const plain = [
    h.text,
    [h.attribution, h.grade].filter(Boolean).join('، '),
    x?.text ? `\n${x.text}` : '',
    x ? [x.attribution, x.grade].filter(Boolean).join(' · ') : '',
    `\n${t.hadith.source} (HadeethEnc.com)${x && trVersion ? ` · ${trVersion}` : ''}`,
  ]
    .filter(Boolean)
    .join('\n');
  const meanings = x?.meanings.length ? x.meanings : h.meanings;
  const hints = x?.hints.length ? x.hints : h.hints;
  const mPrefix = x?.meanings.length ? 'hadith-original-tr' : 'hadith-arabic';
  const hPrefix = x?.hints.length ? 'hadith-original-tr' : 'hadith-arabic';
  const copy = () => {
    Clipboard.setStringAsync(plain)
      .then(() => {
        setCopied(true);
        setTimeout(() => setCopied(false), 1600);
      })
      .catch(() => undefined);
  };

  const action = (icon: IconName, label: string, onPress: () => void, testID: string, active = false, disabled = false) => (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: active, disabled }}
      disabled={disabled}
      onPress={onPress}
      style={[styles.action, { backgroundColor: c.bg, opacity: disabled ? 0.4 : 1 }]}
    >
      <Icon name={icon} size={21} color={active ? STAR : c.ink} fill={active && icon === 'star' ? STAR : 'none'} strokeWidth={1.9} />
    </Pressable>
  );

  return (
    <View style={styles.root}>
      {/* A new key per hadith starts it at the top. */}
      <ScrollView key={id} testID="hadith-reader" contentContainerStyle={styles.body}>
        {path.length ? (
          <View style={styles.pathRow}>
            <Icon name={look.icon} size={16} color={look.tint} strokeWidth={2.1} />
            <Text testID="hadith-arabic-reader-path" style={[styles.path, { color: c.muted }]}>
              {path.map((p) => p.title).join(sep)}
            </Text>
          </View>
        ) : null}

        <View style={[styles.card, { backgroundColor: c.card, borderColor: c.line }]}>
          <View style={styles.actions}>
            {action('star', fav ? t.hadith.favRemove : t.hadith.favAdd, () => updateSettings((s) => ({ ...s, hadithFavorites: toggleFavorite(s.hadithFavorites, id) })), 'hadith-star', fav)}
            {action('copy', copied ? t.hadith.copied : t.hadith.copy, copy, 'hadith-copy', copied)}
            {action('share', t.hadith.share, () => Share.share({ message: plain }).catch(() => undefined), 'hadith-share')}
            <View style={styles.flex} />
            {action('textSmaller', t.hadith.smaller, () => setSize(step - 1), 'hadith-smaller', false, step === 0)}
            {action('textLarger', t.hadith.larger, () => setSize(step + 1), 'hadith-larger', false, step === SIZES.length - 1)}
          </View>
          {copied ? <Text style={[styles.copied, { color: c.accent }]}>{t.hadith.copied}</Text> : null}
          {nawawiN !== undefined ? (
            <View testID="hadith-nawawi-memo" style={styles.memoRow}>
              {/* 43–50 are Ibn Rajab's additions, never labelled as an-Nawawi's (Islamic review, 14 Dec). */}
              <Text testID="hadith-nawawi-number" style={[styles.memoLabel, { color: c.muted }]}>
                {nawawiN > NAWAWI_CORE ? t.nawawi.extraNumber(f.num(nawawiN)) : t.nawawi.number(f.num(nawawiN))}
              </Text>
              <MemoPill
                testID="hadith-memo"
                state={memo}
                c={c}
                label={t.nawawi.states[memo ?? 'none']}
                a11y={t.nawawi.memoA11y(f.num(nawawiN), t.nawawi.states[memo ?? 'none'])}
                onPress={() => updateSettings((s) => ({ ...s, nawawiMemo: setMemo(s.nawawiMemo, id, nextMemo(memoOf(s.nawawiMemo, id))) }))}
              />
            </View>
          ) : null}
          {nawawi?.other ? (
            <Text testID="hadith-nawawi-other" style={[styles.memoNote, { color: c.muted }]}>
              {nawawiN !== undefined && nawawiN > NAWAWI_CORE ? t.nawawi.otherSourceRajab : t.nawawi.otherSource}
            </Text>
          ) : null}
          <Text testID="hadith-arabic-text" style={[styles.text, { color: c.ink, fontSize: size, lineHeight: Math.round(size * 1.9) }]}>
            {textParts(h).map((p, i) => (
              <Text key={i} style={p.intro ? { color: c.muted } : p.quote ? { color: c.accent } : undefined}>
                {p.text}
              </Text>
            ))}
          </Text>
          <View style={[styles.gradeRow, { borderTopColor: c.line }]}>
            <GradeChip testID="hadith-arabic-grade" grade={h.grade} c={c} label={t.hadith.gradeA11y(h.grade)} />
            {h.attribution ? (
              <Text testID="hadith-arabic-attribution" style={[styles.attr, { color: c.muted }]}>
                {h.attribution}
              </Text>
            ) : null}
          </View>
        </View>

        {x?.text ? (
          <Section c={c} icon="globe" title={t.hadith.translation} testID="hadith-translation">
            <Text testID="hadith-original-tr-text" style={[styles.trText, { color: c.ink }, nastaliq(lang, 16)]}>
              {x.text}
            </Text>
            {x.attribution || x.grade ? (
              <Text testID="hadith-original-tr-attribution" style={[styles.attr, { color: c.muted }]}>
                {[x.grade, x.attribution].filter(Boolean).join(' · ')}
              </Text>
            ) : null}
          </Section>
        ) : lang !== 'ar' ? (
          <View testID="hadith-no-translation" style={[styles.note, { backgroundColor: c.accentSoft }]}>
            <Icon name="globe" size={16} color={c.accent} />
            <Text style={[styles.noteText, { color: c.ink }]}>{t.hadith.noTranslation}</Text>
          </View>
        ) : null}

        {x?.explanation || h.explanation ? (
          <Section c={c} icon="hadith" title={t.hadith.explanation} testID="hadith-explanation">
            {x?.explanation ? (
              <Text testID="hadith-original-tr-explanation" style={[styles.proseTr, { color: c.ink }, nastaliq(lang)]}>
                {x.explanation}
              </Text>
            ) : (
              <Text testID="hadith-arabic-explanation" style={[styles.prose, { color: c.ink }]}>
                {h.explanation}
              </Text>
            )}
          </Section>
        ) : null}

        {meanings.length ? (
          <Section c={c} icon="search" title={t.hadith.meanings} testID="hadith-meanings">
            {meanings.map((m, i) => (
              <View key={i} style={[styles.meaning, i > 0 && { borderTopColor: c.line, borderTopWidth: StyleSheet.hairlineWidth }]}>
                <Text testID={`${mPrefix}-word-${i}`} style={[styles.word, { color: c.accent }]}>
                  {m.word}
                </Text>
                {m.meaning ? (
                  <Text testID={`${mPrefix}-meaning-${i}`} style={[x?.meanings.length ? styles.proseTr : styles.prose, { color: c.ink }, x?.meanings.length ? nastaliq(lang) : null]}>
                    {m.meaning}
                  </Text>
                ) : null}
              </View>
            ))}
          </Section>
        ) : null}

        {hints.length ? (
          <Section c={c} icon="check" title={t.hadith.benefits} testID="hadith-benefits">
            {hints.map((b, i) => (
              <View key={i} style={styles.benefit}>
                <View style={[styles.dot, { backgroundColor: c.accentSoft }]}>
                  <Text style={[styles.dotText, { color: c.accent }]}>{f.num(i + 1)}</Text>
                </View>
                <Text testID={`${hPrefix}-benefit-${i}`} style={[x?.hints.length ? styles.proseTr : styles.prose, styles.flex, { color: c.ink }, x?.hints.length ? nastaliq(lang) : null]}>
                  {b}
                </Text>
              </View>
            ))}
          </Section>
        ) : null}

        {h.reference ? (
          <Section c={c} icon="bookmark" title={t.hadith.reference} testID="hadith-reference">
            <Text testID="hadith-arabic-reference" style={[styles.ref, { color: c.muted }]}>
              {h.reference}
            </Text>
          </Section>
        ) : null}

        <SourceNote c={c} source={t.hadith.source} version={t.hadith.version(data.meta.version, data.meta.updated)} translation={x ? trVersion : undefined} terms={t.hadith.terms} />
        <Pressable testID="hadith-link" accessibilityRole="link" onPress={() => Linking.openURL(hadithUrl(id, lang, !!x)).catch(() => undefined)} style={styles.link}>
          <Icon name="link" size={16} color={c.accent} />
          <Text style={[styles.linkText, { color: c.accent }]}>{t.hadith.sourceLink}</Text>
        </Pressable>
      </ScrollView>

      {list.length > 1 ? (
        <View style={[styles.nav, { borderTopColor: c.line }]}>
          <Pressable
            testID="hadith-prev"
            accessibilityRole="button"
            accessibilityLabel={t.hadith.prev}
            accessibilityState={{ disabled: prevId === undefined }}
            disabled={prevId === undefined}
            onPress={() => prevId !== undefined && onOpen(prevId, list)}
            style={[styles.navBtn, { backgroundColor: c.card, opacity: prevId === undefined ? 0.4 : 1 }]}
          >
            <Chevron direction={rtl ? 'right' : 'left'} color={c.ink} size={16} />
            <Text style={[styles.navText, { color: c.ink }]}>{t.hadith.prev}</Text>
          </Pressable>
          <Text testID="hadith-position" style={[styles.position, { color: c.muted }]}>
            {t.hadith.position(f.num(at + 1), f.num(list.length))}
          </Text>
          <Pressable
            testID="hadith-next"
            accessibilityRole="button"
            accessibilityLabel={t.hadith.next}
            accessibilityState={{ disabled: nextId === undefined }}
            disabled={nextId === undefined}
            onPress={() => nextId !== undefined && onOpen(nextId, list)}
            style={[styles.navBtn, styles.navEnd, { backgroundColor: c.card, opacity: nextId === undefined ? 0.4 : 1 }]}
          >
            <Text style={[styles.navText, { color: c.ink }]}>{t.hadith.next}</Text>
            <Chevron direction={rtl ? 'left' : 'right'} color={c.ink} size={16} />
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}

function Section({ c, icon, title, testID, children }: { c: Tokens; icon: IconName; title: string; testID: string; children: React.ReactNode }) {
  return (
    <View testID={testID} style={[styles.card, { backgroundColor: c.card, borderColor: c.line }]}>
      <View style={styles.sectionHead}>
        <View style={[styles.sectionIcon, { backgroundColor: c.accentSoft }]}>
          <Icon name={icon} size={16} color={c.accent} strokeWidth={2.2} />
        </View>
        <Text style={[styles.sectionTitle, { color: c.ink }]}>{title}</Text>
      </View>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  memoRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 },
  memoNote: { fontFamily: FONTS.regular, fontSize: 12, lineHeight: 19 },
  // Wide enough that the memorisation button moves under it before the label breaks up.
  memoLabel: { flex: 1, minWidth: 180, fontFamily: FONTS.semibold, fontSize: 13, lineHeight: 20 },
  root: { flex: 1 },
  flex: { flex: 1 },
  body: { paddingHorizontal: 16, paddingTop: 8, paddingBottom: 20, gap: 12 },
  pathRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  path: { flex: 1, fontFamily: FONTS.medium, fontSize: 12, lineHeight: 18 },
  card: { borderRadius: 20, borderWidth: 1, padding: 14, gap: 10 },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  action: { width: MIN_TOUCH, height: MIN_TOUCH, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  copied: { fontFamily: FONTS.semibold, fontSize: 12 },
  text: { fontFamily: FONTS.quran, textAlign: 'justify', writingDirection: 'rtl' },
  gradeRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8, borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 10 },
  attr: { flexShrink: 1, fontFamily: FONTS.semibold, fontSize: 13, lineHeight: 20 },
  sectionHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  sectionIcon: { width: 28, height: 28, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  sectionTitle: { fontFamily: FONTS.bold, fontSize: 15, lineHeight: 24 },
  prose: { fontFamily: FONTS.regular, fontSize: 15, lineHeight: 27, writingDirection: 'rtl' },
  proseTr: { fontFamily: FONTS.regular, fontSize: 15, lineHeight: 24 },
  trText: { fontFamily: FONTS.medium, fontSize: 16, lineHeight: 26 },
  note: { flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 14, paddingHorizontal: 12, paddingVertical: 10 },
  noteText: { flex: 1, fontFamily: FONTS.medium, fontSize: 13, lineHeight: 20 },
  meaning: { gap: 2, paddingTop: 6 },
  word: { fontFamily: FONTS.bold, fontSize: 15, lineHeight: 24 },
  benefit: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  dot: { width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center', marginTop: 2 },
  dotText: { fontFamily: FONTS.bold, fontSize: 12 },
  ref: { fontFamily: FONTS.regular, fontSize: 13, lineHeight: 22, writingDirection: 'rtl' },
  link: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: MIN_TOUCH, alignSelf: 'flex-start' },
  linkText: { fontFamily: FONTS.semibold, fontSize: 13 },
  nav: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, paddingVertical: 8, borderTopWidth: StyleSheet.hairlineWidth },
  navBtn: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: MIN_TOUCH, paddingHorizontal: 10, borderRadius: 14 },
  navEnd: { justifyContent: 'flex-end' },
  navText: { flexShrink: 1, fontFamily: FONTS.semibold, fontSize: 13 },
  position: { fontFamily: FONTS.medium, fontSize: 12, minWidth: 56, textAlign: 'center' },
});
