/**
 * «اختيار آية محددة» (Mohamed, 2 Dec; design boards 24–25): opened from a sura's row.
 * At the top a search by ayah number or a word, each match with where it lies (juz,
 * hizb, quarter, page) and a button to open it. Below, the sura's ajza (one open at a
 * time), each with its ahzab and their four quarters, and the ayah each starts at. A
 * tap on a juz, hizb or quarter opens the mushaf at its first ayah in the sura.
 */
import { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SURAS } from '../../data/quranMeta';
import { ayahByNumber, ayahPlace, foldArabic, suraDivisions, type AyahPlace } from '../../domain/ayahPick';
import { useApp } from '../../state/AppState';
import { ARABIC_TEXT, suraName } from '../quranUi';
import { FONTS, MIN_TOUCH, RADIUS } from '../theme';
import { useUi } from '../useUi';
import { BottomSheet } from './BottomSheet';
import { Icon } from './Icon';
import { isRtl } from '../../domain/types';

interface Props {
  /** 0-based sura index, or null when closed. */
  readonly sura: number | null;
  readonly onOpen: (g: number) => void;
  readonly onClose: () => void;
}

/** At most this many word matches are listed; the rest are counted. */
const MAX_HITS = 12;

export function AyahPickSheet({ sura, onOpen, onClose }: Props) {
  const { t, lang, tokens: c } = useUi();
  const { quran } = useApp();
  const rtl = isRtl(lang);
  const [query, setQuery] = useState('');
  const [openJuz, setOpenJuz] = useState<number | null>(null);
  // The sura's text, loaded the first time a word is searched.
  const [texts, setTexts] = useState<{ g: number; text: string; folded: string }[] | null>(null);

  useEffect(() => {
    setQuery('');
    setTexts(null);
    setOpenJuz(sura === null ? null : (suraDivisions(sura)[0]?.juz ?? null));
  }, [sura]);

  const divisions = useMemo(() => (sura === null ? [] : suraDivisions(sura)), [sura]);
  const name = sura === null ? '' : suraName(sura + 1, lang);
  const byNumber = sura === null ? null : ayahByNumber(sura, query);
  const word = foldArabic(query);
  const wantsText = sura !== null && byNumber === null && word.length >= 2;

  useEffect(() => {
    if (!wantsText || texts || sura === null) return;
    let live = true;
    const s = SURAS[sura];
    quran
      .ayahs(Array.from({ length: s.ayas }, (_, i) => s.start + i))
      .then((rows) => {
        if (live) setTexts(rows.map((r) => ({ g: r.g, text: r.text, folded: foldArabic(r.text) })));
      })
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [wantsText, texts, sura, quran]);

  const hits: AyahPlace[] = byNumber !== null ? [ayahPlace(byNumber)] : wantsText && texts ? texts.filter((x) => x.folded.includes(word)).map((x) => ayahPlace(x.g)) : [];
  const showHits = byNumber !== null || (wantsText && texts !== null);
  const textOf = (g: number) => texts?.find((x) => x.g === g)?.text;
  // A found ayah opens its juz below, with its quarter marked.
  const hitQuarter = hits.length === 1 ? hits[0].quarter : null;
  useEffect(() => {
    if (hits.length === 1) setOpenJuz(hits[0].juz);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hits.length === 1 ? hits[0].g : null]);

  const open = (g: number) => {
    onClose();
    onOpen(g);
  };
  const chip = (text: string) => (
    <View key={text} style={[styles.chip, { backgroundColor: c.accentSoft }]}>
      <Text style={[styles.chipText, { color: c.ink }]}>{text}</Text>
    </View>
  );

  return (
    <BottomSheet visible={sura !== null} onClose={onClose} background={c.bg} rtl={rtl} maxHeight="92%" testID="ayah-pick">
      <View style={styles.head}>
        <Text accessibilityRole="header" numberOfLines={1} style={[styles.title, { color: c.ink }]}>
          {isRtl(lang) ? t.quran.suraName(name) : name}
        </Text>
        <Text style={[styles.count, { color: c.muted }]}>{sura === null ? '' : t.quran.ayatCount(SURAS[sura].ayas)}</Text>
      </View>
      <View style={[styles.search, { backgroundColor: c.card, borderColor: query ? c.accent : c.line }]}>
        <Icon name="search" size={18} color={c.muted} />
        <TextInput
          testID="ayah-pick-search"
          value={query}
          onChangeText={setQuery}
          placeholder={t.quran.pick.search}
          placeholderTextColor={c.muted}
          style={[styles.input, { color: c.ink }]}
          returnKeyType="search"
        />
      </View>
      <ScrollView style={styles.scroll} contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
        {showHits ? (
          hits.length === 0 ? (
            <Text testID="ayah-pick-none" style={[styles.none, { color: c.muted }]}>
              {t.quran.pick.noMatch}
            </Text>
          ) : (
            <>
              {hits.slice(0, MAX_HITS).map((h) => (
                <View key={h.g} testID={`ayah-pick-hit-${h.g}`} style={[styles.hit, { backgroundColor: c.card, borderColor: c.accent }]}>
                  <Text style={[styles.hitTitle, { color: c.ink }]}>{t.quran.pick.ref(suraName(h.sura + 1, lang), h.aya)}</Text>
                  {textOf(h.g) ? (
                    <Text numberOfLines={2} style={[styles.hitText, ARABIC_TEXT, { color: c.muted }]}>
                      {textOf(h.g)}
                    </Text>
                  ) : null}
                  <View style={styles.chips}>{[t.quran.juzName(h.juz), t.quran.pick.hizb(h.hizb), t.quran.pick.rub(h.rub), t.quran.pick.page(h.page)].map(chip)}</View>
                  <Pressable testID={`ayah-pick-open-${h.g}`} accessibilityRole="button" onPress={() => open(h.g)} style={[styles.openBtn, { backgroundColor: c.accent }]}>
                    <Text style={[styles.openText, { color: c.onAccent }]}>{t.quran.pick.openAyah}</Text>
                  </Pressable>
                </View>
              ))}
              {hits.length > MAX_HITS ? <Text style={[styles.none, { color: c.muted }]}>{t.quran.pick.more(hits.length - MAX_HITS)}</Text> : null}
            </>
          )
        ) : null}

        {divisions.map((j) => {
          const isOpen = openJuz === j.juz;
          const juzLabel = t.quran.juzName(j.juz);
          return (
            <View key={j.juz} testID={`ayah-pick-juz-${j.juz}`} style={[styles.juz, { backgroundColor: c.card, borderColor: c.line }]}>
              <View style={styles.juzHead}>
                <Pressable
                  testID={`ayah-pick-juz-toggle-${j.juz}`}
                  accessibilityRole="button"
                  accessibilityState={{ expanded: isOpen }}
                  accessibilityLabel={isOpen ? t.quran.pick.collapse(juzLabel) : t.quran.pick.expand(juzLabel)}
                  onPress={() => setOpenJuz(isOpen ? null : j.juz)}
                  style={styles.juzToggle}
                >
                  <Icon name={isOpen ? 'up' : 'down'} size={18} color={c.muted} />
                  <View style={styles.flex}>
                    <Text style={[styles.juzTitle, { color: c.ink }]}>{juzLabel}</Text>
                    <Text style={[styles.sub, { color: c.muted }]}>{t.quran.pick.from(j.aya)}</Text>
                  </View>
                </Pressable>
                <Pressable testID={`ayah-pick-open-juz-${j.juz}`} accessibilityRole="button" onPress={() => open(j.g)} style={styles.link}>
                  <Text style={[styles.linkText, { color: c.accent }]}>{t.quran.pick.openJuz}</Text>
                </Pressable>
              </View>
              {isOpen
                ? j.hizbs.map((h) => (
                    <View key={h.hizb} style={[styles.hizb, { borderTopColor: c.line }]}>
                      <View style={styles.hizbHead}>
                        <Text style={[styles.hizbTitle, { color: c.ink }]}>{t.quran.pick.hizb(h.hizb)}</Text>
                        <Pressable testID={`ayah-pick-open-hizb-${h.hizb}`} accessibilityRole="button" onPress={() => open(h.g)} style={styles.link}>
                          <Text style={[styles.linkText, { color: c.accent }]}>{t.quran.pick.openHizb}</Text>
                        </Pressable>
                      </View>
                      <View style={styles.rubs}>
                        {h.rubs.map((r) => {
                          const hit = r.quarter === hitQuarter;
                          return (
                            <Pressable
                              key={r.quarter}
                              testID={`ayah-pick-rub-${r.quarter}`}
                              accessibilityRole="button"
                              accessibilityState={{ selected: hit }}
                              onPress={() => open(r.g)}
                              style={[styles.rub, { backgroundColor: hit ? c.accentSoft : c.bg, borderColor: hit ? c.accent : c.line }]}
                            >
                              <Text numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.8} style={[styles.rubTitle, { color: c.ink }]}>
                                {t.quran.pick.rub(r.rub)}
                              </Text>
                              <Text numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.8} style={[styles.rubSub, { color: c.muted }]}>
                                {t.quran.pick.rubSub(r.aya, r.page)}
                              </Text>
                            </Pressable>
                          );
                        })}
                      </View>
                    </View>
                  ))
                : null}
            </View>
          );
        })}
      </ScrollView>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  title: { flex: 1, fontFamily: FONTS.bold, fontSize: 18, textAlign: 'justify', writingDirection: 'auto' },
  count: { fontFamily: FONTS.regular, fontSize: 13 },
  search: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 48, borderRadius: RADIUS.control, borderWidth: 1.5, paddingHorizontal: 12 },
  input: { flex: 1, minWidth: 0, minHeight: MIN_TOUCH, fontFamily: FONTS.medium, fontSize: 16, paddingVertical: 8 },
  scroll: { flexShrink: 1 },
  body: { gap: 10, paddingBottom: 4 },
  none: { fontFamily: FONTS.regular, fontSize: 14, textAlign: 'justify', writingDirection: 'auto', paddingVertical: 4 },
  hit: { borderRadius: 18, borderWidth: 1.5, padding: 12, gap: 8 },
  hitTitle: { fontFamily: FONTS.bold, fontSize: 15 },
  hitText: { fontSize: 17 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: { borderRadius: 10, paddingHorizontal: 10, paddingVertical: 4 },
  chipText: { fontFamily: FONTS.bold, fontSize: 12.5 },
  openBtn: { minHeight: MIN_TOUCH, borderRadius: RADIUS.control, alignItems: 'center', justifyContent: 'center' },
  openText: { fontFamily: FONTS.bold, fontSize: 15 },
  juz: { borderRadius: 18, borderWidth: 1.5, paddingHorizontal: 12, paddingBottom: 6 },
  juzHead: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  juzToggle: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 56 },
  flex: { flex: 1 },
  juzTitle: { fontFamily: FONTS.bold, fontSize: 15.5 },
  sub: { fontFamily: FONTS.regular, fontSize: 12 },
  link: { minHeight: MIN_TOUCH, justifyContent: 'center', paddingHorizontal: 6 },
  linkText: { fontFamily: FONTS.bold, fontSize: 13 },
  hizb: { borderTopWidth: 1, paddingTop: 2, paddingBottom: 8 },
  hizbHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  hizbTitle: { fontFamily: FONTS.bold, fontSize: 14 },
  rubs: { flexDirection: 'row', gap: 6 },
  rub: { flex: 1, minWidth: 0, minHeight: 58, borderRadius: 12, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 3, paddingVertical: 6, gap: 2 },
  rubTitle: { fontFamily: FONTS.bold, fontSize: 12, lineHeight: 16, textAlign: 'center' },
  rubSub: { fontFamily: FONTS.regular, fontSize: 11.5, lineHeight: 15, textAlign: 'center' },
});
