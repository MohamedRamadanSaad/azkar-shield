/**
 * First launch: a short tour before the app (Mohamed, 6 Dec: «أول ما نزّله معمول على وقت الرياض،
 * المفروض يظهر له ديالوج يستأذنه يفتح اللوكيشن … ويكون في journey يشرحله بسرعة الحاجات الرئيسية»).
 *
 * Six cards: welcome, the location (asks for it right there, so the prayer times follow the
 * reader's place instead of Riyadh), the azkar, the Quran, the adhan (asks for notifications),
 * the widgets. «تخطٍّ» or «ابدأ» ends it for good (settings.onboarded). The location can always be
 * set later in the settings; nothing here is required.
 */
import { asrOf } from '../../domain/prayerTimes';
import { useState } from 'react';
import { ActivityIndicator, Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useScreenSize } from '../useScreen';
import { makerGroup } from '../../domain/keepAlive';
import { KEEP_ALIVE_DEPS, KeepAliveTips, type KeepAliveDeps } from './KeepAliveTips';
import type { DeviceLocation } from '../../domain/types';
import { useApp } from '../../state/AppState';
import { FONTS, MIN_TOUCH, RADIUS } from '../theme';
import { locationLabel, useUi } from '../useUi';
import { ColorTile, SECTION_COLORS, tintOf } from './ColorTile';
import { QuranStarIcon } from './ColorIcons';
import { Icon } from './Icon';

type Step = 'welcome' | 'location' | 'azkar' | 'quran' | 'adhan' | 'widget';
export const ONBOARDING_STEPS: readonly Step[] = ['welcome', 'location', 'azkar', 'quran', 'adhan', 'widget'];

interface Props {
  readonly onRequestLocation: () => Promise<DeviceLocation | null>;
  readonly onAskNotifications?: () => Promise<boolean>;
  readonly keepDeps?: KeepAliveDeps;
}

const ART = 116;

