/**
 * The adhan screen (domain/adhanScreen): opened by tapping the adhan notification, by the adhan
 * itself with «إظهار شاشة الأذان» on, or by opening the app while the adhan plays. Design أ
 * «المحراب المضيء» (Mohamed, 14 Dec): the sky of the prayer, the prayer and its time inside a
 * glowing gold mihrab arch; below, in one frosted card, who is calling and where, the sunnah of
 * answering the muezzin and the dua after the adhan; «إيقاف الأذان» silences it, «إغلاق» leaves it.
 */
import { useEffect, useRef, useState } from 'react';
import { Animated, BackHandler, Easing, Modal, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { prayerVibration } from '../../../modules/prayer-vibration';
import { callerAt } from '../../data/muezzins';
import { adhanOf } from '../../domain/adhanSound';
import { ADHAN_DUA } from '../../domain/adhanScreen';
import { SUNNAH_HADITH, sunnahKey } from '../../domain/sunnah';
import type { PrayerId } from '../../domain/types';
import { adhanSound as realSound, type AdhanSound } from '../../services/adhanPlayback';
import { useApp } from '../../state/AppState';
import { FONTS } from '../theme';
import { useUi } from '../useUi';
import { AdhanSky, MihrabArch } from './AdhanSky';

const GOLD = '#E9C46A';
const BARS = 7;

interface Props {
  readonly prayer: PrayerId | null;
  readonly onClose: () => void;
  readonly sound?: AdhanSound;
  /** «افتح الحديث» under the regular sunnah: opens its hadith (the screen closes). */
  readonly onOpenHadith?: (id: number) => void;
}

function Wave({ on }: { on: boolean }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!on) {
      v.stopAnimation();
      v.setValue(0);
      return;
    }
    const loop = Animated.loop(Animated.timing(v, { toValue: 1, duration: 1400, easing: Easing.linear, useNativeDriver: true }));
    loop.start();
    return () => loop.stop();
  }, [on, v]);
  return (
    <View style={styles.wave} testID={on ? 'adhan-wave-on' : 'adhan-wave-off'} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {Array.from({ length: BARS }, (_, i) => {
        const phase = i / BARS;
        const scaleY = v.interpolate({
          inputRange: [0, 0.25, 0.5, 0.75, 1].map((x) => x),
          outputRange: [0, 1, 2, 3, 4].map((k) => (on ? 0.35 + 0.65 * Math.abs(Math.sin((k / 4 + phase) * Math.PI * 2)) : 0.3)),
        });
        return <Animated.View key={i} style={[styles.bar, { transform: [{ scaleY }] }]} />;
      })}
    </View>
  );
}

