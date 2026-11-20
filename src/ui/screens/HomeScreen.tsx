/** Home: date, next prayer, today's times, the active shield and the two azkar cards. */
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { formatGregorian, formatHijri, toArabicDigits } from '../../domain/arabic';
import { METHOD_NAMES } from '../../domain/prayerTimes';
import { ESSENTIAL_INDICES } from '../../domain/essentials';
import { subsetProgress } from '../../domain/progress';
import type { SessionKind } from '../../domain/types';
import { useApp } from '../../state/AppState';
import { MedallionBoard } from '../components/MedallionBoard';
import { LiveCountdown } from '../components/LiveCountdown';
import { Sapphire } from '../components/Sapphire';
import { Shield } from '../components/Shield';
import { FONTS, PALETTES, RADIUS } from '../theme';

const P = PALETTES.m;

interface Props {
  onOpenAzkar: (kind: SessionKind, essential?: boolean) => void;
}

export function HomeScreen({ onOpenAzkar }: Props) {
  const { now, clock, settings, snapshot, summaryFor } = useApp();
  const morning = summaryFor('m');
  const evening = summaryFor('e');
  const quick = subsetProgress(summaryFor(snapshot.session.kind), ESSENTIAL_INDICES);

  return (
    <ScrollView style={{ backgroundColor: P.bg }} contentContainerStyle={styles.content} testID="home-screen">
      <View style={styles.header}>
        <View style={styles.rowBetween}>
          <Text style={styles.muted}>{formatGregorian(now)}</Text>
          <Text style={styles.muted}>{`${settings.location.label} · ${settings.method === 'egyptian' ? 'المصرية' : METHOD_NAMES.ummalqura}`}</Text>
        </View>
        <Text style={styles.hijri}>{formatHijri(now)}</Text>
      </View>

      <View style={styles.nextCard} accessible accessibilityLabel={`الصلاة القادمة ${snapshot.next.name} ${snapshot.next.time}`}>
        <Text style={styles.nextLabel}>الصلاة القادمة</Text>
        <View style={styles.rowBetween}>
          <Text testID="next-name" style={styles.nextName}>{snapshot.next.name}</Text>
          <Text style={styles.nextTime}>{snapshot.next.time}</Text>
        </View>
        <View style={styles.rowBetween}>
          <Text testID="next-countdown" style={styles.nextLabel}>{snapshot.next.countdown}</Text>
          <LiveCountdown testID="next-clock" targetMs={snapshot.next.atMs} clock={clock} style={styles.liveClock} />
        </View>
      </View>

      <View style={styles.card}>
        {snapshot.prayers.map((p, i) => (
          <View key={p.id} style={[styles.prayerRow, i < snapshot.prayers.length - 1 && styles.divider]}>
            <Text style={[styles.prayerName, p.isNext && styles.nextText]}>{p.name}</Text>
            <Text style={[styles.prayerTime, p.isNext && styles.nextText]}>{p.time}</Text>
          </View>
        ))}
      </View>

      <Pressable
        testID="shield-card"
        accessibilityRole="button"
        accessibilityLabel={`${snapshot.title}، ${toArabicDigits(snapshot.summary.percent)} بالمئة`}
        onPress={() => onOpenAzkar(snapshot.session.kind)}
        style={[styles.shieldCard]}
      >
        <View style={styles.shieldRow}>
          <Shield percent={snapshot.summary.percent} size={96} idPrefix="home" />
          <View style={styles.shieldInfo}>
            <Text style={styles.shieldTitle}>{snapshot.title}</Text>
            <Text style={styles.shieldMuted}>
              {`${toArabicDigits(snapshot.summary.doneCount)} من ${toArabicDigits(snapshot.summary.total)} ذكرًا`}
            </Text>
            <Text style={styles.cheer}>{snapshot.cheer}</Text>
          </View>
        </View>
        <MedallionBoard
          testID="home-board"
          lit={snapshot.summary.lit}
          kind={snapshot.session.kind}
          palette={PALETTES.e}
          columns={8}
          size={34}
          gap={4}
        />
      </Pressable>

      <Pressable
        testID="open-essentials"
        accessibilityRole="button"
        accessibilityLabel={`مستعجل؟ الأذكار الأساسية، أُنجز ${toArabicDigits(quick.done)} من ${toArabicDigits(quick.total)}`}
        onPress={() => onOpenAzkar(snapshot.session.kind, true)}
        style={styles.quick}
      >
        <Sapphire size={30} radiant idPrefix="home-quick" />
        <View style={styles.quickInfo}>
          <Text style={styles.quickTitle}>مستعجل؟ الأذكار الأساسية</Text>
          <Text style={styles.quickSub}>{`${toArabicDigits(quick.done)} من ${toArabicDigits(quick.total)} · الأهم في دقائق`}</Text>
        </View>
      </Pressable>

      <View style={styles.azkarRow}>
        <AzkarCard
          testID="open-morning"
          title="أذكار الصباح"
          done={morning.doneCount}
          total={morning.total}
          kind="m"
          onPress={() => onOpenAzkar('m')}
        />
        <AzkarCard
          testID="open-evening"
          title="أذكار المساء"
          done={evening.doneCount}
          total={evening.total}
          kind="e"
          onPress={() => onOpenAzkar('e')}
        />
      </View>
    </ScrollView>
  );
}

