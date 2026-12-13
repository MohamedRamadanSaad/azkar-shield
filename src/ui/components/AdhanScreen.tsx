/**
 * The adhan screen (domain/adhanScreen): opened by tapping the adhan notification, or by opening
 * the app while the adhan plays. The prayer and its time over the muezzin's mosque in the sky of
 * that prayer; who is calling and where; the sunnah of answering the muezzin and the dua after
 * the adhan; «إيقاف الأذان» silences it, «إغلاق» leaves it playing.
 */
import { useEffect, useRef, useState } from 'react';
import { Animated, BackHandler, Easing, Modal, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { prayerVibration } from '../../../modules/prayer-vibration';
import { muezzinById } from '../../data/muezzins';
import { adhanOf } from '../../domain/adhanSound';
import { ADHAN_DUA, sceneOf } from '../../domain/adhanScreen';
import type { PrayerId } from '../../domain/types';
import { adhanSound as realSound, type AdhanSound } from '../../services/adhanPlayback';
import { useApp } from '../../state/AppState';
import { FONTS } from '../theme';
import { useUi } from '../useUi';
import { AdhanScene } from './AdhanScene';

const GOLD = '#F2D58A';
const BARS = 7;

interface Props {
  readonly prayer: PrayerId | null;
  readonly onClose: () => void;
  readonly sound?: AdhanSound;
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

export function AdhanScreen({ prayer, onClose, sound = realSound() }: Props) {
  const { settings, snapshot } = useApp();
  const { t, lang } = useUi();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  // null until the first check: the label waits for it rather than flicker.
  const [playing, setPlaying] = useState<boolean | null>(null);
  // Where the words above and below sit, so the mosque is drawn between them.
  const [midEnd, setMidEnd] = useState<number | null>(null);
  const [bottomTop, setBottomTop] = useState<number | null>(null);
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
  const muezzin = choice.kind === 'muezzin' ? muezzinById(choice.muezzin) : null;
  const row = snapshot.prayers.find((p) => p.id === prayer);
  const stop = () => {
    setPlaying(false);
    soundRef.current.stop(prayer).catch(() => undefined);
  };

  return (
    <Modal visible transparent={false} animationType="fade" statusBarTranslucent navigationBarTranslucent onRequestClose={onClose}>
      <View style={styles.root} testID="adhan-screen">
        <StatusBar style="light" />
        <AdhanScene
          prayer={prayer}
          scene={sceneOf(muezzin?.id ?? null)}
          width={width}
          height={height}
          top={midEnd === null ? height * 0.33 : midEnd + 12}
          foot={bottomTop === null ? height * 0.6 : bottomTop - 6}
        />
        {/* Everything reads in the scroll; the buttons stay in view below it, whatever the size. */}
        <ScrollView style={styles.scroll} contentContainerStyle={[styles.body, { paddingTop: insets.top + 16 }]} bounces={false}>
          <View style={styles.top}>
            <Text style={styles.brand} numberOfLines={1}>
              {t.appName}
            </Text>
            <Text style={styles.brand} numberOfLines={1}>
              {snapshot.place}
            </Text>
          </View>

          <View style={styles.mid} onLayout={(e) => setMidEnd(e.nativeEvent.layout.y + e.nativeEvent.layout.height)}>
            {/* «حان الآن» only while it sounds; opened later it just names the adhan. */}
            <Text style={styles.label} testID="adhan-label" maxFontSizeMultiplier={1.3}>
              {playing === null ? ' ' : playing ? t.adhanScreen.now : t.adhanScreen.title}
            </Text>
            <Text style={styles.name} testID="adhan-prayer" accessibilityRole="header" maxFontSizeMultiplier={1.15} adjustsFontSizeToFit numberOfLines={1}>
              {t.prayers[prayer]}
            </Text>
            {row ? (
              <Text style={styles.time} testID="adhan-time" maxFontSizeMultiplier={1.3}>
                {row.time}
              </Text>
            ) : null}
          </View>

          {/* Room for the mosque on every phone: on short ones the dua scrolls rather than hide it. */}
          <View style={[styles.spacer, { minHeight: Math.round(height * 0.2) }]} />

          <View style={styles.bottom} onLayout={(e) => setBottomTop(e.nativeEvent.layout.y)}>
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
  body: { flexGrow: 1, paddingHorizontal: 20, paddingBottom: 12, gap: 12 },
  spacer: { flexGrow: 1, minHeight: 12 },
  top: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
  brand: { fontFamily: FONTS.medium, fontSize: 14, color: '#fff', opacity: 0.9, flexShrink: 1 },
  mid: { alignItems: 'center', marginTop: 4 },
  label: { fontFamily: FONTS.medium, fontSize: 16, color: '#fff', opacity: 0.92, textAlign: 'center' },
  name: { fontFamily: FONTS.bold, fontSize: 60, lineHeight: 84, color: '#fff', textAlign: 'center', textShadowColor: 'rgba(0,0,0,0.45)', textShadowRadius: 18 },
  time: { fontFamily: FONTS.medium, fontSize: 22, color: GOLD, textAlign: 'center' },
  bottom: { gap: 10 },
  place: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 18,
    backgroundColor: 'rgba(10,15,30,0.55)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.18)',
  },
  placeText: { flex: 1 },
  who: { fontFamily: FONTS.bold, fontSize: 16, color: '#fff' },
  where: { fontFamily: FONTS.regular, fontSize: 13, color: '#fff', opacity: 0.8 },
  wave: { flexDirection: 'row', alignItems: 'center', gap: 4, height: 30 },
  bar: { width: 4, height: 26, borderRadius: 2, backgroundColor: GOLD },
  answer: { fontFamily: FONTS.regular, fontSize: 15, lineHeight: 24, color: '#fff', opacity: 0.88, textAlign: 'center', marginTop: 4 },
  meaning: { fontFamily: FONTS.regular, fontSize: 14, lineHeight: 22, color: '#fff', opacity: 0.88, textAlign: 'center' },
  dua: { fontFamily: FONTS.quran, fontSize: 21, lineHeight: 38, color: '#fff', textAlign: 'center', writingDirection: 'rtl' },
  source: { fontFamily: FONTS.regular, fontSize: 13, color: '#fff', opacity: 0.85, textAlign: 'center' },
  buttons: { flexDirection: 'row', gap: 10, paddingTop: 10, paddingHorizontal: 20, backgroundColor: '#050a19' },
  btn: { flex: 1, minHeight: 54, borderRadius: 18, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12 },
  stop: { backgroundColor: GOLD },
  close: { backgroundColor: 'rgba(255,255,255,0.12)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.25)' },
  closeNarrow: { flex: 0.6 },
  pressed: { opacity: 0.85 },
  stopText: { fontFamily: FONTS.bold, fontSize: 17, color: '#1a1405', textAlign: 'center' },
  closeText: { fontFamily: FONTS.bold, fontSize: 16, color: '#fff', textAlign: 'center' },
});
