/**
 * Reading a portion of the Quran in the Uthmani script (Tanzil text, word for
 * word, Amiri font): continuous text by page, sura headers with the basmala,
 * juz starts, and the ayah number after each ayah. Night mode and large text
 * sit in the header. Tapping an ayah opens its sheet (tafsir, mark, note).
 * The last ayah on screen is saved as the plan's bookmark, and the end of a
 * wird portion offers «قرأت ورد اليوم».
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { JUZ_STARTS, SURAS } from '../../data/quranMeta';
import { applyRead, hizbOf, juzOf, type Portion } from '../../domain/wird';
import type { AyahText } from '../../services/quranText';
import { useApp } from '../../state/AppState';
import { AyahSheet } from '../components/AyahSheet';
import { Chevron } from '../components/Chevron';
import { Icon } from '../components/Icon';
import { ARABIC_TEXT, ayahMark, refLabel, suraName } from '../quranUi';
import { FONTS, MIN_TOUCH, RADIUS } from '../theme';
import { useUi } from '../useUi';

/** Night reading: warm light text on near-black, whatever the app theme. */
const NIGHT = { bg: '#111412', ink: '#E9E3D1', muted: '#8E958C', line: '#2A302C', hl: 'rgba(233, 195, 90, 0.18)', accent: '#E0C068' };

interface Segment {
  key: string;
  rows: AyahText[];
  page: number;
  suraStart: number | null;
  juzStart: number | null;
  pageEnd: boolean;
}

/** Runs of ayahs on one page and in one sura, split where a juz starts. */
export function segmentsOf(rows: readonly AyahText[]): Segment[] {
  const out: Segment[] = [];
  rows.forEach((r, i) => {
    const prev = out[out.length - 1];
    const juz = JUZ_STARTS.indexOf(r.g);
    const split = !prev || prev.page !== r.page || prev.rows[0].sura !== r.sura || r.aya === 1 || juz > 0;
    if (split) out.push({ key: `s${r.g}`, rows: [r], page: r.page, suraStart: r.aya === 1 ? r.sura : null, juzStart: juz > 0 ? juz + 1 : null, pageEnd: false });
    else prev.rows.push(r);
    const next = rows[i + 1];
    if (!next || next.page !== r.page) out[out.length - 1].pageEnd = true;
  });
  return out;
}

interface Props {
  ayahs: readonly number[];
  /** The wird portion these ayahs are, to mark it read at the end. */
  portion?: Portion;
  /** Ayah to start at. */
  at?: number;
  onBack: () => void;
}

