/**
 * «ترتيب الأذكار وعددها»: the list of OrderList, whose changes wait for «حفظ» (Mohamed, 31 Dec):
 * - «حفظ» is grey while there is nothing to save and turns green with the first change; it saves and closes;
 * - leaving with changes, by the arrow, the phone's back button or a tap outside, asks whether to save them;
 * - a tap on a dhikr's name opens its text with its on/off button (Mohamed, 5 Dec);
 * - «إظهار الكل» switches every dhikr on, «استعادة الأصل» puts the book's order and counts back; both wait for «حفظ» too.
 *
 * Opened from the azkar page (`withOptions`) it has two more tabs: the text size, reminders and vibrations (AzkarOptions,
 * Mohamed, 25 Dec) and the focus mode (FocusOptions). What is chosen in them is kept at once.
 */
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { AZKAR } from '../../data/azkar';
import { arrangementOf, sameArrangement, type Arrangement } from '../../domain/arrangement';
import { DEFAULT_HIDDEN, isDefaultHidden, toggleHidden, userAzkar, withCount } from '../../domain/azkarCounts';
import { allOrderedIndices, moveToSeat, toggleEssential } from '../../domain/essentials';
import { FOCUS_TEXT } from '../../i18n/focus';
import { ORDER_TEXT } from '../../i18n/order';
import { zikrTitle } from '../../i18n/zikr';
import { useApp } from '../../state/AppState';
import { useBackStep } from '../backSteps';
import { FONTS, MIN_TOUCH, RADIUS } from '../theme';
import { useUi } from '../useUi';
import { AzkarOptions } from './AzkarOptions';
import { BottomSheet } from './BottomSheet';
import { FocusOptions } from './FocusOptions';
import { Icon } from './Icon';
import { OFF, ON, OrderList } from './OrderList';
import { Sapphire } from './Sapphire';
import { Segmented } from './Segmented';

type Tab = 'order' | 'options' | 'focus';

interface Props {
  visible: boolean;
  onClose: () => void;
  withOptions?: boolean;
  /** «جرّبه الآن»: the sheet goes and the page goes dark. */
  onTryFocus?: () => void;
  initialTab?: Tab;
}

