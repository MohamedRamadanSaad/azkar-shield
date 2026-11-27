/**
 * «تغيير عدد الذكر»: every zikr with a number field the user types. A valid
 * count (1–1000) is saved at once; leaving a field empty or invalid puts the
 * current count back. Changed counts show the original under the title.
 */
import { useEffect, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { AZKAR } from '../../data/azkar';
import { azkarFor, defaultRepeat, parseCount, withCount } from '../../domain/azkarCounts';
import { zikrTitle } from '../../i18n/zikr';
import { useApp } from '../../state/AppState';
import { FONTS, MIN_TOUCH, RADIUS } from '../theme';
import { useUi } from '../useUi';

function CountField({ id, index, value, onCommit }: { id: string; index: number; value: number; onCommit: (n: number) => void }) {
  const { t, f, lang, tokens: c } = useUi();
  const [text, setText] = useState(f.num(value));
  useEffect(() => setText(f.num(value)), [value, lang]); // eslint-disable-line react-hooks/exhaustive-deps
  const changed = value !== defaultRepeat(id);
  const title = zikrTitle(index, 'm', lang);
  return (
    <View style={[styles.row, { borderBottomColor: c.line }]} testID={`count-row-${id}`}>
      <Text style={[styles.num, { color: c.muted }]}>{f.num(index + 1)}</Text>
      <View style={styles.grow}>
        <Text style={[styles.title, { color: c.ink }]}>{title}</Text>
        {changed ? (
          <Text testID={`count-original-${id}`} style={[styles.hint, { color: c.muted }]}>
            {t.counts.original(f.num(defaultRepeat(id)))}
          </Text>
        ) : null}
      </View>
      <TextInput
        testID={`count-input-${id}`}
        accessibilityLabel={t.counts.inputA11y(title)}
        value={text}
        keyboardType="number-pad"
        maxLength={4}
        selectTextOnFocus
        onChangeText={(v) => {
          setText(v);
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
  const azkar = azkarFor(settings.counts);
  const anyChanged = Object.keys(settings.counts).length > 0;
  const commit = (id: string, n: number) => updateSettings((s) => ({ ...s, counts: withCount(s.counts, id, n) }));

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose} transparent>
      <View style={styles.backdrop}>
        <View style={[styles.sheet, { backgroundColor: c.card, direction: rtl ? 'rtl' : 'ltr' }]} testID="counts-editor">
          <View style={styles.header}>
            <Text accessibilityRole="header" style={[styles.heading, { color: c.ink }]}>{t.counts.title}</Text>
            <Pressable testID="counts-close" accessibilityRole="button" onPress={onClose} style={styles.close}>
              <Text style={[styles.closeText, { color: c.accent }]}>{t.common.close}</Text>
            </Pressable>
          </View>
          <Text style={[styles.note, { color: c.muted }]}>{t.counts.note}</Text>
          <ScrollView style={styles.list} keyboardShouldPersistTaps="handled">
            {AZKAR.map((z, i) => (
              <CountField key={z.id} id={z.id} index={i} value={azkar[i].repeat} onCommit={(n) => commit(z.id, n)} />
            ))}
          </ScrollView>
          {anyChanged ? (
            <Pressable
              testID="counts-reset"
              accessibilityRole="button"
              onPress={() => updateSettings((s) => ({ ...s, counts: {} }))}
              style={[styles.reset, { borderColor: c.accent }]}
            >
              <Text style={[styles.resetText, { color: c.accent }]}>{t.counts.reset}</Text>
            </Pressable>
          ) : null}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'flex-end' },
  sheet: { borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 16, maxHeight: '90%', gap: 8 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  heading: { fontFamily: FONTS.bold, fontSize: 18 },
  close: { minHeight: MIN_TOUCH, justifyContent: 'center', paddingHorizontal: 8 },
  closeText: { fontFamily: FONTS.semibold, fontSize: 14 },
  note: { fontFamily: FONTS.regular, fontSize: 13, lineHeight: 21 },
  list: { flexGrow: 0 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 60, paddingVertical: 6, borderBottomWidth: StyleSheet.hairlineWidth },
  num: { fontFamily: FONTS.semibold, fontSize: 13, minWidth: 22, textAlign: 'center' },
  grow: { flex: 1, gap: 2 },
  title: { fontFamily: FONTS.semibold, fontSize: 15 },
  hint: { fontFamily: FONTS.regular, fontSize: 12 },
  input: { width: 72, minHeight: MIN_TOUCH, borderRadius: RADIUS.control, borderWidth: 1.5, textAlign: 'center', fontFamily: FONTS.bold, fontSize: 17, paddingVertical: 4 },
  reset: { minHeight: MIN_TOUCH, borderRadius: RADIUS.pill, borderWidth: 1, alignItems: 'center', justifyContent: 'center', marginTop: 4 },
  resetText: { fontFamily: FONTS.semibold, fontSize: 14 },
});
