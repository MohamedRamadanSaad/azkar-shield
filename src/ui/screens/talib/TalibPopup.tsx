/** طالب العلم: the reminder inside the app and the tile's stage line. */
import { Pressable, Text, View } from 'react-native';
import { STAGE_SIZE, itemsOfStage, shownStage } from '../../../domain/talib';
import { BottomSheet } from '../../components/BottomSheet';
import { SECTION_COLORS } from '../../components/ColorTile';
import type { TalibState } from '../../../domain/talib';
import { opening, useTalib } from '../../talibData';
import { useUi } from '../../useUi';
import { HADITH_TEXT, styles } from './shared';

// ---------------------------------------------------------------- the reminder inside the app

/**
 * Once a day, when the app opens on home with today's hadith (or reviews) waiting, a sheet with
 * its opening and «ابدأ الحفظ» (Mohamed: a reminder on the screen; inside the app, as Android
 * keeps pop-ups over other apps for apps that hold a special permission).
 */
export function TalibPopup({ onStart }: { onStart: (mode: 'new' | 'review') => void }) {
  const { t, tokens: c, rtl } = useUi();
  const v = useTalib();
  const item = v.nextNew[0] ?? v.due[0];
  const mode = v.nextNew[0] ? 'new' : 'review';
  const close = () => v.update((x) => ({ ...x, popupDay: v.today }));
  if (!item) return null;
  return (
    <BottomSheet visible onClose={close} background={c.card} rtl={rtl} testID="talib-popup">
      <Text accessibilityRole="header" style={[styles.h2, { color: c.ink }]}>{mode === 'new' ? t.talib.popupTitle : t.talib.notifReview}</Text>
      {/* Whose lesson it is, when the programme has a name (Mohamed, 26 Dec: each programme on its own). */}
      {v.s.title ? <Text testID="talib-popup-programme" style={[styles.small, { color: c.muted }]}>{v.s.title}</Text> : null}
      {item.kind === 'quran' ? (
        <Text testID="talib-opening-ref" style={[styles.label, { color: SECTION_COLORS.quran }]}>{item.lead}</Text>
      ) : (
        <Text testID="talib-opening-arabic" style={[styles.hadithLine, HADITH_TEXT, { color: c.ink }]}>{`«${opening(item.matn, 90)}»`}</Text>
      )}
      <View style={styles.row}>
        <Pressable
          testID="talib-popup-start"
          accessibilityRole="button"
          onPress={() => {
            close();
            onStart(mode);
          }}
          style={[styles.btn, styles.grow, { backgroundColor: c.accent }]}
        >
          <Text style={[styles.btnText, { color: c.onAccent }]}>{mode === 'new' ? t.talib.popupStart : t.talib.review}</Text>
        </Pressable>
        <Pressable testID="talib-popup-later" accessibilityRole="button" onPress={close} style={[styles.btn, styles.grow, { backgroundColor: c.chip }]}>
          <Text style={[styles.btnText, { color: c.ink }]}>{t.talib.popupLater}</Text>
        </Pressable>
      </View>
    </BottomSheet>
  );
}

// ---------------------------------------------------------------- the tile in «الأحاديث»

/** Where a programme is: «المرحلة الأولى، التأسيس، حفظت ٢ من ١٠», or what the programme is. */
export function useStageLine() {
  const { t, f, rtl } = useUi();
  return (p: TalibState) => {
    const stage = shownStage(p);
    const done = Math.min(STAGE_SIZE, itemsOfStage(p, stage).length);
    const names = t.talib.stageNames;
    return { done, line: t.talib.tileStage(`${t.talib.stage(stage)}${rtl ? '، ' : ', '}${names[Math.min(stage, names.length) - 1]}`, f.num(done)) };
  };
}