export function CountsEditor({ visible, onClose, withOptions = false, onTryFocus, initialTab = 'order' }: Props) {
  const { settings, updateSettings } = useApp();
  const { t, f, rtl, lang, tokens: c } = useUi();
  const w = ORDER_TEXT[lang];
  // The zikr whose text is open over the list.
  const [preview, setPreview] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>(initialTab);
  // What was changed and is not saved yet; null when nothing was touched.
  const [draft, setDraft] = useState<Arrangement | null>(null);
  // Leaving with changes: where to go once the question is answered.
  const [asking, setAsking] = useState<{ then: () => void } | null>(null);
  useBackStep(visible && preview !== null, () => setPreview(null));
  useBackStep(visible && asking !== null, () => setAsking(null));
  useEffect(() => {
    if (visible) return;
    setPreview(null);
    setTab('order');
    setDraft(null);
    setAsking(null);
  }, [visible]);
  const now = draft ?? settings;
  const dirty = draft !== null && !sameArrangement(draft, settings);
  const change = (fn: (a: Arrangement) => Partial<Arrangement>) =>
    setDraft((was) => {
      const a = was ?? arrangementOf(settings);
      return { ...a, ...fn(a) };
    });
  const save = () => {
    if (dirty && draft) updateSettings((s) => ({ ...s, ...draft }));
  };
  const leave = (then: () => void) => (dirty ? setAsking({ then }) : then());

  const options = withOptions && tab !== 'order';
  const azkar = userAzkar(now);
  const shown = azkar.filter((z) => !z.hidden).length;
  const anyChanged = Object.keys(now.counts).length > 0 || now.order.length > 0 || now.essentials !== null || !isDefaultHidden(now.hidden);
  const toggle = (id: string) => change((a) => ({ hidden: toggleHidden(a.hidden, id) }));
  const previewIndex = preview === null ? -1 : AZKAR.findIndex((z) => z.id === preview);
  const previewZikr = previewIndex >= 0 ? azkar[previewIndex] : null;
  // In the other tabs there is nothing to save: the button only closes.
  const saves = dirty || !options;

  return (
    <BottomSheet visible={visible} onClose={() => leave(onClose)} background={c.card} rtl={rtl} gap={8} testID="counts-editor">
      <View style={styles.header}>
        <Pressable testID="counts-close" accessibilityRole="button" accessibilityLabel={t.common.close} onPress={() => leave(onClose)} hitSlop={6} style={styles.back}>
          <Icon name={rtl ? 'chevronRight' : 'chevronLeft'} size={24} color={c.ink} strokeWidth={2.2} />
        </Pressable>
        <Text accessibilityRole="header" maxFontSizeMultiplier={1.1} style={[styles.heading, { color: c.ink }]}>{withOptions ? t.settings.azkarSettings : t.counts.title}</Text>
        <Pressable
          testID="counts-save"
          accessibilityRole="button"
          accessibilityState={{ disabled: saves && !dirty }}
          disabled={saves && !dirty}
          onPress={() => {
            save();
            onClose();
          }}
          style={[styles.save, { backgroundColor: saves && !dirty ? c.bg : ON }]}
        >
          <Text maxFontSizeMultiplier={1.1} style={[styles.saveText, { color: saves && !dirty ? c.muted : '#FFFFFF' }]}>{saves ? w.save : t.counts.done}</Text>
        </Pressable>
      </View>
      {withOptions ? (
        // Its own box: the bar would otherwise give up its height to the long list under it.
        <View style={styles.tabs}>
          <Segmented<Tab>
            testID="azkar-settings-tab"
            label={t.settings.azkarSettings}
            value={tab}
            onChange={setTab}
            options={[
              { value: 'order', label: t.counts.tabs.order },
              { value: 'options', label: t.counts.tabs.options },
              { value: 'focus', label: FOCUS_TEXT[lang].tab },
            ]}
            lines={2}
            colors={{ track: c.bg, active: c.accent, activeInk: c.onAccent, ink: c.muted }}
            fill
          />
        </View>
      ) : null}
      {options ? (
        <ScrollView style={styles.list} keyboardShouldPersistTaps="handled">
          {tab === 'focus' ? <FocusOptions onTry={() => leave(() => onTryFocus?.())} /> : <AzkarOptions />}
        </ScrollView>
      ) : (
        <OrderList
            top={
              <View style={styles.top}>
                <View style={styles.tools}>
                  <Text testID="counts-show-all-hint" style={[styles.shown, { color: c.ink }]}>{t.counts.showAllHint(f.num(shown), f.num(azkar.length))}</Text>
                  {now.hidden.length > 0 ? (
                    <Pressable testID="counts-show-all" accessibilityRole="button" onPress={() => change(() => ({ hidden: [] }))} style={[styles.tool, { backgroundColor: c.bg }]}>
                      <Text style={[styles.toolText, { color: c.accent }]}>{t.counts.showAll}</Text>
                    </Pressable>
                  ) : null}
                  {anyChanged ? (
                    <Pressable testID="counts-reset" accessibilityRole="button" accessibilityLabel={t.counts.reset} onPress={() => change(() => ({ counts: {}, order: [], essentials: null, hidden: DEFAULT_HIDDEN }))} style={[styles.tool, { backgroundColor: c.bg }]}>
                      <Text style={[styles.toolText, { color: c.accent }]}>{w.restore}</Text>
                    </Pressable>
                  ) : null}
                </View>
                <View style={[styles.tip, { backgroundColor: c.accentSoft }]}>
                  <Text testID="counts-tip" style={[styles.tipText, { color: c.ink }]}>
                    {w.tip[0]}
                    <View style={styles.tipGem}><Sapphire size={17} radiant={false} solid idPrefix="order-tip" /></View>
                    {w.tip[1]}
                  </Text>
                </View>
              </View>
            }
            order={allOrderedIndices(now.order)}
            azkar={azkar}
            counts={now.counts}
            onMove={(id, seat) => change((a) => ({ order: moveToSeat(a.order, id, seat) }))}
            onCount={(id, n) => change((a) => ({ counts: withCount(a.counts, id, n) }))}
            onGem={(id) => change((a) => ({ essentials: toggleEssential(userAzkar(a), id) }))}
            onPower={toggle}
            onOpen={setPreview}
          />
      )}
      {previewZikr ? (
        <View testID="counts-preview" style={[StyleSheet.absoluteFill, styles.previewWrap]}>
          <Pressable testID="counts-preview-backdrop" accessible={false} style={StyleSheet.absoluteFill} onPress={() => setPreview(null)} />
          <View style={[styles.preview, { backgroundColor: c.card, borderColor: c.line }]}>
            <View style={styles.header}>
              <Text accessibilityRole="header" style={[styles.heading, { color: c.ink }]}>{zikrTitle(previewIndex, 'm', lang)}</Text>
              <Pressable testID="counts-preview-close" accessibilityRole="button" onPress={() => setPreview(null)} style={styles.close}>
                <Text style={[styles.closeText, { color: c.accent }]}>{t.common.close}</Text>
              </Pressable>
            </View>
            <ScrollView style={styles.previewScroll} contentContainerStyle={styles.previewScrollIn}>
              <Text testID="counts-preview-arabic-text" style={[styles.previewText, { color: c.ink }]}>{AZKAR[previewIndex].text.m}</Text>
              {AZKAR[previewIndex].text.e && AZKAR[previewIndex].text.e !== AZKAR[previewIndex].text.m ? (
                <Text style={[styles.previewText, styles.previewEvening, { color: c.muted }]}>{AZKAR[previewIndex].text.e}</Text>
              ) : null}
            </ScrollView>
            <Pressable
              testID="counts-preview-toggle"
              accessibilityRole="switch"
              accessibilityState={{ checked: !previewZikr.hidden, disabled: !previewZikr.hidden && shown === 1 }}
              disabled={!previewZikr.hidden && shown === 1}
              onPress={() => toggle(previewZikr.id)}
              style={[styles.previewToggle, { backgroundColor: previewZikr.hidden ? OFF : ON }]}
            >
              <Icon name="power" size={18} color="#FFFFFF" strokeWidth={2.4} />
              <Text style={styles.previewToggleText}>{previewZikr.hidden ? t.counts.previewToggleOn : t.counts.previewToggleOff}</Text>
            </Pressable>
            <Text testID="counts-preview-state" style={[styles.hint, styles.previewState, { color: c.muted }]}>{previewZikr.hidden ? t.counts.previewOff : t.counts.previewOn}</Text>
          </View>
        </View>
      ) : null}
      {asking ? (
        <View testID="counts-ask" style={[StyleSheet.absoluteFill, styles.previewWrap]}>
          <Pressable testID="counts-ask-backdrop" accessible={false} style={StyleSheet.absoluteFill} onPress={() => setAsking(null)} />
          <View accessibilityViewIsModal style={[styles.preview, { backgroundColor: c.card, borderColor: c.line }]}>
            <Text accessibilityRole="header" style={[styles.askTitle, { color: c.ink }]}>{w.askTitle}</Text>
            <Text style={[styles.askBody, { color: c.muted }]}>{w.askBody}</Text>
            <Pressable
              testID="counts-ask-save"
              accessibilityRole="button"
              onPress={() => {
                save();
                asking.then();
              }}
              style={[styles.answer, { backgroundColor: ON }]}
            >
              <Text style={[styles.answerText, styles.white]}>{w.save}</Text>
            </Pressable>
            <Pressable testID="counts-ask-leave" accessibilityRole="button" onPress={asking.then} style={[styles.answer, { backgroundColor: c.bg }]}>
              <Text style={[styles.answerText, { color: OFF }]}>{w.leave}</Text>
            </Pressable>
            <Pressable testID="counts-ask-stay" accessibilityRole="button" onPress={() => setAsking(null)} style={[styles.answer, { backgroundColor: c.bg }]}>
              <Text style={[styles.answerText, { color: c.accent }]}>{w.stay}</Text>
            </Pressable>
          </View>
        </View>
      ) : null}
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6 },
  back: { width: 36, minHeight: MIN_TOUCH, alignItems: 'center', justifyContent: 'center' },
  heading: { flex: 1, minWidth: 0, fontFamily: FONTS.bold, fontSize: 18 },
  save: { minHeight: MIN_TOUCH, borderRadius: RADIUS.pill, paddingHorizontal: 18, alignItems: 'center', justifyContent: 'center' },
  saveText: { fontFamily: FONTS.bold, fontSize: 15 },
  close: { minHeight: MIN_TOUCH, justifyContent: 'center', paddingHorizontal: 8 },
  closeText: { fontFamily: FONTS.semibold, fontSize: 14 },
  tabs: { flexShrink: 0 },
  list: { flexGrow: 0 },
  top: { gap: 8, paddingBottom: 2 },
  tools: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
  shown: { flexGrow: 1, fontFamily: FONTS.semibold, fontSize: 14 },
  tool: { minHeight: 40, borderRadius: 20, paddingHorizontal: 14, alignItems: 'center', justifyContent: 'center' },
  toolText: { fontFamily: FONTS.semibold, fontSize: 13 },
  tip: { borderRadius: 12, paddingHorizontal: 12, paddingVertical: 7 },
  tipText: { fontFamily: FONTS.regular, fontSize: 13, lineHeight: 21 },
  tipGem: { width: 17, height: 17 },
  hint: { fontFamily: FONTS.regular, fontSize: 12 },
  previewWrap: { justifyContent: 'center', padding: 12, backgroundColor: 'rgba(0,0,0,0.35)', borderTopLeftRadius: 24, borderTopRightRadius: 24 },
  preview: { borderRadius: 20, borderWidth: 1, padding: 16, gap: 10, maxHeight: '92%', flexShrink: 1 },
  previewScroll: { flexGrow: 0, flexShrink: 1 },
  previewScrollIn: { paddingBottom: 4, paddingHorizontal: 6 },
  previewText: { fontFamily: FONTS.quran, fontSize: 20, lineHeight: 36 },
  previewEvening: { marginTop: 10, fontSize: 17, lineHeight: 31 },
  previewToggle: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: MIN_TOUCH, borderRadius: RADIUS.pill },
  previewToggleText: { fontFamily: FONTS.bold, fontSize: 15, color: '#FFFFFF' },
  previewState: { textAlign: 'center' },
  askTitle: { fontFamily: FONTS.bold, fontSize: 18 },
  askBody: { fontFamily: FONTS.regular, fontSize: 14, lineHeight: 22 },
  answer: { minHeight: MIN_TOUCH + 4, borderRadius: RADIUS.pill, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12 },
  answerText: { fontFamily: FONTS.bold, fontSize: 15 },
  white: { color: '#FFFFFF' },
});
