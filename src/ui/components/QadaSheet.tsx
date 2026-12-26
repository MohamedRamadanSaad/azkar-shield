/**
 * Making up a missed dhikr from the stats: the dhikr of that day with a
 * counter for what was left unsaid. Once the count is reached it is recorded
 * as made up (it then leaves the most-missed list) and the sheet closes.
 */
import { useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { AZKAR } from '../../data/azkar';
import { zikrTranslation } from '../../data/azkarI18n';
import type { Lang, SessionKind } from '../../domain/types';
import { listSep, type Fmt } from '../../i18n/format';
import type { Strings } from '../../i18n/strings';
import { zikrTitle } from '../../i18n/zikr';
import { FONTS, sessionPalette, type Tokens, nastaliq } from '../theme';
import { useScreenSize } from '../useScreen';
import { BottomSheet } from './BottomSheet';
import { Icon } from './Icon';
import { sectionColor } from './ColorTile';
import { TapCounter } from './TapCounter';

export interface QadaItem {
  index: number;
  day: string;
  kind: SessionKind;
  left: number;
}

interface Props {
  item: QadaItem | null;
  onClose: () => void;
  /** Called once, when the count is reached. */
  onDone: (item: QadaItem) => void;
  tokens: Tokens;
  t: Strings;
  f: Fmt;
  lang: Lang;
  rtl: boolean;
  fontSize: number;
}

/** How long the "made up" note stays before the sheet closes. */
export const QADA_CLOSE_MS = 1400;

export function QadaSheet({ item, onClose, onDone, tokens: c, t, f, lang, rtl, fontSize }: Props) {
  const [said, setSaid] = useState(0);
  // The text scrolls in a box that leaves the counter on screen, even on short phones.
  const { height: screenH } = useScreenSize();
  const textMax = Math.max(120, Math.min(300, Math.round(screenH * 0.3)));
  const closing = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    setSaid(0);
    return () => {
      if (closing.current) clearTimeout(closing.current);
    };
  }, [item]);
  if (!item) return null;
  const zikr = AZKAR[item.index];
  const text = item.kind === 'e' && zikr.text.e ? zikr.text.e : zikr.text.m;
  const meaning = zikrTranslation(zikr.id, lang);
  const pal = sessionPalette(item.kind, c);
  const left = Math.max(0, item.left - said);
  const [y, m, d] = item.day.split('-').map(Number);

  const onTap = () => {
    if (left === 0) return;
    setSaid((n) => n + 1);
    if (left === 1) {
      onDone(item);
      closing.current = setTimeout(onClose, QADA_CLOSE_MS);
    }
  };

  return (
    <BottomSheet visible onClose={onClose} background={c.card} rtl={rtl} maxHeight="88%" testID="qada-sheet">
      <Text accessibilityRole="header" style={[styles.title, { color: c.ink }]}>{t.stats.qadaTitle}</Text>
      <View style={styles.when}>
        <Icon name={item.kind === 'm' ? 'sun' : 'moon'} size={16} color={sectionColor(item.kind === 'm' ? 'sun' : 'moon', c.accent)} strokeWidth={2.1} />
        <Text style={[styles.meta, { color: c.muted }]}>{`${f.gregorian(new Date(y, m - 1, d))}${listSep(lang)}${t.stats.missedKind[item.kind]}`}</Text>
      </View>
      <Text testID="qada-zikr-title" style={[styles.zikrTitle, { color: c.ink }]}>{zikrTitle(item.index, item.kind, lang)}</Text>
      <ScrollView style={[styles.textBox, { maxHeight: textMax }]} contentContainerStyle={styles.textPad}>
        <Text testID="qada-text" style={[styles.zikrText, { color: c.ink, fontSize, lineHeight: Math.round(fontSize * 1.85) }]}>{text}</Text>
        {meaning ? <Text style={[styles.meaning, { color: c.muted }, nastaliq(lang, 14)]}>{meaning.meaning}</Text> : null}
      </ScrollView>
      <View style={styles.counterRow}>
        {left === 0 ? (
          <Text testID="qada-done" style={[styles.done, { color: c.accent }]}>{t.stats.qadaDone}</Text>
        ) : null}
        <TapCounter
          testID="qada-counter"
          remaining={left}
          total={item.left}
          palette={pal}
          onPress={onTap}
          size={screenH < 700 ? 76 : 92}
          labels={{ tap: t.azkar.tap, done: t.azkar.doneTap, tapA11y: t.azkar.tapA11y, doneA11y: t.azkar.doneTapA11y, num: (n) => f.num(n) }}
        />
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  title: { fontFamily: FONTS.bold, fontSize: 18 },
  when: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  meta: { fontFamily: FONTS.regular, fontSize: 13, flexShrink: 1 },
  zikrTitle: { fontFamily: FONTS.bold, fontSize: 16, marginTop: 4 },
  textBox: { flexGrow: 0, flexShrink: 1 },
  textPad: { paddingVertical: 6, paddingHorizontal: 12, gap: 10 },
  zikrText: { fontFamily: FONTS.quran, textAlign: 'justify', writingDirection: 'rtl' },
  meaning: { fontFamily: FONTS.regular, fontSize: 14, lineHeight: 21 },
  counterRow: { alignItems: 'center', gap: 8, paddingTop: 6 },
  done: { fontFamily: FONTS.bold, fontSize: 14, textAlign: 'center' },
});
