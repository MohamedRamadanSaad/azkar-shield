/**
 * The home bell (Mohamed, 18 Dec, design ب): the home warnings («لم تقرأ أذكار المساء بعد»،
 * «لم تُكمل درس طالب العلم اليوم») left the page for a bell beside the light/dark switch. A red
 * badge carries their number; the bell is gone when there is none.
 *
 * Slow motion only («ب بس متخليهاش تقيد وتطفي بسرعه»): the badge fades softly and back over about
 * three seconds, never a hard on/off. The bell swings twice when home opens or a new reminder appears,
 * then rests (Islamic review, 18 Dec: a swing every six seconds while home stays open, say on the
 * prayer times, turns a reminder into nagging).
 * Under reduced motion, in the background or once another screen opens (the bell unmounts), it
 * stands still with a steady red badge.
 *
 * Tapping it opens a small panel right under it, «تذكير اليوم» (the Islamic review: تذكير, from
 * ﴿وَذَكِّرْ﴾, rather than تنبيه, which reads as an alarm), one row per warning with the
 * card's own action. A tap outside closes it.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Animated, Easing, Modal, Pressable, StyleSheet, Text, useWindowDimensions, View, type HostInstance } from 'react-native';
import { dateKey } from '../../domain/sessions';
import { waitsToday } from '../../domain/talib';
import type { SessionKind } from '../../domain/types';
import { useApp } from '../../state/AppState';
import { hadithData, hadithReady } from '../hadithData';
import { deferral } from '../deferred';
import { useLoaded } from '../heavy';
import { useTalib } from '../talibData';
import { useUi } from '../useUi';
import { FONTS } from '../theme';
import { Chevron } from './Chevron';
import { ColorTile } from './ColorTile';
import { useCountdown } from './LiveCountdown';
import { shapeOf, useClock } from '../cycle';
import { touch, useTouched } from '../stage/bus';
import { spot } from '../tour/spots';
import { useReducedMotion } from '../useBreath';

/** The bell's red, light and dark alike (white on it reads at 4.6:1). */
export const BELL_RED = '#D93025';
/** One fade of the badge, down and back up (Mohamed: slow, not a quick blink). */
export const BADGE_FADE_MS = 2800;
/** How many small swings the bell gives when home opens or a new reminder appears, then it rests. */
export const SWING_TIMES = 2;
/** The pause between those swings. */
const SWING_GAP_MS = 500;
const SWING_MS = 700;
const FADE = shapeOf([[0, 1], [0.5, 0.35], [1, 1]], Easing.inOut(Easing.sin));
const PART = SWING_MS / (SWING_MS + SWING_GAP_MS);
const { inputRange, outputRange } = shapeOf([[0, 0], [0.25 * PART, 12], [0.55 * PART, -9.6], [0.8 * PART, 4.8], [PART, 0], [1, 0]]);
const SWING = { inputRange, outputRange: outputRange.map((d) => `${d}deg`) };

/** How long nothing is pressed on home before the hadiths of «طالب العلم» are read. */
export const TALIB_LOAD_MS = 4000;

export interface Warning {
  readonly key: string;
  readonly title: string;
  /** The countdown while the azkar time runs out («باقي ١٠ دقائق حتى المغرب»). */
  readonly detail?: string;
  readonly action: string;
  readonly onPress: () => void;
}

interface Props {
  readonly onOpenAzkar: (kind: SessionKind) => void;
  readonly onOpenTalib?: () => void;
}

/** «طالب العلم» counts only when a programme is on; its data loads only then. */
export function HomeBell(p: Props) {
  const { settings, now } = useApp();
  const talibOn = !!p.onOpenTalib && (settings.talib.on || settings.talibPrograms.some((x) => x.on));
  // The hadiths are megabytes: read once the home page has settled, never while the app opens (27 Dec), nor in the
  // first seconds, when he presses something: no press is answered while they are read (28 Dec). Until then the
  // bell goes by the lessons' own days. Once a day is enough: they give the day's reminder its words and question.
  const lang = settings.language;
  const today = dateKey(now);
  const s = settings.talib;
  const written = !s.on || (s.cue?.day === today && s.card?.day === today && (!s.quiz || s.quizCue?.day === today));
  useLoaded(() => !talibOn || written || hadithReady(lang), () => void hadithData(lang), TALIB_LOAD_MS, true);
  if (!talibOn) return <BellOf {...p} talibWaits={false} />;
  return !deferral.on || hadithReady(lang) ? <WithTalib {...p} /> : <BellOf {...p} talibWaits={[settings.talib, ...settings.talibPrograms].some((x) => waitsToday(x, today))} />;
}

