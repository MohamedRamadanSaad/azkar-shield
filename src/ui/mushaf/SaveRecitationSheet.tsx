/** «حفظ كتلاوة»: the recitation's settings kept under a name. */
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import type { ListenSettings } from '../../domain/quranSettings';
import { MAX_COUNT, STOP_AT, type Recitation, type StopAt } from '../../domain/recitations';
import { TOTAL_AYAHS } from '../../domain/wird';
import { BottomSheet } from '../components/BottomSheet';
import type { MushafColors } from './mushafArt';
import { useUi } from '../useUi';

import { styles } from './mushafStyles';
import { Choice, MushafStepper } from './MushafControls';

/** «حفظ كتلاوة»: the recitation's settings kept under a name; the same ayahs every time, or continuing in the same rhythm. */
export function SaveRecitationSheet(p: {
  c: MushafColors;
  range: { from: number; to: number } | null;
  listen: ListenSettings;
  rangeText: (a: number, b: number) => string;
  shortRef: (g: number) => string;
  defaultName: string;
  onClose: () => void;
  onSave: (r: Recitation) => void;
}) {
  const { t, rtl } = useUi();
  const { c } = p;
  const [name, setName] = useState('');
  const [continues, setContinues] = useState(true);
  const [count, setCount] = useState(10);
  const [stopAt, setStopAt] = useState<StopAt>('none');
  useEffect(() => {
    if (!p.range) return;
    setName(p.defaultName);
    setCount(Math.min(MAX_COUNT, p.range.to - p.range.from + 1));
  }, [p.range]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!p.range)
    return (
      <BottomSheet visible={false} onClose={p.onClose} background={c.card} rtl={rtl} testID="save-recitation">
        {null}
      </BottomSheet>
    );
  const { from, to } = p.range;
  const l = p.listen;
  const save = () =>
    p.onSave({
      id: `r${Date.now().toString(36)}`,
      name: name.trim() || p.defaultName,
      reciter: l.reciter,
      repeatAyah: l.repeatAyah,
      repeatRange: l.repeatRange,
      pause: l.pause,
      from,
      to,
      continues,
      count,
      stopAt,
      next: from,
    });
  const facts = [
    t.quran.listen.reciters[l.reciter],
    l.repeatAyah > 1 ? t.quran.rec.repeatFact(t.quran.listen.times(l.repeatAyah)) : null,
    l.pause ? t.quran.rec.pauseFact(t.quran.listen.pauseValue(l.pause)) : null,
    p.rangeText(from, to),
  ]
    .filter(Boolean)
    .join(t.common.comma);
  return (
    <BottomSheet visible onClose={p.onClose} background={c.card} rtl={rtl} testID="save-recitation">
      <ScrollView style={styles.sheetScroll} contentContainerStyle={styles.listenBody} keyboardShouldPersistTaps="handled">
        <Text style={[styles.sheetTitle, { color: c.ink }]}>{t.quran.rec.saveTitle}</Text>
        <Text style={[styles.section, { color: c.green }]}>{t.quran.rec.name}</Text>
        <TextInput testID="recitation-name" value={name} onChangeText={setName} maxLength={80} style={[styles.input, { color: c.ink, borderColor: c.line }]} />
        <Text style={[styles.hintStart, { color: c.muted }]}>{facts}</Text>
        <Text style={[styles.section, { color: c.green }]}>{t.quran.rec.whenDone}</Text>
        <Choice c={c} on={!continues} title={t.quran.rec.sameTitle} sub={t.quran.rec.sameSub(p.rangeText(from, to))} testID="recitation-same" onPress={() => setContinues(false)} />
        <Choice
          c={c}
          on={continues}
          title={t.quran.rec.contTitle}
          sub={t.quran.rec.contSub(p.shortRef(Math.min(from + count, TOTAL_AYAHS - 1)))}
          testID="recitation-continue"
          onPress={() => setContinues(true)}
        />
        {continues ? (
          <>
            <Text style={[styles.section, { color: c.green }]}>{t.quran.rec.each}</Text>
            <MushafStepper
              c={c}
              label={t.quran.rec.count}
              value={t.quran.ayatCount(count)}
              testID="recitation-count"
              onMinus={() => setCount(Math.max(1, count - 1))}
              onPlus={() => setCount(Math.min(MAX_COUNT, count + 1))}
              onLongMinus={() => setCount(Math.max(1, count - 10))}
              onLongPlus={() => setCount(Math.min(MAX_COUNT, count + 10))}
            />
            <Text style={[styles.rowLabel, { color: c.ink }]}>{t.quran.rec.stopLabel}</Text>
            <View style={styles.wrap}>
              {STOP_AT.map((u) => {
                const on = u === stopAt;
                return (
                  <Pressable
                    key={u}
                    testID={`stop-${u}`}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: on }}
                    onPress={() => setStopAt(u)}
                    style={[styles.chip, { backgroundColor: on ? c.green : c.chip }]}
                  >
                    <Text style={[styles.chipText, { color: on ? c.onGreen : c.ink }]}>{t.quran.rec.stopAt[u]}</Text>
                  </Pressable>
                );
              })}
            </View>
            <Text style={[styles.hintStart, { color: c.muted }]}>{t.quran.rec.stopHint}</Text>
          </>
        ) : null}
        <Pressable testID="recitation-save" accessibilityRole="button" onPress={save} style={[styles.markBtn, { backgroundColor: c.green }]}>
          <Text style={[styles.markText, { color: c.onGreen }]}>{t.quran.rec.save}</Text>
        </Pressable>
      </ScrollView>
    </BottomSheet>
  );
}