export function AdhanScreen({ prayer, onClose, sound = realSound(), onOpenHadith }: Props) {
  const { settings, snapshot, now } = useApp();
  const { t, lang } = useUi();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  // null until the first check: the label waits for it rather than flicker.
  const [playing, setPlaying] = useState<boolean | null>(null);
  const soundRef = useRef(sound);

  // Is it still sounding? Checked on opening, then every few seconds (it ends by itself).
  useEffect(() => {
    if (!prayer) return;
    let alive = true;
    const check = () => soundRef.current.playing(prayer).then((p) => alive && setPlaying(p)).catch(() => undefined);
    check();
    const id = setInterval(check, 3000);
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, [prayer]);

  // While up: over the lock screen (when it came by itself at the adhan) and its notification gone.
  useEffect(() => {
    if (!prayer) return;
    prayerVibration.adhanScreenShown(true);
    return () => prayerVibration.adhanScreenShown(false);
  }, [prayer]);

  // Awake while the adhan sounds, so the screen does not go dark halfway (store review, 16 Dec).
  const sounding = !!prayer && playing !== false;
  useEffect(() => {
    if (!sounding) return;
    prayerVibration.keepScreenOn(true);
    return () => prayerVibration.keepScreenOn(false);
  }, [sounding]);

  useEffect(() => {
    if (!prayer) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      onClose();
      return true;
    });
    return () => sub.remove();
  }, [prayer, onClose]);

  if (!prayer) return null;
  const choice = adhanOf(settings, prayer);
  const muezzin = choice.kind === 'muezzin' ? callerAt(choice.muezzin, prayer) : null;
  const row = snapshot.prayers.find((p) => p.id === prayer);
  // The regular sunnah of this prayer, after the dua (Mohamed, 13 Dec): answering the muezzin comes first.
  const key = sunnahKey(prayer, now);
  const hadith = SUNNAH_HADITH[key];
  const stop = () => {
    setPlaying(false);
    soundRef.current.stop(prayer).catch(() => undefined);
  };

  return (
    <Modal visible transparent={false} animationType="fade" statusBarTranslucent navigationBarTranslucent onRequestClose={onClose}>
      <View style={styles.root} testID="adhan-screen">
        <StatusBar style="light" />
        <AdhanSky prayer={prayer} width={width} height={height} orbY={insets.top + 12 + 11} />
        {/* Everything reads in the scroll; the buttons stay in view below it, whatever the size. */}
        <ScrollView style={styles.scroll} contentContainerStyle={[styles.body, { paddingTop: insets.top + 12 }]} bounces={false}>
          <View style={styles.top}>
            <Text style={styles.brand} numberOfLines={1}>
              {t.appName}
            </Text>
            <Text style={styles.brand} numberOfLines={1}>
              {snapshot.place}
            </Text>
          </View>

          <MihrabArch width={Math.min(width * 0.72, 330, height * 0.36)}>
            {/* «حان الآن» only while it sounds; opened later it just names the adhan. */}
            <Text style={styles.label} testID="adhan-label" maxFontSizeMultiplier={1.3}>
              {playing === null ? ' ' : playing ? t.adhanScreen.now : t.adhanScreen.title}
            </Text>
            <Text style={styles.name} testID="adhan-prayer" accessibilityRole="header" maxFontSizeMultiplier={1.15} adjustsFontSizeToFit minimumFontScale={0.6} numberOfLines={1}>
              {t.prayers[prayer]}
            </Text>
            {row ? (
              <Text style={styles.time} testID="adhan-time" maxFontSizeMultiplier={1.3}>
                {row.time}
              </Text>
            ) : null}
          </MihrabArch>

          <View style={styles.sheet} testID="adhan-sheet">
            <View style={styles.place}>
              <View style={styles.placeText}>
                <Text style={styles.who} testID="adhan-muezzin" numberOfLines={2}>
                  {muezzin ? muezzin.name[lang] : t.adhanScreen.ownFile}
                </Text>
                {muezzin ? (
                  <Text style={styles.where} numberOfLines={2}>
                    {muezzin.place[lang]}
                  </Text>
                ) : null}
              </View>
              {playing ? <Wave on /> : null}
            </View>

            <Text style={styles.answer}>{t.adhanScreen.answer}</Text>
            <Text style={styles.dua} testID="adhan-dua-arabic">
              {ADHAN_DUA}
            </Text>
            {t.adhanScreen.meaning ? (
              <Text style={styles.meaning} testID="adhan-dua-meaning">
                {t.adhanScreen.meaning}
              </Text>
            ) : null}
            <Text style={styles.source}>{t.adhanScreen.duaSource}</Text>

            <View style={styles.sunnah} testID="adhan-sunnah">
              <Text style={styles.sunnahTitle} accessibilityRole="header">
                {t.sunnah.title}
              </Text>
              <Text style={styles.sunnahLine} testID="adhan-sunnah-line">
                {t.sunnah.lines[key]}
              </Text>
              <Text style={styles.source}>{t.sunnah.sources[key]}</Text>
              {hadith && onOpenHadith ? (
                <Pressable
                  testID="adhan-sunnah-open"
                  accessibilityRole="button"
                  onPress={() => onOpenHadith(Number(hadith))}
                  style={({ pressed }) => [styles.sunnahOpen, pressed && styles.pressed]}
                >
                  <Text style={styles.sunnahOpenText} maxFontSizeMultiplier={1.3}>
                    {t.sunnah.open}
                  </Text>
                </Pressable>
              ) : null}
            </View>
          </View>
        </ScrollView>

        <View style={[styles.buttons, { paddingBottom: insets.bottom + 14 }]}>
          {playing ? (
            <Pressable testID="adhan-stop" accessibilityRole="button" onPress={stop} style={({ pressed }) => [styles.btn, styles.stop, pressed && styles.pressed]}>
              <Text style={styles.stopText} maxFontSizeMultiplier={1.3}>
                {t.adhanScreen.stop}
              </Text>
            </Pressable>
          ) : null}
          <Pressable
            testID="adhan-close"
            accessibilityRole="button"
            onPress={onClose}
            style={({ pressed }) => [styles.btn, playing ? styles.close : styles.stop, playing && styles.closeNarrow, pressed && styles.pressed]}
          >
            <Text style={playing ? styles.closeText : styles.stopText} maxFontSizeMultiplier={1.3}>
              {t.adhanScreen.close}
            </Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#050a19' },
  scroll: { flex: 1 },
  body: { flexGrow: 1, paddingHorizontal: 16, paddingBottom: 14, gap: 14 },
  top: { flexDirection: 'row', justifyContent: 'space-between', gap: 44, paddingHorizontal: 4 },
  brand: { fontFamily: FONTS.medium, fontSize: 14, color: '#fff', opacity: 0.88, flexShrink: 1 },
  label: { fontFamily: FONTS.medium, fontSize: 15, color: '#fff', opacity: 0.9, textAlign: 'center' },
  name: { fontFamily: FONTS.bold, fontSize: 58, lineHeight: 80, color: '#fff', textAlign: 'center', textShadowColor: 'rgba(0,0,0,0.35)', textShadowRadius: 16 },
  time: { fontFamily: FONTS.semibold, fontSize: 21, color: GOLD, textAlign: 'center' },
  // One frosted card for who is calling, the sunnah and the dua.
  sheet: {
    gap: 10,
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: 24,
    backgroundColor: 'rgba(5,9,20,0.58)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.14)',
  },
  place: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.12)' },
  placeText: { flex: 1 },
  who: { fontFamily: FONTS.bold, fontSize: 16, color: '#fff' },
  where: { fontFamily: FONTS.regular, fontSize: 13, color: '#fff', opacity: 0.78 },
  wave: { flexDirection: 'row', alignItems: 'center', gap: 4, height: 30 },
  bar: { width: 4, height: 26, borderRadius: 2, backgroundColor: GOLD },
  answer: { fontFamily: FONTS.regular, fontSize: 14, lineHeight: 23, color: '#fff', opacity: 0.85, textAlign: 'center' },
  meaning: { fontFamily: FONTS.regular, fontSize: 14, lineHeight: 22, color: '#fff', opacity: 0.85, textAlign: 'center' },
  dua: { fontFamily: FONTS.quran, fontSize: 21, lineHeight: 38, color: '#fff', textAlign: 'center', writingDirection: 'rtl' },
  source: { fontFamily: FONTS.regular, fontSize: 12.5, color: '#fff', opacity: 0.75, textAlign: 'center' },
  sunnah: { gap: 6, paddingTop: 12, borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.12)', alignItems: 'center' },
  sunnahTitle: { fontFamily: FONTS.bold, fontSize: 16, color: GOLD, textAlign: 'center' },
  sunnahLine: { fontFamily: FONTS.medium, fontSize: 15, lineHeight: 25, color: '#fff', textAlign: 'center' },
  sunnahOpen: { marginTop: 4, minHeight: 44, paddingHorizontal: 18, borderRadius: 14, borderWidth: 1, borderColor: GOLD, alignItems: 'center', justifyContent: 'center' },
  sunnahOpenText: { fontFamily: FONTS.bold, fontSize: 14, color: GOLD, textAlign: 'center' },
  buttons: { flexDirection: 'row', gap: 10, paddingTop: 10, paddingHorizontal: 16, backgroundColor: 'rgba(5,9,20,0.92)' },
  btn: { flex: 1, minHeight: 54, borderRadius: 18, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12 },
  stop: { backgroundColor: GOLD },
  close: { backgroundColor: 'rgba(255,255,255,0.1)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.28)' },
  closeNarrow: { flex: 0.6 },
  pressed: { opacity: 0.85 },
  stopText: { fontFamily: FONTS.bold, fontSize: 17, color: '#1a1405', textAlign: 'center' },
  closeText: { fontFamily: FONTS.bold, fontSize: 16, color: '#fff', textAlign: 'center' },
});
