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
          <Text style={[styles.iconText, { color: pal.ink }]}>›</Text>
        </Pressable>
        <Segmented
          testID="kind"
          label="اختيار الأذكار"
          value={kind}
          onChange={switchKind}
          options={[{ value: 'm', label: 'الصباح' }, { value: 'e', label: 'المساء' }]}
          colors={{ track: pal.card, active: pal.accent, activeInk: pal.onAccent, ink: pal.muted }}
        />
        <Pressable
          testID="reset"
          accessibilityRole="button"
          accessibilityLabel="إعادة البدء"
          onPress={restart}
          style={[styles.iconBtn, { backgroundColor: pal.card }]}
        >
          <Text style={[styles.iconText, { color: pal.ink }]}>↺</Text>
        </Pressable>
      </View>

      <View style={styles.filterRow}>
        <Pressable
          testID="essential-filter"
          accessibilityRole="switch"
          accessibilityState={{ checked: essentialOnly }}
          accessibilityLabel="الأذكار الأساسية فقط"
          onPress={toggleEssential}
          style={[styles.filter, essentialOnly ? styles.filterOn : { backgroundColor: pal.card, borderColor: pal.track }]}
        >
          <Sapphire size={18} radiant={essentialOnly} idPrefix="filter" />
          <Text style={[styles.filterText, { color: essentialOnly ? '#FFFFFF' : pal.ink }]}>
            {essentialOnly ? 'الأساسية فقط' : 'مستعجل؟ الأساسية'}
          </Text>
        </Pressable>
        <Text testID="progress-label" style={[styles.small, { color: pal.muted }]}>
          {`الذكر ${toArabicDigits(position + 1)} من ${toArabicDigits(visible.length)} · أُنجز ${toArabicDigits(progress.done)}`}
        </Text>
      </View>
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
                <Medallion testID="current-medal" icon={zikr.icon} essential={zikr.essential} kind={kind} lit={remaining === 0} palette={pal} size={56} />
                <View style={styles.titleCol}>
                  <Text testID="zikr-title" style={[styles.title, { color: pal.ink }]}>{title}</Text>
                  <Text testID="reward-name" style={[styles.small, { color: pal.muted }]}>{ICON_NAMES[zikr.icon]}</Text>
                </View>
              </View>
              <Text style={[styles.chip, { backgroundColor: pal.chip, color: pal.chipInk }]}>{kindLabel}</Text>
            </View>
            <ScrollView style={styles.textScroll} contentContainerStyle={styles.textPad}>
              <Text testID="zikr-text" style={[styles.zikrText, { color: pal.ink, fontSize: settings.fontSize, lineHeight: settings.fontSize * 2 }]}>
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
            <Pressable testID="prev" accessibilityRole="button" accessibilityLabel="الذكر السابق" onPress={() => goToPosition(position - 1)} style={[styles.navBtn, { backgroundColor: pal.card }]}>
              <Text style={[styles.iconText, { color: pal.ink }]}>›</Text>
            </Pressable>
            <TapCounter remaining={remaining} total={zikr.repeat} palette={pal} onPress={onTap} />
            <Pressable testID="next" accessibilityRole="button" accessibilityLabel="الذكر التالي" onPress={() => goToPosition(position + 1)} style={[styles.navBtn, { backgroundColor: pal.card }]}>
              <Text style={[styles.iconText, { color: pal.ink }]}>‹</Text>
            </Pressable>
          </View>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, paddingTop: 16 },
  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 18 },
  iconBtn: { width: MIN_TOUCH, height: MIN_TOUCH, borderRadius: RADIUS.control, alignItems: 'center', justifyContent: 'center' },
  iconText: { fontSize: 24, fontFamily: FONTS.bold },
  filterRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 18, paddingTop: 12, paddingBottom: 4, gap: 8 },
  filter: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: MIN_TOUCH, paddingHorizontal: 14, borderRadius: RADIUS.pill, borderWidth: 1 },
  filterOn: { backgroundColor: '#123A8C', borderColor: '#5AA2FF' },
  filterText: { fontFamily: FONTS.semibold, fontSize: 13 },
  small: { fontFamily: FONTS.regular, fontSize: 13 },
  card: { flex: 1, marginHorizontal: 18, marginTop: 10, borderRadius: RADIUS.card, overflow: 'hidden' },
  cardHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 18, paddingBottom: 0, gap: 8 },
  cardTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 12, flexShrink: 1 },
  titleCol: { flexShrink: 1, gap: 2 },
  title: { fontFamily: FONTS.bold, fontSize: 16 },
  chip: { fontFamily: FONTS.semibold, fontSize: 12, paddingHorizontal: 10, paddingVertical: 4, borderRadius: RADIUS.pill, overflow: 'hidden' },
  textScroll: { flex: 1 },
  textPad: { padding: 20, paddingTop: 12, gap: 16 },
  zikrText: { fontFamily: FONTS.quran, textAlign: 'justify', writingDirection: 'rtl' },
  virtue: { borderRadius: 16, padding: 14, gap: 4 },
  virtueTitle: { fontFamily: FONTS.bold, fontSize: 13 },
  virtueText: { fontFamily: FONTS.regular, fontSize: 14, lineHeight: 24 },
  virtueSource: { fontFamily: FONTS.regular, fontSize: 12 },
  controls: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 18, paddingBottom: 24 },
  navBtn: { width: 52, height: 52, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  done: { alignItems: 'center', justifyContent: 'center', gap: 14, padding: 24, marginBottom: 24 },
  doneTitle: { fontFamily: FONTS.bold, fontSize: 26 },
  doneText: { fontFamily: FONTS.regular, fontSize: 15, textAlign: 'center' },
  doneActions: { flexDirection: 'row', gap: 10, flexWrap: 'wrap', justifyContent: 'center' },
  primary: { minHeight: 48, paddingHorizontal: 22, borderRadius: RADIUS.control, alignItems: 'center', justifyContent: 'center' },
  primaryText: { fontFamily: FONTS.semibold, fontSize: 15 },
});
