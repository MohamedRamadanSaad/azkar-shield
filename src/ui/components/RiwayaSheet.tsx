/**
 * «المصحف بروايات متعددة» (Mohamed, 15 Dec, design أ): the sheet the riwaya pill opens
 * at the top of the mushaf. The riwayat under their imams, all in the app (15 Dec: the packs
 * ship inside it). Choosing one the first time unpacks and checks it, then opens it.
 * Names are «ورش عن نافع», never «القراءات السبع».
 */
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { RIWAYAT, type ImamId, type RiwayaId } from '../../domain/riwayat';
import { download, isDownloading, isReady } from '../../services/riwayaPacks';
import { BottomSheet } from './BottomSheet';
import { FONTS, MIN_TOUCH } from '../theme';
import { useUi } from '../useUi';

export interface RiwayaSheetColors {
  readonly card: string;
  readonly ink: string;
  readonly muted: string;
  readonly line: string;
  readonly green: string;
  readonly onGreen: string;
  readonly chip: string;
}

interface Props {
  visible: boolean;
  current: RiwayaId;
  c: RiwayaSheetColors;
  /** A riwaya ready to read was chosen. */
  onChoose: (id: RiwayaId) => void;
  onClose: () => void;
}

type Stand = 'in' | 'ready' | 'absent' | 'busy' | 'failed';
const IMAMS: readonly ImamId[] = ['asim', 'nafi', 'abuamr', 'ibnkathir'];

export function RiwayaSheet({ visible, current, c, onChoose, onClose }: Props) {
  const { t, rtl } = useUi();
  const r = t.quran.riwayat;
  const [failed, setFailed] = useState<ReadonlySet<RiwayaId>>(new Set());
  const [tick, setTick] = useState(0);
  const refresh = () => setTick((n) => n + 1);
  useEffect(() => {
    if (visible) refresh();
  }, [visible]);

  const stand = (id: RiwayaId): Stand =>
    id === 'hafs' ? 'in' : isDownloading(id) ? 'busy' : isReady(id) ? 'ready' : failed.has(id) ? 'failed' : 'absent';
  const name = (id: RiwayaId) => {
    const w = RIWAYAT.find((x) => x.id === id);
    return r.of(r.names[id], r.imams[w?.imam ?? 'asim']);
  };

  const choose = (id: RiwayaId) => {
    const s = stand(id);
    if (s === 'busy') return;
    if (s === 'in' || s === 'ready') {
      onChoose(id);
      return;
    }
    setFailed((x) => new Set([...x].filter((y) => y !== id)));
    const job = download(id);
    refresh();
    job
      .then(() => {
        refresh();
        onChoose(id);
      })
      .catch(() => {
        setFailed((x) => new Set([...x, id]));
        refresh();
      });
  };

  return (
    <BottomSheet visible={visible} onClose={onClose} background={c.card} rtl={rtl} testID="riwaya-sheet">
      {/* Scrolls on short phones: seven rows, four imams and the source line are taller than 568. */}
      <ScrollView key={tick} style={styles.scroll} contentContainerStyle={styles.body}>
        <Text style={[styles.title, { color: c.ink }]}>{r.title}</Text>
        {/* What a riwaya is, for a reader meeting «مَلِكِ» without its alif (the Islamic review, 15 Dec). */}
        <Text testID="riwaya-about" style={[styles.about, { color: c.ink }]}>{r.about}</Text>
        <Text style={[styles.hint, { color: c.muted }]}>{r.hint}</Text>
        {IMAMS.map((imam) => (
          <View key={imam}>
            <Text style={[styles.imam, { color: c.muted }]}>{r.from(r.imams[imam])}</Text>
            {RIWAYAT.filter((x) => x.imam === imam).map(({ id }) => {
              const s = stand(id);
              const on = id === current;
              return (
                <View key={id} style={[styles.row, { borderBottomColor: c.line }]}>
                  <Pressable
                    testID={`riwaya-${id}`}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: on, busy: s === 'busy' }}
                    accessibilityLabel={name(id)}
                    onPress={() => choose(id)}
                    style={styles.main}
                  >
                    <View style={[styles.radio, { borderColor: on ? c.green : c.muted, borderWidth: on ? 6 : 2 }]} />
                    <Text style={[styles.name, { color: c.ink, fontFamily: on ? FONTS.bold : FONTS.regular }]}>{name(id)}</Text>
                    {s === 'busy' ? (
                      <View style={styles.okRow}>
                        <ActivityIndicator size="small" color={c.green} />
                        <Text testID={`riwaya-state-${id}`} style={[styles.ok, { color: c.muted }]}>{r.preparing}</Text>
                      </View>
                    ) : s === 'failed' ? (
                      <Text testID={`riwaya-state-${id}`} style={[styles.pill, styles.dl, { color: c.ink, borderColor: c.muted }]}>{r.failed}</Text>
                    ) : (
                      // Every riwaya ships with the app (15 Dec): nothing to download.
                      <Text testID={`riwaya-state-${id}`} style={[styles.pill, { color: c.green, backgroundColor: c.chip }]}>{r.inApp}</Text>
                    )}
                  </Pressable>
                </View>
              );
            })}
          </View>
        ))}
        <Text style={[styles.source, { color: c.muted }]}>{r.source}</Text>
      </ScrollView>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  // A few px either side, so a glyph's overhang is not cut at the scroll area's edge.
  scroll: { flexShrink: 1, marginHorizontal: -4 },
  body: { paddingBottom: 8, paddingHorizontal: 4 },
  title: { fontFamily: FONTS.bold, fontSize: 17, lineHeight: 26 },
  about: { fontFamily: FONTS.regular, fontSize: 13.5, lineHeight: 22, marginTop: 4 },
  hint: { fontFamily: FONTS.regular, fontSize: 12.5, lineHeight: 19, marginTop: 4 },
  imam: { fontFamily: FONTS.bold, fontSize: 12, lineHeight: 18, marginTop: 10 },
  row: { flexDirection: 'row', alignItems: 'center', borderBottomWidth: StyleSheet.hairlineWidth },
  main: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: MIN_TOUCH, paddingVertical: 6 },
  radio: { width: 20, height: 20, borderRadius: 10 },
  name: { flex: 1, fontSize: 15, lineHeight: 23 },
  pill: { fontFamily: FONTS.semibold, fontSize: 11.5, lineHeight: 17, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 3, overflow: 'hidden' },
  dl: { borderWidth: 1 },
  okRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  ok: { fontFamily: FONTS.semibold, fontSize: 12, lineHeight: 18 },
  remove: { width: MIN_TOUCH, height: MIN_TOUCH, alignItems: 'center', justifyContent: 'center' },
  source: { fontFamily: FONTS.regular, fontSize: 11.5, lineHeight: 18, marginTop: 10 },
});