export function QuranReaderScreen({ ayahs, portion, at, onBack }: Props) {
  const { settings, updateSettings, quran, wirdDayNow } = useApp();
  const { t, tokens, rtl, lang } = useUi();
  const [rows, setRows] = useState<AyahText[] | null>(null);
  const [night, setNight] = useState(tokens.mode === 'dark');
  const [open, setOpen] = useState<AyahText | null>(null);
  const [top, setTop] = useState<AyahText | null>(null);
  const list = useRef<FlatList<Segment>>(null);
  const large = settings.wird.large;
  const plan = settings.wird.plan;
  const c = night ? { ...tokens, bg: NIGHT.bg, card: NIGHT.bg, ink: NIGHT.ink, muted: NIGHT.muted, line: NIGHT.line, accent: NIGHT.accent } : tokens;
  const hl = night ? NIGHT.hl : tokens.accentSoft;
  const size = large ? 27 : 22;

  useEffect(() => {
    let live = true;
    quran
      .ayahs(ayahs)
      .then((r) => live && setRows(r))
      .catch(() => live && setRows([]));
    return () => {
      live = false;
    };
  }, [ayahs, quran]);

  const segments = useMemo(() => segmentsOf(rows ?? []), [rows]);
  const startIndex = useMemo(() => (at === undefined ? 0 : Math.max(0, segments.findIndex((s) => s.rows.some((r) => r.g === at)))), [segments, at]);
  // The bookmark is written when the reader closes, not on every scroll: each settings
  // change re-plans the notifications.
  const lastSeen = useRef<number | null>(null);
  useEffect(
    () => () => {
      const g = lastSeen.current;
      if (g === null) return;
      updateSettings((s) => (s.wird.plan && s.wird.plan.bookmark !== g ? { ...s, wird: { ...s.wird, plan: { ...s.wird.plan, bookmark: g } } } : s));
    },
    [], // eslint-disable-line react-hooks/exhaustive-deps
  );

  const onViewable = useRef(({ viewableItems }: { viewableItems: { item: Segment; isViewable: boolean }[] }) => {
    const first = viewableItems.find((v) => v.isViewable)?.item;
    if (!first) return;
    setTop(first.rows[0]);
    lastSeen.current = first.rows[0].g;
  }).current;
  const viewConfig = useRef({ itemVisiblePercentThreshold: 30 }).current;

  const done = !!portion && !!plan && plan.read >= portion.to;
  const markRead = () => {
    if (!portion) return;
    const day = wirdDayNow();
    lastSeen.current = null; // applyRead moves the bookmark to the end of the portion
    updateSettings((s) => ({ ...s, wird: applyRead(s.wird, portion, day) }));
    onBack();
  };

  const head = top ?? rows?.[0] ?? null;
  const marks = useMemo(() => new Set(settings.quranMarks), [settings.quranMarks]);
  const notes = useMemo(() => new Set(settings.quranNotes.map((n) => n.g)), [settings.quranNotes]);

  const renderItem = useCallback(
    ({ item }: { item: Segment }) => (
      <View testID={`quran-seg-${item.rows[0].g}`}>
        {item.juzStart ? (
          <Text style={[styles.juz, { color: c.accent, borderColor: c.line }]}>{t.wird.reader.juzStart(item.juzStart)}</Text>
        ) : null}
        {item.suraStart ? (
          <View style={[styles.suraHead, { borderColor: c.accent }]}>
            <Text style={[styles.suraName, { color: c.ink }]}>{`سورة ${SURAS[item.suraStart - 1].name}`}</Text>
            {item.rows[0].bismillah ? <Text style={[styles.basmala, ARABIC_TEXT, { color: c.ink, textAlign: 'center' }]}>{item.rows[0].bismillah}</Text> : null}
          </View>
        ) : null}
        <Text accessibilityLanguage="ar" style={[styles.text, ARABIC_TEXT, { color: c.ink, fontSize: size, lineHeight: Math.round(size * 2.05) }]}>
          {item.rows.map((r) => {
            const lit = marks.has(r.g) || open?.g === r.g;
            return (
              <Text
                key={r.g}
                testID={`ayah-${r.g}`}
                onPress={() => setOpen(r)}
                accessibilityLabel={t.wird.sheet.title(suraName(r.sura, lang), r.aya)}
                style={lit ? { backgroundColor: hl } : undefined}
              >
                {r.text}
                <Text style={{ color: c.accent }}>{` ${ayahMark(r.aya)}${notes.has(r.g) ? '‏•' : ''} `}</Text>
              </Text>
            );
          })}
        </Text>
        {item.pageEnd ? <Text style={[styles.pageNo, { color: c.muted, borderColor: c.line }]}>{t.wird.reader.page(item.page)}</Text> : null}
      </View>
    ),
    [c.accent, c.ink, c.line, c.muted, hl, size, marks, notes, open, t, lang],
  );

  const btn = [styles.hBtn, { backgroundColor: night ? NIGHT.line : tokens.card }];
  return (
    <View testID="quran-reader" style={[styles.root, { backgroundColor: c.bg }]}>
      <View style={styles.header}>
        <Pressable testID="reader-back" accessibilityRole="button" accessibilityLabel={t.common.back} onPress={onBack} style={btn}>
          <Chevron direction={rtl ? 'right' : 'left'} color={c.ink} />
        </Pressable>
        <View style={styles.headText}>
          <Text testID="reader-sura" numberOfLines={1} style={[styles.hTitle, { color: c.ink }]}>
            {head ? (lang === 'ar' ? `سورة ${suraName(head.sura, lang)}` : suraName(head.sura, lang)) : t.wird.title}
          </Text>
          {head ? (
            <Text numberOfLines={2} style={[styles.hSub, { color: c.muted }]}>
              {[t.wird.juzChip(juzOf(head.g)), t.wird.hizb(hizbOf(head.g)), t.wird.reader.page(head.page)].join(lang === 'ar' ? '، ' : ' · ')}
            </Text>
          ) : null}
        </View>
        <Pressable testID="reader-large" accessibilityRole="switch" accessibilityState={{ checked: large }} accessibilityLabel={t.wird.reader.large} onPress={() => updateSettings((s) => ({ ...s, wird: { ...s.wird, large: !s.wird.large } }))} style={[btn, large && { backgroundColor: hl }]}>
          <Text style={[styles.aa, { color: c.ink }]}>أ</Text>
          <Text style={[styles.aaBig, { color: c.ink }]}>أ</Text>
        </Pressable>
        <Pressable testID="reader-night" accessibilityRole="switch" accessibilityState={{ checked: night }} accessibilityLabel={t.wird.reader.night} onPress={() => setNight((v) => !v)} style={[btn, night && { backgroundColor: hl }]}>
          <Icon name={night ? 'sun' : 'moon'} size={19} color={c.ink} />
        </Pressable>
      </View>

      {rows === null ? (
        <View style={styles.center}>
          <ActivityIndicator color={c.accent} accessibilityLabel={t.wird.reader.loading} />
        </View>
      ) : (
        <FlatList
          ref={list}
          testID="quran-list"
          data={segments}
          keyExtractor={(s) => s.key}
          renderItem={renderItem}
          initialScrollIndex={startIndex > 0 ? startIndex : undefined}
          onScrollToIndexFailed={(e) => setTimeout(() => list.current?.scrollToIndex({ index: e.index, animated: false }), 120)}
          onViewableItemsChanged={onViewable}
          viewabilityConfig={viewConfig}
          contentContainerStyle={styles.body}
          initialNumToRender={6}
          windowSize={9}
          ListHeaderComponent={<Text style={[styles.hint, { color: c.muted }]}>{t.wird.reader.tapHint}</Text>}
          ListFooterComponent={
            <View style={styles.footer}>
              {portion ? (
                done ? (
                  <View style={[styles.doneRow, { backgroundColor: hl }]}>
                    <Icon name="check" size={18} color={c.accent} strokeWidth={2.4} />
                    <Text style={[styles.doneText, { color: c.accent }]}>{t.wird.doneToday}</Text>
                  </View>
                ) : (
                  <Pressable testID="reader-mark-read" accessibilityRole="button" onPress={markRead} style={[styles.markBtn, { backgroundColor: c.accent }]}>
                    <Text style={[styles.markText, { color: night ? NIGHT.bg : tokens.onAccent }]}>{t.wird.markRead}</Text>
                  </Pressable>
                )
              ) : null}
              {plan?.bookmark !== null && plan?.bookmark !== undefined ? <Text style={[styles.hint, { color: c.muted }]}>{t.wird.reader.last(refLabel(plan.bookmark, t, lang))}</Text> : null}
              <Text style={[styles.source, { color: c.muted }]}>{t.wird.reader.source}</Text>
            </View>
          }
        />
      )}
      <AyahSheet ayah={open} onClose={() => setOpen(null)} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 14, paddingTop: 6, paddingBottom: 6 },
  hBtn: { minWidth: MIN_TOUCH, height: MIN_TOUCH, borderRadius: RADIUS.control, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 1, paddingHorizontal: 6 },
  headText: { flex: 1, gap: 1 },
  hTitle: { fontFamily: FONTS.bold, fontSize: 18 },
  hSub: { fontFamily: FONTS.regular, fontSize: 12 },
  aa: { fontFamily: FONTS.semibold, fontSize: 13 },
  aaBig: { fontFamily: FONTS.semibold, fontSize: 19 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  body: { paddingHorizontal: 18, paddingBottom: 40 },
  hint: { fontFamily: FONTS.regular, fontSize: 12, textAlign: 'center', paddingVertical: 8 },
  juz: { fontFamily: FONTS.semibold, fontSize: 13, textAlign: 'center', borderTopWidth: 1, borderBottomWidth: 1, paddingVertical: 6, marginVertical: 10 },
  suraHead: { borderWidth: 1.5, borderRadius: 16, paddingVertical: 10, paddingHorizontal: 12, marginVertical: 12, alignItems: 'center', gap: 6 },
  suraName: { fontFamily: FONTS.quranBold, fontSize: 22, textAlign: 'center' },
  basmala: { fontFamily: FONTS.quran, fontSize: 21, lineHeight: 40 },
  text: { fontFamily: FONTS.quran },
  pageNo: { fontFamily: FONTS.medium, fontSize: 12, textAlign: 'center', borderBottomWidth: 1, paddingVertical: 8, marginBottom: 10 },
  footer: { gap: 10, paddingTop: 16 },
  doneRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderRadius: RADIUS.control, padding: 12 },
  doneText: { fontFamily: FONTS.semibold, fontSize: 14.5 },
  markBtn: { minHeight: MIN_TOUCH + 6, borderRadius: RADIUS.control, alignItems: 'center', justifyContent: 'center' },
  markText: { fontFamily: FONTS.bold, fontSize: 15.5 },
  source: { fontFamily: FONTS.regular, fontSize: 11.5, textAlign: 'center' },
});