function WithTalib(p: Props) {
  const { settings, now } = useApp();
  const v = useTalib();
  const today = dateKey(now);
  const waits = v.waiting || settings.talibPrograms.some((x) => waitsToday(x, today));
  return <BellOf {...p} talibWaits={waits} />;
}

function BellOf({ onOpenAzkar, onOpenTalib, talibWaits }: Props & { talibWaits: boolean }) {
  const { snapshot, clock } = useApp();
  const { t, f } = useUi();
  const alert = snapshot.azkarAlert;
  const sessionDone = snapshot.summary.doneCount >= snapshot.summary.total;
  // The same rule as the card it replaces: from the session's start until it is read.
  const azkarDue = alert.level !== 'none' || !sessionDone;
  const left = useCountdown(alert.endsAtMs ?? snapshot.next.atMs, clock, f);
  const kind = snapshot.session.kind;
  const warnings: Warning[] = [];
  if (azkarDue)
    warnings.push({
      key: 'azkar',
      title: t.azkar.pending(kind),
      detail: alert.level === 'urgent' && alert.endsAtMs !== null ? t.home.alertLeft(left.phrase, alert.endsLabel) : undefined,
      action: t.azkar.readNow,
      onPress: () => onOpenAzkar(kind),
    });
  if (talibWaits && onOpenTalib) warnings.push({ key: 'talib', title: t.talib.notDone, action: t.talib.notDoneGo, onPress: onOpenTalib });
  const waits = JSON.stringify(warnings.map(({ key, title }) => ({ key, title })));
  useEffect(() => touch({ waits: JSON.parse(waits) as { key: string; title: string }[] }), [waits]);
  useEffect(() => () => touch({ waits: [] }), []);
  return <Bell warnings={warnings} />;
}