function AzkarCard(props: { title: string; done: number; total: number; kind: SessionKind; onPress: () => void; testID: string }) {
  const pal = PALETTES[props.kind];
  const pct = props.total ? props.done / props.total : 0;
  return (
    <Pressable
      testID={props.testID}
      accessibilityRole="button"
      accessibilityLabel={`${props.title}، أُنجز ${toArabicDigits(props.done)} من ${toArabicDigits(props.total)}`}
      onPress={props.onPress}
      style={[styles.azkarCard, { backgroundColor: pal.card }]}
    >
      <Text style={[styles.azkarTitle, { color: pal.ink }]}>{props.title}</Text>
      <Text style={[styles.azkarSub, { color: pal.muted }]}>
        {`${toArabicDigits(props.total)} ذكرًا · تم ${toArabicDigits(props.done)}`}
      </Text>
      <View style={[styles.bar, { backgroundColor: pal.track }]}>
        <View style={[styles.barFill, { width: `${Math.round(pct * 100)}%`, backgroundColor: pal.accent }]} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  content: { padding: 20, paddingBottom: 32, gap: 16 },
  header: { gap: 4 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  muted: { fontFamily: FONTS.regular, fontSize: 13, color: P.muted },
  hijri: { fontFamily: FONTS.bold, fontSize: 24, color: P.ink },
  nextCard: { backgroundColor: P.accent, borderRadius: RADIUS.card, padding: 20, gap: 8 },
  nextLabel: { fontFamily: FONTS.regular, fontSize: 14, color: '#D4EDE3' },
  liveClock: { fontFamily: FONTS.bold, fontSize: 22, color: '#FFFFFF', fontVariant: ['tabular-nums'] },
  nextName: { fontFamily: FONTS.bold, fontSize: 34, color: '#FFFFFF' },
  nextTime: { fontFamily: FONTS.semibold, fontSize: 26, color: '#FFFFFF' },
  card: { backgroundColor: P.card, borderRadius: 20, paddingHorizontal: 16, paddingVertical: 4 },
  prayerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 44 },
  divider: { borderBottomWidth: 1, borderBottomColor: '#EDF1EF' },
  prayerName: { fontFamily: FONTS.medium, fontSize: 16, color: P.ink },
  prayerTime: { fontFamily: FONTS.medium, fontSize: 16, color: P.ink },
  nextText: { color: P.accent, fontFamily: FONTS.bold },
  shieldCard: { backgroundColor: '#141B2B', borderRadius: RADIUS.card, padding: 16, gap: 14 },
  shieldRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  shieldInfo: { flex: 1, gap: 4 },
  shieldTitle: { fontFamily: FONTS.bold, fontSize: 18, color: '#FFFFFF' },
  shieldMuted: { fontFamily: FONTS.regular, fontSize: 13, color: '#C5CBD6' },
  cheer: { fontFamily: FONTS.semibold, fontSize: 14, color: '#F6DC8C' },
  quick: { flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: '#0E2A66', borderRadius: 20, padding: 16, borderWidth: 1, borderColor: '#2F7BFF' },
  quickInfo: { flex: 1, gap: 2 },
  quickTitle: { fontFamily: FONTS.bold, fontSize: 16, color: '#FFFFFF' },
  quickSub: { fontFamily: FONTS.regular, fontSize: 13, color: '#BFDBFF' },
  azkarRow: { flexDirection: 'row', gap: 12 },
  azkarCard: { flex: 1, borderRadius: 20, padding: 16, gap: 8, minHeight: 110 },
  azkarTitle: { fontFamily: FONTS.bold, fontSize: 17 },
  azkarSub: { fontFamily: FONTS.regular, fontSize: 13 },
  bar: { height: 6, borderRadius: 3, overflow: 'hidden' },
  barFill: { height: 6, borderRadius: 3 },
});