export function Onboarding({ onRequestLocation, onAskNotifications, keepDeps = KEEP_ALIVE_DEPS }: Props) {
  const { settings, updateSettings } = useApp();
  const { t, rtl, tokens: c } = useUi();
  const o = t.onboarding;
  const keepGroup = makerGroup(keepDeps.maker());
  const insets = useSafeAreaInsets();
  // On short phones and with a large system font the card's text pushed the location button below
  // the fold (audit, 6 Dec): the artwork shrinks there, and the texts grow at most a little.
  const { height: screenH, fontScale } = useScreenSize();
  const a = screenH < 700 || fontScale > 1.15 ? 72 : screenH < 820 ? 96 : ART;
  const box = { width: a, height: a, borderRadius: Math.round(a * 0.27) };
  const [i, setI] = useState(0);
  const [loc, setLoc] = useState<'idle' | 'busy' | 'done' | 'failed'>('idle');
  const [notif, setNotif] = useState<'idle' | 'done' | 'failed'>('idle');
  const step = ONBOARDING_STEPS[i];
  const last = i === ONBOARDING_STEPS.length - 1;
  const dark = c.mode === 'dark';

  const finish = () => updateSettings((s) => ({ ...s, onboarded: true }));
  const next = () => (last ? finish() : setI(i + 1));

  const useLocation = async () => {
    setLoc('busy');
    const got = await onRequestLocation();
    if (!got) {
      setLoc('failed');
      return;
    }
    const { method, ...location } = got;
    updateSettings((s) => ({ ...s, location, method: method ?? s.method, asr: method ? asrOf(method) : s.asr }));
    setLoc('done');
  };

  const askNotifications = async () => {
    const ok = onAskNotifications ? await onAskNotifications() : false;
    setNotif(ok ? 'done' : 'failed');
  };

  const art = (() => {
    switch (step) {
      case 'welcome':
        // eslint-disable-next-line @typescript-eslint/no-require-imports
        return <Image source={require('../../../assets/icon.png')} style={[styles.appIcon, box]} accessibilityIgnoresInvertColors />;
      case 'location':
        return <Tile size={a} icon="pin" color={SECTION_COLORS.qibla} dark={dark} />;
      case 'azkar':
        return <Tile size={a} icon="azkar" color={SECTION_COLORS.azkar} dark={dark} />;
      case 'quran':
        return (
          <View style={[styles.tile, box, { backgroundColor: tintOf(SECTION_COLORS.quran, dark) }]}>
            <QuranStarIcon size={Math.round(a * 0.62)} color={SECTION_COLORS.quran} />
          </View>
        );
      case 'adhan':
        return <Tile size={a} icon="bell" color={SECTION_COLORS.home} dark={dark} />;
      default:
        return <Tile size={a} icon="home" color={SECTION_COLORS.hisn} dark={dark} />;
    }
  })();

  const later = step === 'location' && loc !== 'done';
  const title = o[`${step}Title` as const];
  const body = o[`${step}Body` as const];

  return (
    <View
      testID="onboarding"
      style={[StyleSheet.absoluteFill, styles.root, { backgroundColor: c.bg, paddingTop: insets.top + 8, paddingBottom: insets.bottom + 12, direction: rtl ? 'rtl' : 'ltr' }]}
    >
      <View style={styles.top}>
        {!last ? (
          <Pressable testID="onboarding-skip" onPress={finish} hitSlop={8} style={styles.skip} accessibilityRole="button">
            <Text style={[styles.skipText, { color: c.muted }]}>{o.skip}</Text>
          </Pressable>
        ) : (
          <View style={styles.skip} />
        )}
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {art}
        <Text testID={`onboarding-title-${step}`} maxFontSizeMultiplier={1.2} style={[styles.title, { color: c.ink }]}>
          {title}
        </Text>
        {/* The location button comes before the explanation, so it stays on screen on short phones. */}
        {step === 'location' ? (
          <View style={styles.actions}>
            <View style={[styles.place, { backgroundColor: c.card, borderColor: c.line }]}>
              <Icon name="pin" size={16} color={c.accent} />
              <Text testID="onboarding-place" style={[styles.placeText, { color: c.ink }]} numberOfLines={2}>
                {`${o.locCurrent} ${locationLabel(settings)}`}
              </Text>
            </View>
            {loc === 'done' ? (
              <Text testID="onboarding-loc-done" style={[styles.note, { color: c.accent }]}>{o.locDone}</Text>
            ) : (
              <Pressable
                testID="onboarding-use-location"
                onPress={useLocation}
                disabled={loc === 'busy'}
                style={[styles.primary, { backgroundColor: c.accent }]}
                accessibilityRole="button"
              >
                {loc === 'busy' ? <ActivityIndicator color={c.onAccent} /> : <Icon name="pin" size={18} color={c.onAccent} />}
                <Text style={[styles.primaryText, { color: c.onAccent }]}>{loc === 'busy' ? o.locBusy : o.locUse}</Text>
              </Pressable>
            )}
            {loc === 'failed' ? <Text testID="onboarding-loc-failed" style={[styles.note, { color: c.muted }]}>{o.locFailed}</Text> : null}
          </View>
        ) : null}
        <Text maxFontSizeMultiplier={1.2} style={[styles.body, { color: c.muted }]}>{body}</Text>

        {step === 'adhan' && onAskNotifications ? (
          <View style={styles.actions}>
            {notif === 'done' ? (
              <Text testID="onboarding-notif-done" style={[styles.note, { color: c.accent }]}>{o.notifDone}</Text>
            ) : (
              <Pressable testID="onboarding-notif" onPress={askNotifications} style={[styles.primary, { backgroundColor: c.accent }]} accessibilityRole="button">
                <Icon name="bell" size={18} color={c.onAccent} />
                <Text style={[styles.primaryText, { color: c.onAccent }]}>{o.notifAllow}</Text>
              </Pressable>
            )}
            {notif === 'failed' ? <Text style={[styles.note, { color: c.muted }]}>{o.notifFailed}</Text> : null}
            {/* Phones that stop apps in the background: their own settings, so the adhan keeps working (8 Dec). */}
            {keepGroup !== 'other' ? <KeepAliveTips deps={keepDeps} testID="onboarding-keep" /> : null}
          </View>
        ) : null}
      </ScrollView>

      <View style={styles.dots} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        {ONBOARDING_STEPS.map((s, k) => (
          <View key={s} style={[styles.dot, { backgroundColor: k === i ? c.accent : c.line, width: k === i ? 22 : 8 }]} />
        ))}
      </View>

      <View style={styles.nav}>
        {i > 0 ? (
          <Pressable testID="onboarding-back" onPress={() => setI(i - 1)} style={[styles.secondary, { borderColor: c.line }]} accessibilityRole="button">
            <Text style={[styles.secondaryText, { color: c.ink }]}>{o.back}</Text>
          </Pressable>
        ) : null}
        {/* While the location is not set, "Later" is the quiet choice and "Use my location" the main one. */}
        <Pressable
          testID={last ? 'onboarding-start' : 'onboarding-next'}
          onPress={next}
          style={[styles.next, later ? [styles.secondary, { flex: 2, borderColor: c.line }] : { backgroundColor: c.accent }]}
          accessibilityRole="button"
        >
          <Text maxFontSizeMultiplier={1.2} style={[later ? styles.secondaryText : styles.primaryText, { color: later ? c.ink : c.onAccent }]}>
            {last ? o.start : later ? o.locLater : o.next}
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

function Tile({ icon, color, dark, size }: { icon: 'pin' | 'azkar' | 'bell' | 'home'; color: string; dark: boolean; size: number }) {
  return (
    <View style={[styles.tile, { width: size, height: size, borderRadius: Math.round(size * 0.27), backgroundColor: tintOf(color, dark) }]}>
      <ColorTile icon={icon} color={color} size={size * 0.7} iconSize={Math.round(size * 0.48)} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { zIndex: 50, elevation: 50, paddingHorizontal: 22 },
  top: { flexDirection: 'row', justifyContent: 'flex-end' },
  skip: { minHeight: MIN_TOUCH, minWidth: 64, alignItems: 'center', justifyContent: 'center' },
  skipText: { fontFamily: FONTS.semibold, fontSize: 15 },
  content: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', gap: 12, paddingVertical: 8 },
  appIcon: { width: ART, height: ART, borderRadius: 28 },
  tile: { width: ART, height: ART, borderRadius: 32, alignItems: 'center', justifyContent: 'center' },
  title: { fontFamily: FONTS.bold, fontSize: 22, lineHeight: 32, textAlign: 'center', marginTop: 4 },
  body: { fontFamily: FONTS.regular, fontSize: 15.5, lineHeight: 25, textAlign: 'center', maxWidth: 440 },
  actions: { alignSelf: 'stretch', alignItems: 'center', gap: 10, marginTop: 6 },
  place: { flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1, borderRadius: RADIUS.control, paddingHorizontal: 14, paddingVertical: 10, maxWidth: '100%' },
  placeText: { fontFamily: FONTS.medium, fontSize: 14.5, flexShrink: 1 },
  primary: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 50, borderRadius: RADIUS.pill, paddingHorizontal: 24, alignSelf: 'stretch', maxWidth: 420 },
  primaryText: { fontFamily: FONTS.bold, fontSize: 16 },
  note: { fontFamily: FONTS.medium, fontSize: 14.5, lineHeight: 22, textAlign: 'center' },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 6, marginVertical: 10 },
  dot: { height: 8, borderRadius: 4 },
  nav: { flexDirection: 'row', gap: 10 },
  secondary: { flex: 1, minHeight: 50, borderRadius: RADIUS.pill, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  secondaryText: { fontFamily: FONTS.semibold, fontSize: 16 },
  next: { flex: 2, minHeight: 50, borderRadius: RADIUS.pill, alignItems: 'center', justifyContent: 'center' },
});