/** The bell itself, for any list of warnings (tests and the gallery pass their own). */
export function Bell({ warnings }: { readonly warnings: readonly Warning[] }) {
  const { t, f, tokens: c, rtl } = useUi();
  const [open, setOpen] = useState(false);
  const [anchor, setAnchor] = useState<{ x: number; y: number; w: number; h: number } | null>(null);
  const ref = useRef<HostInstance | null>(null);
  const place = useCallback((node: HostInstance | null) => {
    ref.current = node;
    spot('home-bell')(node);
  }, []);
  const { width: screenW } = useWindowDimensions();
  const still = useReducedMotion();
  const [active, setActive] = useState(AppState.currentState !== 'background');
  const count = warnings.length;
  const moving = count > 0 && !still && active;
  const fade = useClock(moving, BADGE_FADE_MS).interpolate(FADE);
  // A new warning swings it again, and the hand of the sheikh of «الإعلان المتحرك».
  const { rang, asked } = useTouched();
  const rotate = useClock(moving, SWING_MS + SWING_GAP_MS, SWING_TIMES, count + 100 * rang).interpolate(SWING);

  useEffect(() => {
    const sub = AppState.addEventListener?.('change', (s) => setActive(s === 'active'));
    return () => sub?.remove();
  }, []);

  useEffect(() => {
    if (count === 0) setOpen(false);
  }, [count]);

  const show = () => {
    const node = ref.current;
    node?.measureInWindow?.((x: number, y: number, w: number, h: number) => setAnchor({ x, y, w, h }));
    setOpen(true);
  };
  const first = useRef(asked);
  useEffect(() => {
    if (asked !== first.current) show();
  }, [asked]); // eslint-disable-line react-hooks/exhaustive-deps

  if (count === 0) return null;
  const label = t.topBar.alertsA11y(f.num(count));
  const panelW = Math.min(300, screenW - 24);
  // Under the bell, kept on the screen.
  const left = anchor ? Math.max(12, Math.min(screenW - panelW - 12, anchor.x + anchor.w / 2 - panelW / 2)) : 12;
  const caret = anchor ? Math.max(14, Math.min(panelW - 26, anchor.x + anchor.w / 2 - left - 7)) : panelW / 2;
  return (
    <>
      <Pressable ref={place} collapsable={false} testID="home-bell" accessibilityRole="button" accessibilityLabel={label} onPress={show} style={styles.btn} hitSlop={4}>
        <Animated.View testID="home-bell-icon" style={{ transform: [{ rotate }] }}>
          <ColorTile icon="bell" color={c.ink} size={44} iconSize={21} background={c.card} />
        </Animated.View>
        <Animated.View testID="home-bell-badge" style={[styles.badge, { backgroundColor: BELL_RED, borderColor: c.bg, opacity: fade }]}>
          <Text allowFontScaling={false} style={styles.badgeText}>{f.num(count)}</Text>
        </Animated.View>
      </Pressable>
      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)} statusBarTranslucent>
        <Pressable testID="home-bell-outside" accessibilityLabel={t.common.close} style={StyleSheet.absoluteFill} onPress={() => setOpen(false)} />
        <View
          testID="home-bell-panel"
          // A modal sits outside the screen's own direction: the panel sets it again.
          style={[styles.panel, { top: (anchor ? anchor.y + anchor.h : 60) + 10, left, width: panelW, direction: rtl ? 'rtl' : 'ltr', backgroundColor: c.card, borderColor: c.line, shadowColor: c.shadow }]}
        >
          <View style={[styles.caret, { left: caret, borderBottomColor: c.card }]} />
          <Text accessibilityRole="header" style={[styles.panelTitle, { color: c.ink }]}>{t.topBar.alerts}</Text>
          {warnings.map((w, i) => (
            <Pressable
              key={w.key}
              testID={`home-bell-row-${w.key}`}
              accessibilityRole="button"
              accessibilityLabel={w.detail ? `${w.title}${t.common.comma}${w.detail}` : w.title}
              accessibilityHint={w.action}
              onPress={() => {
                setOpen(false);
                w.onPress();
              }}
              style={({ pressed }) => [styles.row, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: c.line }, pressed && { opacity: 0.7 }]}
            >
              <View style={[styles.dot, { backgroundColor: BELL_RED }]} />
              <View style={styles.texts}>
                <Text style={[styles.rowTitle, { color: c.ink }]}>{w.title}</Text>
                {w.detail ? <Text testID={`home-bell-row-${w.key}-detail`} style={[styles.detail, { color: c.muted }]}>{w.detail}</Text> : null}
              </View>
              <View style={styles.go}>
                <Text numberOfLines={1} style={[styles.goText, { color: c.mode === 'dark' ? '#FF8A80' : BELL_RED }]}>{w.action}</Text>
                <Chevron direction={rtl ? 'left' : 'right'} color={c.mode === 'dark' ? '#FF8A80' : BELL_RED} size={14} />
              </View>
            </Pressable>
          ))}
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  btn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  badge: { position: 'absolute', top: -5, end: -5, minWidth: 20, height: 20, paddingHorizontal: 4, borderRadius: 10, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  badgeText: { color: '#FFFFFF', fontFamily: FONTS.bold, fontSize: 11, lineHeight: 14 },
  panel: { position: 'absolute', borderRadius: 16, borderWidth: StyleSheet.hairlineWidth, paddingHorizontal: 12, paddingTop: 10, paddingBottom: 4, elevation: 10, shadowOpacity: 0.18, shadowRadius: 14, shadowOffset: { width: 0, height: 6 } },
  caret: { position: 'absolute', top: -7, width: 0, height: 0, borderLeftWidth: 7, borderRightWidth: 7, borderBottomWidth: 7, borderLeftColor: 'transparent', borderRightColor: 'transparent' },
  panelTitle: { fontFamily: FONTS.bold, fontSize: 15, marginBottom: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 11, minHeight: 48 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  texts: { flex: 1, gap: 2 },
  rowTitle: { fontFamily: FONTS.regular, fontSize: 14, lineHeight: 21 },
  detail: { fontFamily: FONTS.regular, fontSize: 12.5, lineHeight: 18 },
  go: { flexDirection: 'row', alignItems: 'center', gap: 2, flexShrink: 0 },
  goText: { fontFamily: FONTS.bold, fontSize: 13 },
});
