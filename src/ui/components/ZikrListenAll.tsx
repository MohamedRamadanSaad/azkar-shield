/**
 * «استماع متواصل» (Mohamed, 28 Dec: «زر استمرار مرة واحدة لكل ذكر، أو استمرار مع تكرار كل ذكر عدد مراته»):
 * a round button beside «استمع» that asks which of the two, then reads from the card on view to the
 * end of the list while the cards move with the voice. While it reads, the button stops it.
 */
import { useState, useSyncExternalStore } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { stopZikr, zikrVoice } from '../../services/zikrVoice';
import { FONTS, RADIUS, type Palette } from '../theme';
import { useUi } from '../useUi';
import { BottomSheet } from './BottomSheet';
import { Icon, type IconName } from './Icon';

interface Props {
  readonly palette: Palette;
  readonly onPlay: (times: boolean) => void;
  /** For the screen gallery: the sheet open. */
  readonly initialOpen?: boolean;
}

const reading = () => zikrVoice.state().mode === 'list';

export function ZikrListenAll({ palette: pal, onPlay, initialOpen = false }: Props) {
  const { t, rtl } = useUi();
  const on = useSyncExternalStore(zikrVoice.subscribe, reading);
  const [open, setOpen] = useState(initialOpen);
  const rows: { times: boolean; icon: IconName; title: string; hint: string }[] = [
    { times: false, icon: 'listenAll', title: t.azkar.listenOnce, hint: t.azkar.listenOnceHint },
    { times: true, icon: 'repeat', title: t.azkar.listenTimes, hint: t.azkar.listenTimesHint },
  ];
  return (
    <>
      <Pressable
        testID="zikr-listen-all"
        accessibilityRole="button"
        accessibilityLabel={on ? t.azkar.listenAllStop : t.azkar.listenAll}
        onPress={() => (on ? stopZikr() : setOpen(true))}
        style={({ pressed }) => [styles.button, { backgroundColor: on ? pal.accent : pal.chip }, pressed && styles.pressed]}
      >
        <Icon name={on ? 'stop' : 'listenAll'} size={20} color={on ? pal.onAccent : pal.accent} fill={on ? pal.onAccent : 'none'} />
      </Pressable>
      <BottomSheet visible={open} onClose={() => setOpen(false)} background={pal.card} rtl={rtl} testID="listen-all-sheet">
        <Text accessibilityRole="header" style={[styles.title, { color: pal.ink }]}>{t.azkar.listenAll}</Text>
        <ScrollView style={styles.scroll} contentContainerStyle={styles.rows}>
          {rows.map((r) => (
            <Pressable
              key={r.title}
              testID={r.times ? 'listen-all-times' : 'listen-all-once'}
              accessibilityRole="button"
              accessibilityLabel={`${r.title}. ${r.hint}`}
              onPress={() => {
                setOpen(false);
                onPlay(r.times);
              }}
              style={({ pressed }) => [styles.row, { backgroundColor: pal.chip }, pressed && styles.pressed]}
            >
              <View style={[styles.icon, { backgroundColor: pal.accent }]}>
                <Icon name={r.icon} size={22} color={pal.onAccent} />
              </View>
              <View style={styles.texts}>
                <Text style={[styles.rowTitle, { color: pal.ink }]}>{r.title}</Text>
                <Text style={[styles.hint, { color: pal.muted }]}>{r.hint}</Text>
              </View>
            </Pressable>
          ))}
        </ScrollView>
      </BottomSheet>
    </>
  );
}

const styles = StyleSheet.create({
  button: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.8 },
  title: { fontFamily: FONTS.bold, fontSize: 18, lineHeight: 28, paddingHorizontal: 4 },
  scroll: { flexGrow: 0, flexShrink: 1 },
  rows: { gap: 10 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: RADIUS.control, padding: 12, minHeight: 64 },
  icon: { width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  texts: { flex: 1, gap: 2 },
  rowTitle: { fontFamily: FONTS.bold, fontSize: 16, lineHeight: 24 },
  hint: { fontFamily: FONTS.regular, fontSize: 13, lineHeight: 20 },
});
