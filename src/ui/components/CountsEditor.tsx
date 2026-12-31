/**
 * «ترتيب الأذكار وعددها»: every zikr, in the user's order, with
 * - up and down arrows that move it a place (the reader follows this order);
 * - a star that puts it in «مستعجل؟» (the last star cannot be taken off);
 * - a tap on the title opens the zikr's text with its on/off button (Mohamed, 5 Dec);
 * - «إظهار الكل» switches every zikr on at once;
 * - a number field the user types. A valid count (1–1000) is saved at once;
 *   leaving a field empty or invalid puts the current count back. Changed
 *   counts show the original under the title.
 *
 * Opened from the azkar page (`withOptions`) it has two tabs (Mohamed, 25 Dec): this list on the
 * right, and the text size, reminders and vibrations on the left (AzkarOptions).
 */
import { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { AZKAR } from '../../data/azkar';
import type { Settings } from '../../domain/types';
import { DEFAULT_HIDDEN, defaultRepeat, isDefaultHidden, parseCount, toggleHidden, userAzkar, withCount } from '../../domain/azkarCounts';

import { allOrderedIndices, moveInOrder, toggleEssential } from '../../domain/essentials';
import { Icon } from './Icon';
import { zikrTitle } from '../../i18n/zikr';
import { useApp } from '../../state/AppState';
import { AzkarOptions } from './AzkarOptions';
import { BottomSheet } from './BottomSheet';
import { FOCUS_TEXT } from '../../i18n/focus';
import { FocusOptions } from './FocusOptions';
import { Segmented } from './Segmented';
import { FONTS, MIN_TOUCH, RADIUS } from '../theme';
import { inLangDigits } from '../../i18n/format';
import { useUi } from '../useUi';
import { useBackStep } from '../backSteps';

const STAR = '#2F6FE0';

interface RowProps {
  id: string;
  /** Index in AZKAR (titles and stored data). */
  index: number;
  /** Place in the user's order. */
  position: number;
  /** Its number among the azkar shown to count: the opening line is not numbered, so the first dhikr after it is 1. */
  num: number;
  last: boolean;
  value: number;
  starred: boolean;
  /** The only star left: it stays on. */
  starLocked: boolean;
  /** Switched off: not shown in the azkar, nothing to count. */
  hidden: boolean;
  /** The only zikr left on: it stays on. */
  hideLocked: boolean;
  onCommit: (n: number) => void;
  onMove: (step: -1 | 1) => void;
  onStar: () => void;
  onToggle: () => void;
  onPreview: () => void;
}

const ON = '#1E8A5A';
const OFF = '#C8463B';

function CountField({ id, index, position, num, last, value, starred, starLocked, hidden, hideLocked, onCommit, onMove, onStar, onToggle, onPreview }: RowProps) {
  const { t, f, lang, tokens: c } = useUi();
  const [text, setText] = useState(f.num(value));
  useEffect(() => setText(f.num(value)), [value, lang]); // eslint-disable-line react-hooks/exhaustive-deps
  const changed = value !== defaultRepeat(id);
  const title = zikrTitle(index, 'm', lang);
  // The opening line is read, not counted: no star and no count, only on/off and its place.
  const opening = AZKAR[index].kind === 'opening';
  return (
    <View style={[styles.row, { borderBottomColor: c.line }, hidden && styles.hiddenRow]} testID={`count-row-${id}`}>
      <Pressable
        testID={`count-power-${id}`}
        accessibilityRole="switch"
        accessibilityState={{ checked: !hidden, disabled: hideLocked }}
        accessibilityLabel={t.counts.powerA11y(title)}
        accessibilityHint={hideLocked ? t.counts.lastOn : undefined}
        disabled={hideLocked}
        onPress={onToggle}
        hitSlop={{ top: 6, bottom: 6, left: 4, right: 4 }}
        style={[styles.power, { backgroundColor: hidden ? OFF : ON }]}
      >
        <Icon name="power" size={16} color="#FFFFFF" strokeWidth={2.4} />
      </Pressable>
      <Pressable testID={`count-title-${id}`} accessibilityRole="button" accessibilityLabel={t.counts.previewA11y(title)} onPress={onPreview} style={styles.grow}>
        <Text style={[styles.title, { color: c.ink }]}>{title}</Text>
        <Text testID={`count-sub-${id}`} style={[styles.hint, { color: c.muted }]}>
          {hidden ? t.counts.hiddenHint : opening ? t.azkar.openingPlace : changed ? `${t.counts.position(f.num(num + 1))}${t.common.comma}${t.counts.original(f.num(defaultRepeat(id)))}` : t.counts.position(f.num(num + 1))}
        </Text>
      </Pressable>
      {opening ? <View style={styles.star} /> : (
      <Pressable
        testID={`count-star-${id}`}
        accessibilityRole="switch"
        accessibilityState={{ checked: starred, disabled: starLocked || hidden }}
        accessibilityLabel={t.counts.starA11y(title)}
        accessibilityHint={starLocked ? t.counts.lastStar : undefined}
        disabled={starLocked || hidden}
        onPress={onStar}
        hitSlop={{ top: 6, bottom: 6 }}
        style={styles.star}
      >
        <Icon name="star" size={24} color={starred ? STAR : c.muted} fill={starred ? STAR : 'none'} strokeWidth={1.8} />
      </Pressable>
      )}
      <View style={styles.arrows}>
        <Pressable
          testID={`count-up-${id}`}
          accessibilityRole="button"
          accessibilityLabel={t.counts.moveUp(title)}
          accessibilityState={{ disabled: position === 0 }}
          disabled={position === 0}
          onPress={() => onMove(-1)}
          hitSlop={{ left: 4, right: 4, top: 4 }}
          style={[styles.arrow, position === 0 && styles.off]}
        >
          <Icon name="up" size={20} color={c.ink} />
        </Pressable>
        <Pressable
          testID={`count-down-${id}`}
          accessibilityRole="button"
          accessibilityLabel={t.counts.moveDown(title)}
          accessibilityState={{ disabled: last }}
          disabled={last}
          onPress={() => onMove(1)}
          hitSlop={{ left: 4, right: 4, bottom: 4 }}
          style={[styles.arrow, last && styles.off]}
        >
          <Icon name="down" size={20} color={c.ink} />
        </Pressable>
      </View>
      {opening ? <View style={[styles.input, styles.noInput]} /> : (
      <TextInput
        testID={`count-input-${id}`}
        accessibilityLabel={t.counts.inputA11y(title)}
        editable={!hidden}
        value={text}
        keyboardType="number-pad"
        maxLength={4}
        selectTextOnFocus
        onChangeText={(v) => {
          // The keypad's digits show the way the app's language writes them.
          setText(inLangDigits(v, f.num));
          const n = parseCount(v);
          if (n !== null && n !== value) onCommit(n);
        }}
        onBlur={() => setText(f.num(value))}
        style={[styles.input, { color: c.ink, backgroundColor: c.bg, borderColor: changed ? c.accent : c.line }]}
      />
      )}
    </View>
  );
}

type Tab = 'order' | 'options' | 'focus';

export function CountsEditor({ visible, onClose, withOptions = false, onTryFocus, initialTab = 'order' }: { visible: boolean; onClose: () => void; withOptions?: boolean; /** «جرّبه الآن»: the sheet goes and the page goes dark. */ onTryFocus?: () => void; initialTab?: Tab }) {
  const { settings, updateSettings } = useApp();
  const { t, f, rtl, lang, tokens: c } = useUi();
  // The zikr whose text is open over the list.
  const [preview, setPreview] = useState<string | null>(null);
  useBackStep(visible && preview !== null, () => setPreview(null));
  const [tab, setTab] = useState<Tab>(initialTab);
  const options = withOptions && tab !== 'order';
  // What the azkar settings were when the sheet opened: «إلغاء» puts them back (Mohamed, 5 Dec).
  const opened = useRef<Pick<Settings, 'counts' | 'order' | 'essentials' | 'hidden'> | null>(null);
  useEffect(() => {
    if (visible) {
      opened.current = { counts: settings.counts, order: settings.order, essentials: settings.essentials, hidden: settings.hidden };
    } else {
      setPreview(null);
      setTab('order');
      opened.current = null;
    }
  }, [visible]); // eslint-disable-line react-hooks/exhaustive-deps
  const dirty = opened.current !== null && (opened.current.counts !== settings.counts || opened.current.order !== settings.order || opened.current.essentials !== settings.essentials || opened.current.hidden !== settings.hidden);
  const cancel = () => {
    const was = opened.current;
    if (was) updateSettings((s) => ({ ...s, ...was }));
    onClose();
  };
  const azkar = userAzkar(settings);
  const order = allOrderedIndices(settings.order);
  const stars = azkar.filter((z) => z.essential).length;
  const shown = azkar.filter((z) => !z.hidden).length;
  const anyChanged = Object.keys(settings.counts).length > 0 || settings.order.length > 0 || settings.essentials !== null || !isDefaultHidden(settings.hidden);
  const commit = (id: string, n: number) => updateSettings((s) => ({ ...s, counts: withCount(s.counts, id, n) }));
  const move = (id: string, step: -1 | 1) => updateSettings((s) => ({ ...s, order: moveInOrder(s.order, id, step) }));
  const star = (id: string) => updateSettings((s) => ({ ...s, essentials: toggleEssential(userAzkar(s), id) }));
  const toggle = (id: string) => updateSettings((s) => ({ ...s, hidden: toggleHidden(s.hidden, id) }));
  const allShown = settings.hidden.length === 0;
  // Checked: every zikr on. Unchecked again: back to the book's default (DEFAULT_HIDDEN).
  const showAll = () => updateSettings((s) => ({ ...s, hidden: s.hidden.length === 0 ? DEFAULT_HIDDEN : [] }));
  const previewIndex = preview === null ? -1 : AZKAR.findIndex((z) => z.id === preview);
  const previewZikr = previewIndex >= 0 ? azkar[previewIndex] : null;

  return (
    <BottomSheet visible={visible} onClose={onClose} background={c.card} rtl={rtl} gap={8} testID="counts-editor">
          <View style={[styles.header, styles.headerWrap]}>
            <Text accessibilityRole="header" style={[styles.headingWhole, { color: c.ink }]}>{withOptions ? t.settings.azkarSettings : t.counts.title}</Text>
            {/* «إلغاء» puts the list back as it was: the other tab has nothing to put back. */}
            <View style={styles.headerButtons}>
            {options ? null : (
            <Pressable testID="counts-cancel" accessibilityRole="button" accessibilityLabel={t.counts.cancelA11y} onPress={cancel} style={styles.close}>
              <Text style={[styles.closeText, { color: dirty ? OFF : c.muted }]}>{t.counts.cancel}</Text>
            </Pressable>
            )}
            <Pressable testID="counts-close" accessibilityRole="button" onPress={onClose} style={styles.close}>
              <Text style={[styles.closeText, { color: c.accent }]}>{t.counts.done}</Text>
            </Pressable>
            </View>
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
              {tab === 'focus' ? <FocusOptions onTry={() => onTryFocus?.()} /> : <AzkarOptions />}
            </ScrollView>
          ) : (
          <>
          <Text style={[styles.note, { color: c.muted }]}>{t.counts.note}</Text>
          <Pressable
            testID="counts-show-all"
            accessibilityRole="checkbox"
            accessibilityState={{ checked: allShown }}
            onPress={showAll}
            style={[styles.showAll, { borderColor: c.line, backgroundColor: c.bg }]}
          >
            <View style={[styles.box, { borderColor: allShown ? c.accent : c.muted, backgroundColor: allShown ? c.accent : 'transparent' }]}>
              {allShown ? <Icon name="check" size={16} color={c.onAccent} strokeWidth={2.6} /> : null}
            </View>
            <View style={styles.grow}>
              <Text style={[styles.title, { color: c.ink }]}>{t.counts.showAll}</Text>
              <Text testID="counts-show-all-hint" style={[styles.hint, { color: c.muted }]}>{t.counts.showAllHint(f.num(shown), f.num(azkar.length))}</Text>
            </View>
          </Pressable>
          <ScrollView style={styles.list} keyboardShouldPersistTaps="handled">
            {order.map((i, pos) => {
              const z = azkar[i];
              return (
                <CountField
                  key={z.id}
                  id={z.id}
                  index={i}
                  position={pos}
                  num={order.slice(0, pos).filter((j) => AZKAR[j].kind !== 'opening').length}
                  last={pos === order.length - 1}
                  value={z.repeat}
                  starred={z.essential}
                  starLocked={z.essential && stars === 1}
                  hidden={z.hidden === true}
                  hideLocked={!z.hidden && shown === 1}
                  onCommit={(n) => commit(z.id, n)}
                  onMove={(step) => move(z.id, step)}
                  onStar={() => star(z.id)}
                  onToggle={() => toggle(z.id)}
                  onPreview={() => setPreview(z.id)}
                />
              );
            })}
          </ScrollView>
          {anyChanged ? (
            <Pressable
              testID="counts-reset"
              accessibilityRole="button"
              onPress={() => updateSettings((s) => ({ ...s, counts: {}, order: [], essentials: null, hidden: DEFAULT_HIDDEN }))}
              style={[styles.reset, { borderColor: c.accent }]}
            >
              <Text style={[styles.resetText, { color: c.accent }]}>{t.counts.reset}</Text>
            </Pressable>
          ) : null}
          </>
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
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  // A long title (German, large text) keeps its words whole and the buttons go under it.
  headerWrap: { flexWrap: 'wrap' },
  headingWhole: { flexGrow: 1, flexShrink: 1, fontFamily: FONTS.bold, fontSize: 18 },
  headerButtons: { flexDirection: 'row', alignItems: 'center', marginStart: 'auto' },
  heading: { flex: 1, minWidth: 0, fontFamily: FONTS.bold, fontSize: 18 },
  close: { minHeight: MIN_TOUCH, justifyContent: 'center', paddingHorizontal: 8 },
  closeText: { fontFamily: FONTS.semibold, fontSize: 14 },
  note: { fontFamily: FONTS.regular, fontSize: 13, lineHeight: 21 },
  tabs: { flexShrink: 0 },
  list: { flexGrow: 0 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 64, paddingVertical: 6, borderBottomWidth: StyleSheet.hairlineWidth },
  power: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  hiddenRow: { opacity: 0.6 },
  star: { width: 36, minHeight: MIN_TOUCH, alignItems: 'center', justifyContent: 'center' },
  arrows: { width: 40, gap: 2 },
  arrow: { height: 30, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  off: { opacity: 0.25 },
  grow: { flex: 1, gap: 2 },
  title: { fontFamily: FONTS.semibold, fontSize: 15 },
  hint: { fontFamily: FONTS.regular, fontSize: 12 },
  input: { width: 64, minHeight: MIN_TOUCH, borderRadius: RADIUS.control, borderWidth: 1.5, textAlign: 'center', fontFamily: FONTS.bold, fontSize: 17, paddingVertical: 4 },
  noInput: { borderWidth: 0 },
  reset: { minHeight: MIN_TOUCH, borderRadius: RADIUS.pill, borderWidth: 1, alignItems: 'center', justifyContent: 'center', marginTop: 4 },
  resetText: { fontFamily: FONTS.semibold, fontSize: 14 },
  showAll: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: MIN_TOUCH + 4, paddingHorizontal: 10, paddingVertical: 6, borderRadius: RADIUS.control, borderWidth: 1 },
  box: { width: 24, height: 24, borderRadius: 6, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  previewWrap: { justifyContent: 'center', padding: 12, backgroundColor: 'rgba(0,0,0,0.35)' },
  preview: { borderRadius: 20, borderWidth: 1, padding: 16, gap: 10, maxHeight: '92%', flexShrink: 1 },
  previewScroll: { flexGrow: 0, flexShrink: 1 },
  previewScrollIn: { paddingBottom: 4, paddingHorizontal: 6 },
  previewText: { fontFamily: FONTS.quran, fontSize: 20, lineHeight: 36 },
  previewEvening: { marginTop: 10, fontSize: 17, lineHeight: 31 },
  previewToggle: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: MIN_TOUCH, borderRadius: RADIUS.pill },
  previewToggleText: { fontFamily: FONTS.bold, fontSize: 15, color: '#FFFFFF' },
  previewState: { textAlign: 'center' },
});
