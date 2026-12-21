/**
 * The azkar restart menu (Mohamed, 21 Dec 07:19; design «أ»): a bottom sheet with three large rows,
 * each saying exactly what goes back to zero — this dhikr, this list (morning or evening, by where
 * the reader is), or the whole day (both lists, in a warning tone) — and «إلغاء».
 * «هذا الذكر» is left out where there is no dhikr to count (the opening line, the end screen).
 */
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import type { SessionKind } from '../../domain/types';
import { BottomSheet } from './BottomSheet';
import { Icon, type IconName } from './Icon';
import { FONTS, RADIUS, type Palette } from '../theme';
import { useUi } from '../useUi';

export type ResetChoice = 'one' | 'session' | 'day';

interface Props {
  visible: boolean;
  kind: SessionKind;
  palette: Palette;
  /** The current dhikr's name and count, when there is one to restart. */
  current: { name: string; done: number; total: number } | null;
  onPick: (choice: ResetChoice) => void;
  onClose: () => void;
}

/** The day's restart is the one that wipes the most: a red that reads on both themes. */
const WARN = { light: { ink: '#B3261E', soft: '#FBE9E7' }, dark: { ink: '#F2B8B5', soft: '#3A1F24' } } as const;

export function AzkarResetSheet({ visible, kind, palette: pal, current, onPick, onClose }: Props) {
  const { t, f, rtl, tokens } = useUi();
  const warn = WARN[tokens.mode === 'dark' ? 'dark' : 'light'];
  const rows: { id: ResetChoice; icon: IconName; title: string; hint: string; danger?: boolean }[] = [];
  if (current) rows.push({ id: 'one', icon: 'restart', title: t.azkar.resetOne, hint: t.azkar.resetOneHint(current.name, f.num(current.done), f.num(current.total)) });
  rows.push({ id: 'session', icon: kind === 'm' ? 'sun' : 'moon', title: t.azkar.resetSession(kind), hint: t.azkar.resetSessionHint(kind) });
  rows.push({ id: 'day', icon: 'calendar', title: t.azkar.resetDay, hint: t.azkar.resetDayHint, danger: true });
  return (
    <BottomSheet visible={visible} onClose={onClose} background={pal.card} rtl={rtl} testID="reset-sheet">
      <View style={[styles.handle, { backgroundColor: pal.track }]} />
      <Text accessibilityRole="header" style={[styles.title, { color: pal.ink }]}>{t.azkar.resetMenu}</Text>
      {/* The rows scroll on a small phone with large text; the title and «إلغاء» stay in view. */}
      <ScrollView testID="reset-rows" style={styles.scroll} contentContainerStyle={styles.rows}>
        {rows.map((r) => (
          <Pressable
            key={r.id}
            testID={`reset-${r.id}`}
            accessibilityRole="button"
            accessibilityLabel={`${r.title}. ${r.hint}`}
            onPress={() => onPick(r.id)}
            style={({ pressed }) => [
              styles.row,
              r.danger ? { backgroundColor: warn.soft, borderColor: warn.ink, borderWidth: 1 } : { backgroundColor: pal.chip },
              pressed && styles.pressed,
            ]}
          >
            <View style={[styles.icon, { backgroundColor: r.danger ? warn.ink : pal.accent }]}>
              <Icon name={r.icon} size={22} color={r.danger ? pal.card : pal.onAccent} strokeWidth={2} />
            </View>
            <View style={styles.texts}>
              <Text style={[styles.rowTitle, { color: r.danger ? warn.ink : pal.ink }]}>{r.title}</Text>
              <Text style={[styles.hint, { color: pal.muted }]}>{r.hint}</Text>
            </View>
          </Pressable>
        ))}
      </ScrollView>
      <Pressable testID="reset-cancel" accessibilityRole="button" onPress={onClose} style={({ pressed }) => [styles.cancel, { backgroundColor: pal.chip }, pressed && styles.pressed]}>
        <Text style={[styles.cancelText, { color: pal.ink }]}>{t.azkar.resetCancel}</Text>
      </Pressable>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  handle: { width: 42, height: 5, borderRadius: 3, alignSelf: 'center', marginBottom: 2 },
  title: { fontFamily: FONTS.bold, fontSize: 18, lineHeight: 28, paddingHorizontal: 4 },
  scroll: { flexGrow: 0, flexShrink: 1 },
  rows: { gap: 10 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 16, padding: 12, minHeight: 64 },
  pressed: { opacity: 0.85 },
  icon: { width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  texts: { flex: 1, gap: 2 },
  rowTitle: { fontFamily: FONTS.bold, fontSize: 16, lineHeight: 24 },
  hint: { fontFamily: FONTS.regular, fontSize: 13, lineHeight: 20 },
  cancel: { borderRadius: RADIUS.control, minHeight: 48, alignItems: 'center', justifyContent: 'center', marginTop: 2 },
  cancelText: { fontFamily: FONTS.bold, fontSize: 16 },
});
