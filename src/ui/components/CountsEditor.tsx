/**
 * «ترتيب الأذكار وعددها»: every zikr, in the user's order, with
 * - up and down arrows that move it a place (the reader follows this order);
 * - a star that puts it in «مستعجل؟» (the last star cannot be taken off);
 * - a number field the user types. A valid count (1–1000) is saved at once;
 *   leaving a field empty or invalid puts the current count back. Changed
 *   counts show the original under the title.
 */
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { DEFAULT_HIDDEN, defaultRepeat, parseCount, toggleHidden, userAzkar, withCount } from '../../domain/azkarCounts';

const sameIds = (a: readonly string[], b: readonly string[]) => a.length === b.length && a.every((x) => b.includes(x));
import { allOrderedIndices, moveInOrder, toggleEssential } from '../../domain/essentials';
import { Icon } from './Icon';
import { zikrTitle } from '../../i18n/zikr';
import { useApp } from '../../state/AppState';
import { BottomSheet } from './BottomSheet';
import { FONTS, MIN_TOUCH, RADIUS } from '../theme';
import { inLangDigits } from '../../i18n/format';
import { useUi } from '../useUi';

const STAR = '#2F6FE0';

interface RowProps {
  id: string;
  /** Index in AZKAR (titles and stored data). */
  index: number;
  /** Place in the user's order. */
  position: number;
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
}

const ON = '#1E8A5A';
const OFF = '#C8463B';

function CountField({ id, index, position, last, value, starred, starLocked, hidden, hideLocked, onCommit, onMove, onStar, onToggle }: RowProps) {
  const { t, f, lang, tokens: c } = useUi();
  const [text, setText] = useState(f.num(value));
  useEffect(() => setText(f.num(value)), [value, lang]); // eslint-disable-line react-hooks/exhaustive-deps
  const changed = value !== defaultRepeat(id);
  const title = zikrTitle(index, 'm', lang);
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
      <View style={styles.grow}>
        <Text style={[styles.title, { color: c.ink }]}>{title}</Text>
        <Text testID={`count-sub-${id}`} style={[styles.hint, { color: c.muted }]}>
          {hidden ? t.counts.hiddenHint : changed ? `${t.counts.position(f.num(position + 1))}${t.common.comma}${t.counts.original(f.num(defaultRepeat(id)))}` : t.counts.position(f.num(position + 1))}
        </Text>
      </View>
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
    </View>
  );
}

export function CountsEditor({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { settings, updateSettings } = useApp();
  const { t, rtl, tokens: c } = useUi();
  const azkar = userAzkar(settings);
  const order = allOrderedIndices(settings.order);
  const stars = azkar.filter((z) => z.essential).length;
  const shown = azkar.filter((z) => !z.hidden).length;
  const anyChanged = Object.keys(settings.counts).length > 0 || settings.order.length > 0 || settings.essentials !== null || !sameIds(settings.hidden, DEFAULT_HIDDEN);
  const commit = (id: string, n: number) => updateSettings((s) => ({ ...s, counts: withCount(s.counts, id, n) }));
  const move = (id: string, step: -1 | 1) => updateSettings((s) => ({ ...s, order: moveInOrder(s.order, id, step) }));
  const star = (id: string) => updateSettings((s) => ({ ...s, essentials: toggleEssential(userAzkar(s), id) }));
  const toggle = (id: string) => updateSettings((s) => ({ ...s, hidden: toggleHidden(s.hidden, id) }));

  return (
    <BottomSheet visible={visible} onClose={onClose} background={c.card} rtl={rtl} gap={8} testID="counts-editor">
          <View style={styles.header}>
            <Text accessibilityRole="header" style={[styles.heading, { color: c.ink }]}>{t.counts.title}</Text>
            <Pressable testID="counts-close" accessibilityRole="button" onPress={onClose} style={styles.close}>
              <Text style={[styles.closeText, { color: c.accent }]}>{t.common.close}</Text>
            </Pressable>
          </View>
          <Text style={[styles.note, { color: c.muted }]}>{t.counts.note}</Text>
          <ScrollView style={styles.list} keyboardShouldPersistTaps="handled">
            {order.map((i, pos) => {
              const z = azkar[i];
              return (
                <CountField
                  key={z.id}
                  id={z.id}
                  index={i}
                  position={pos}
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
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  heading: { fontFamily: FONTS.bold, fontSize: 18 },
  close: { minHeight: MIN_TOUCH, justifyContent: 'center', paddingHorizontal: 8 },
  closeText: { fontFamily: FONTS.semibold, fontSize: 14 },
  note: { fontFamily: FONTS.regular, fontSize: 13, lineHeight: 21 },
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
  reset: { minHeight: MIN_TOUCH, borderRadius: RADIUS.pill, borderWidth: 1, alignItems: 'center', justifyContent: 'center', marginTop: 4 },
  resetText: { fontFamily: FONTS.semibold, fontSize: 14 },
});
