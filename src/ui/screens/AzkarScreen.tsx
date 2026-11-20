/**
 * Azkar reader: one zikr at a time, a tap counter, the reward of each zikr,
 * and medallions that light up when done. The sapphire filter shows only the
 * essential azkar for someone in a hurry.
 */
import { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { AZKAR } from '../../data/azkar';
import { ICON_NAMES } from '../../data/icons';
import { timesPhrase, toArabicDigits } from '../../domain/arabic';
import { visibleIndices } from '../../domain/essentials';
import { nextIncompleteIn, subsetProgress } from '../../domain/progress';
import type { SessionKind, ZikrKind } from '../../domain/types';
import { useApp } from '../../state/AppState';
import { Medallion } from '../components/Medallion';
import { MedallionBoard } from '../components/MedallionBoard';
import { Sapphire } from '../components/Sapphire';
import { Segmented } from '../components/Segmented';
import { TapCounter } from '../components/TapCounter';
import { Chevron } from '../components/Chevron';
import { FONTS, MIN_TOUCH, PALETTES, RADIUS } from '../theme';

const KIND_LABEL: Record<ZikrKind, string> = {
  quran: 'قرآن',
  zikr: 'ذكر',
  dua: 'دعاء',
  salawat: 'صلاة على النبي',
  tasbih: 'تسبيح',
  tahlil: 'تهليل',
};

export const ADVANCE_DELAY_MS = 350;

interface Props {
  initialKind: SessionKind;
  /** Open with the essentials filter on. */
  initialEssential?: boolean;
  onBack: () => void;
}

export function AzkarScreen({ initialKind, initialEssential = false, onBack }: Props) {
  const { summaryFor, tap, reset, settings } = useApp();
  const [kind, setKind] = useState<SessionKind>(initialKind);
  const [essentialOnly, setEssentialOnly] = useState(initialEssential);
  const summary = summaryFor(kind);
  const visible = visibleIndices(essentialOnly);
  const firstOpen = (k: SessionKind, onlyEssential: boolean) => {
    const list = visibleIndices(onlyEssential);
    const next = nextIncompleteIn(summaryFor(k), list);
    return next === -1 ? list[0] : next;
  };
  const [index, setIndex] = useState(() => firstOpen(initialKind, initialEssential));
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  const pal = PALETTES[kind];
  const zikr = AZKAR[index];
  const position = Math.max(0, visible.indexOf(index));
  const remaining = zikr.repeat - summary.counts[index];
  const progress = subsetProgress(summary, visible);
  const title = kind === 'e' && zikr.title.e ? zikr.title.e : zikr.title.m;
  const text = kind === 'e' && zikr.text.e ? zikr.text.e : zikr.text.m;
  const kindLabel = zikr.repeat > 1 ? `${KIND_LABEL[zikr.kind]} · ${timesPhrase(zikr.repeat)}` : KIND_LABEL[zikr.kind];
  const listName = essentialOnly ? 'الأذكار الأساسية' : kind === 'm' ? 'أذكار الصباح' : 'أذكار المساء';

  const goToPosition = (pos: number) => setIndex(visible[Math.max(0, Math.min(visible.length - 1, pos))]);

  const onTap = () => {
    if (remaining === 0) {
      goToPosition(position + 1);
      return;
    }
    tap(kind, index);
    if (remaining === 1 && position < visible.length - 1) {
      const target = visible[position + 1];
      timer.current = setTimeout(() => setIndex(target), ADVANCE_DELAY_MS);
    }
  };

  const switchKind = (k: SessionKind) => {
    setKind(k);
    setIndex(firstOpen(k, essentialOnly));
  };

  const toggleEssential = () => {
    const next = !essentialOnly;
    setEssentialOnly(next);
    setIndex(firstOpen(kind, next));
  };

  const restart = () => {
    reset(kind);
    setIndex(visible[0]);
  };

  return (
    <View style={[styles.screen, { backgroundColor: pal.bg }]} testID="azkar-screen">
      <View style={styles.topBar}>
        <Pressable accessibilityRole="button" accessibilityLabel="رجوع" onPress={onBack} style={[styles.iconBtn, { backgroundColor: pal.card }]}>
          <Chevron direction="right" color={pal.ink} />
        </Pressable>
        <Segmented
          testID="kind"
          label="اختيار الأذكار"
          value={kind}
          onChange={switchKind}
          options={[{ value: 'm', label: 'الصباح' }, { value: 'e', label: 'المساء' }]}
          colors={{ track: pal.card, active: pal.accent, activeInk: pal.onAccent, ink: pal.muted }}
          compact
        />
        <Pressable
          testID="essential-filter"
          accessibilityRole="switch"
          accessibilityState={{ checked: essentialOnly }}
          accessibilityLabel="الأذكار الأساسية فقط"
          onPress={toggleEssential}
          style={[styles.filter, essentialOnly ? styles.filterOn : { backgroundColor: pal.card, borderColor: pal.track }]}
        >
          <Sapphire size={16} radiant={essentialOnly} idPrefix="filter" />
          <Text style={[styles.filterText, { color: essentialOnly ? '#FFFFFF' : pal.ink }]}>
            {essentialOnly ? 'الأساسية' : 'مستعجل؟'}
          </Text>
        </Pressable>
        <Pressable
          testID="reset"
          accessibilityRole="button"
          accessibilityLabel="إعادة البدء"
          onPress={restart}
          style={[styles.iconBtn, { backgroundColor: pal.card }]}
        >
          <Text style={[styles.resetText, { color: pal.ink }]}>↺</Text>
        </Pressable>
      </View>

      <Text testID="progress-label" style={[styles.small, styles.progressLabel, { color: pal.muted }]}>
        {`الذكر ${toArabicDigits(position + 1)} من ${toArabicDigits(visible.length)} · أُنجز ${toArabicDigits(progress.done)}`}
      </Text>
      <MedallionBoard
        testID="mosaic"
        lit={summary.lit}
        kind={kind}
        palette={pal}
        columns={essentialOnly ? 8 : 16}
        size={essentialOnly ? 30 : 19}
        gap={essentialOnly ? 6 : 2}
        currentIndex={index}
        indices={visible}
      />

      {progress.complete ? (
        <View testID="done-view" style={[styles.card, styles.done, { backgroundColor: pal.card }]}>
          <MedallionBoard lit={summary.lit} kind={kind} palette={pal} columns={8} size={32} gap={4} indices={visible} />
          <Text style={[styles.doneTitle, { color: pal.ink }]}>تقبّل الله منك</Text>
          <Text style={[styles.doneText, { color: pal.muted }]}>
            {`أتممت ${listName}: ${toArabicDigits(visible.length)} ذكرًا.`}
          </Text>
          <View style={styles.doneActions}>
            {essentialOnly ? (
              <Pressable testID="continue-all" accessibilityRole="button" onPress={toggleEssential} style={[styles.primary, { backgroundColor: pal.accent }]}>
                <Text style={[styles.primaryText, { color: pal.onAccent }]}>أكمل باقي الأذكار</Text>
              </Pressable>
            ) : null}
            <Pressable testID="restart" accessibilityRole="button" onPress={restart} style={[styles.primary, { backgroundColor: essentialOnly ? pal.track : pal.accent }]}>
              <Text style={[styles.primaryText, { color: essentialOnly ? pal.ink : pal.onAccent }]}>ابدأ من جديد</Text>
            </Pressable>
          </View>
        </View>
      ) : (
        <>
          <View style={[styles.card, { backgroundColor: pal.card }]}>
            <View style={styles.cardHead}>
              <View style={styles.cardTitleRow}>
                <Medallion testID="current-medal" icon={zikr.icon} essential={zikr.essential} kind={kind} lit={remaining === 0} palette={pal} size={44} />
                <View style={styles.titleCol}>
                  <Text testID="zikr-title" style={[styles.title, { color: pal.ink }]}>{title}</Text>
                  <Text testID="reward-name" style={[styles.small, { color: pal.muted }]}>{ICON_NAMES[zikr.icon]}</Text>
                </View>
              </View>
              <Text style={[styles.chip, { backgroundColor: pal.chip, color: pal.chipInk }]}>{kindLabel}</Text>
            </View>
            <ScrollView style={styles.textScroll} contentContainerStyle={styles.textPad}>
              <Text testID="zikr-text" style={[styles.zikrText, { color: pal.ink, fontSize: settings.fontSize, lineHeight: Math.round(settings.fontSize * 1.85) }]}>
                {text}
              </Text>
              <View testID="virtue" style={[styles.virtue, { backgroundColor: pal.chip }]}>
                <Text style={[styles.virtueTitle, { color: pal.chipInk }]}>الثواب</Text>
                <Text testID="virtue-text" style={[styles.virtueText, { color: pal.ink }]}>{zikr.virtue.text}</Text>
                <Text testID="virtue-source" style={[styles.virtueSource, { color: pal.muted }]}>{zikr.virtue.source}</Text>
              </View>
            </ScrollView>
          </View>

          <View style={styles.controls}>
            {/* RTL: "previous" sits on the right and points right, "next" on the left points left. */}
            <Pressable testID="prev" accessibilityRole="button" accessibilityLabel="الذكر السابق" onPress={() => goToPosition(position - 1)} style={[styles.navBtn, { backgroundColor: pal.card }]}>
              <Chevron testID="prev-icon" direction="right" color={pal.ink} />
            </Pressable>
            <TapCounter remaining={remaining} total={zikr.repeat} palette={pal} onPress={onTap} size={84} />
            <Pressable testID="next" accessibilityRole="button" accessibilityLabel="الذكر التالي" onPress={() => goToPosition(position + 1)} style={[styles.navBtn, { backgroundColor: pal.card }]}>
              <Chevron testID="next-icon" direction="left" color={pal.ink} />
            </Pressable>
          </View>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, paddingTop: 8 },
  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 14, gap: 6 },
  iconBtn: { width: MIN_TOUCH, height: MIN_TOUCH, borderRadius: RADIUS.control, alignItems: 'center', justifyContent: 'center' },
  resetText: { fontSize: 20, fontFamily: FONTS.bold },
  progressLabel: { textAlign: 'center', paddingTop: 8, paddingBottom: 2 },
  filter: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: MIN_TOUCH, paddingHorizontal: 12, borderRadius: RADIUS.pill, borderWidth: 1 },
  filterOn: { backgroundColor: '#123A8C', borderColor: '#5AA2FF' },
  filterText: { fontFamily: FONTS.semibold, fontSize: 13 },
  small: { fontFamily: FONTS.regular, fontSize: 13 },
  card: { flex: 1, marginHorizontal: 14, marginTop: 8, borderRadius: 20, overflow: 'hidden' },
  cardHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 14, paddingTop: 12, gap: 8 },
  cardTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 10, flexShrink: 1 },
  titleCol: { flexShrink: 1, gap: 2 },
  title: { fontFamily: FONTS.bold, fontSize: 15 },
  chip: { fontFamily: FONTS.semibold, fontSize: 12, paddingHorizontal: 10, paddingVertical: 4, borderRadius: RADIUS.pill, overflow: 'hidden' },
  textScroll: { flex: 1 },
  textPad: { paddingHorizontal: 16, paddingTop: 8, paddingBottom: 14, gap: 12 },
  zikrText: { fontFamily: FONTS.quran, textAlign: 'justify', writingDirection: 'rtl' },
  virtue: { borderRadius: 16, padding: 14, gap: 4 },
  virtueTitle: { fontFamily: FONTS.bold, fontSize: 13 },
  virtueText: { fontFamily: FONTS.regular, fontSize: 13, lineHeight: 22 },
  virtueSource: { fontFamily: FONTS.regular, fontSize: 12 },
  controls: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 24, paddingVertical: 10 },
  navBtn: { width: 48, height: 48, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  done: { alignItems: 'center', justifyContent: 'center', gap: 14, padding: 24, marginBottom: 24 },
  doneTitle: { fontFamily: FONTS.bold, fontSize: 26 },
  doneText: { fontFamily: FONTS.regular, fontSize: 15, textAlign: 'center' },
  doneActions: { flexDirection: 'row', gap: 10, flexWrap: 'wrap', justifyContent: 'center' },
  primary: { minHeight: 48, paddingHorizontal: 22, borderRadius: RADIUS.control, alignItems: 'center', justifyContent: 'center' },
  primaryText: { fontFamily: FONTS.semibold, fontSize: 15 },
});
