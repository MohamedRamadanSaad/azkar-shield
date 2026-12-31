/**
 * «أذكار النوم» one at a time with the counter of the morning and evening azkar (Mohamed, 30 Dec: a user asked for
 * it). Opened from the misbaha's button and from «وصول سريع». The words, counts and references are the book's.
 */
import { useEffect, useRef, useState } from 'react';
import { Animated, Pressable, ScrollView, StyleSheet, Text, View, type ScrollViewInstance } from 'react-native';
import { hisnBook } from '../../data/hisnI18n';
import { SLEEP_CHAPTER } from '../../domain/quick';
import { freshSleep, nextSleep, SLEEP_AZKAR, type SleepProgress } from '../../domain/sleepAzkar';
import { QUICK_TEXT } from '../../i18n/quick';
import { zikrCountHaptic, zikrDoneHaptic } from '../../services/haptics';
import { loadSleep, saveSleep } from '../../services/storage';
import { useApp } from '../../state/AppState';
import { Chevron } from '../components/Chevron';
import { CountDirectionToggle } from '../components/CountDirectionToggle';
import { Fireworks } from '../components/Fireworks';
import { Icon } from '../components/Icon';
import { IconButton } from '../components/IconButton';
import { LockToggle } from '../components/LockToggle';
import { stripOffset } from '../components/MedallionStrip';
import { DhikrText } from '../components/DhikrText';
import { useSuras } from '../useSuras';
import { TapCounter } from '../components/TapCounter';
import { TopBar } from '../components/TopBar';
import { SEAM, TicketSeam, seamAt } from '../components/ZikrTicket';
import { FONTS, MIN_TOUCH, RADIUS, nastaliq } from '../theme';
import { useScreenSize } from '../useScreen';
import { useSwipeCards, type SwipeIntent } from '../useSwipeCards';
import { useUi } from '../useUi';
import { ADVANCE_DELAY_MS, LOCK_HINT_MS } from './AzkarScreen';

const CELL = 48;

export function SleepScreen({ onBack, load = loadSleep, save = saveSleep }: { onBack: () => void; load?: (now: Date) => Promise<SleepProgress>; save?: (p: SleepProgress) => Promise<void> }) {
  const { now, settings, updateSettings } = useApp();
  const { t, f, lang, rtl, tokens } = useUi();
  const w = QUICK_TEXT[lang];
  const pal = tokens;
  const own = hisnBook(lang)?.[SLEEP_CHAPTER];
  const { width: screenW, height: screenH } = useScreenSize();
  const short = screenH < 700;
  const [progress, setProgress] = useState<SleepProgress | null>(null);
  const [index, setIndex] = useState(0);
  const [looking, setLooking] = useState(false);
  useEffect(() => {
    let alive = true;
    load(now)
      .catch(() => freshSleep(now))
      .then((p) => {
        if (!alive) return;
        setProgress(p);
        setIndex(nextSleep(p.counts));
      });
    return () => {
      alive = false;
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const counts = progress?.counts ?? freshSleep(now).counts;
  const write = (next: readonly number[]) => {
    const p = { night: progress?.night ?? freshSleep(now).night, counts: next };
    setProgress(p);
    save(p).catch(() => undefined);
  };
  const last = SLEEP_AZKAR.length - 1;
  const zikr = SLEEP_AZKAR[index];
  const left = Math.max(0, zikr.count - counts[index]);
  const done = SLEEP_AZKAR.filter((z, i) => counts[i] >= z.count).length;
  const complete = !!progress && done === SLEEP_AZKAR.length && !looking;

  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const waiting = useRef<number | null>(null);
  const [hint, setHint] = useState<string | null>(null);
  const hintTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
    if (hintTimer.current) clearTimeout(hintTimer.current);
  }, []);
  const go = (to: number) => {
    if (timer.current) clearTimeout(timer.current);
    waiting.current = null;
    setIndex(Math.max(0, Math.min(last, to)));
  };
  const canGo = (i: SwipeIntent) => (i === 'next' ? index < last : index > 0);
  const swipe = useSwipeCards({ rtl, canGo, onSwipe: (i) => go(index + (i === 'next' ? 1 : -1)) });
  const step = (i: SwipeIntent) => {
    if (!canGo(i)) return;
    go(index + (i === 'next' ? 1 : -1));
    swipe.enter(i);
  };
  const suras = useSuras(index, zikr.text, left, zikr.count);
  const partY = useRef<number[]>([]);
  const textY = useRef(0);
  const countOn = (i: number) => {
    const rest = SLEEP_AZKAR[i].count - counts[i];
    if (rest <= 0) return;
    write(counts.map((n, k) => (k === i ? n + 1 : n)));
    if (rest === 1 && settings.vibration.zikrDone) zikrDoneHaptic();
    else if (settings.vibration.zikrCount) zikrCountHaptic();
    if (rest > 1 || i >= last) return;
    waiting.current = i + 1;
    timer.current = setTimeout(() => {
      waiting.current = null;
      setIndex(i + 1);
      swipe.enter('next');
    }, ADVANCE_DELAY_MS);
  };
  // A tap in the moment before the next dhikr comes is counted on it, not lost (as in the azkar).
  const tap = () => {
    const next = waiting.current;
    if (next !== null) {
      go(next);
      swipe.enter('next');
      return countOn(next);
    }
    if (left === 0) return step('next');
    if (suras.at !== undefined) {
      // The one to say now comes to the top of the card.
      scroller.current?.scrollTo?.({ y: suras.next ? textY.current + (partY.current[suras.next] ?? 0) - 8 : 0, animated: true });
      if (!suras.said()) {
        if (settings.vibration.zikrCount) zikrCountHaptic();
        return undefined;
      }
    }
    return countOn(index);
  };
  const say = (words: string) => {
    setHint(words);
    if (hintTimer.current) clearTimeout(hintTimer.current);
    hintTimer.current = setTimeout(() => setHint(null), LOCK_HINT_MS);
  };
  const anywhere = settings.tapAnywhere;
  const up = settings.countDirection === 'up';
  const again = () => {
    write(freshSleep(now).counts);
    setLooking(false);
    go(0);
  };

  const strip = useRef<ScrollViewInstance>(null);
  const [stripW, setStripW] = useState(0);
  const first = useRef(true);
  useEffect(() => {
    if (!stripW) return;
    strip.current?.scrollTo({ x: stripOffset(SLEEP_AZKAR.length, index, CELL, stripW, rtl), animated: !first.current });
    first.current = false;
  }, [index, stripW, rtl]);
  const scroller = useRef<ScrollViewInstance>(null);
  useEffect(() => scroller.current?.scrollTo?.({ y: 0, animated: false }), [index]);
  const [boxH, setBoxH] = useState(0);
  const numbers = SLEEP_AZKAR.map((z, i) => {
    const full = counts[i] >= z.count;
    const here = i === index;
    return (
      <Pressable key={i} testID={`sleep-at-${i}`} accessibilityRole="button" accessibilityLabel={t.azkar.position(i + 1, last + 1, done)} accessibilityState={{ selected: here, checked: full }} onPress={() => go(i)} style={styles.cell}>
        <View style={[styles.number, { backgroundColor: full ? '#F0C65A' : pal.card, borderColor: here ? pal.accent : full ? '#F0C65A' : pal.track }, here && styles.here]}>
          {full ? <Icon name="check" size={18} color="#3D2B00" strokeWidth={2.8} /> : <Text maxFontSizeMultiplier={1.1} style={[styles.numberText, { color: pal.ink }]}>{f.num(i + 1)}</Text>}
        </View>
      </Pressable>
    );
  });
  const meaning = own?.items[index];

  return (
    <View testID="sleep-screen" style={styles.fill}>
      <TopBar
        title={w.sleep}
        tokens={tokens}
        darkA11y={tokens.mode === 'dark' ? t.topBar.light : t.topBar.dark}
        onToggleDark={() => updateSettings((s) => ({ ...s, appearance: s.appearance === 'dark' ? 'light' : 'dark' }))}
        onBack={onBack}
        backA11y={t.common.back}
        extra={<IconButton testID="sleep-again" icon="restart" label={w.again} onPress={again} background={tokens.card} color={tokens.ink} />}
        extraFits
        rtl={rtl}
      />
      <ScrollView ref={strip} testID="sleep-strip" horizontal showsHorizontalScrollIndicator={false} onLayout={(e) => setStripW(e.nativeEvent.layout.width)} style={styles.strip} contentContainerStyle={styles.stripRow}>
        {rtl ? [...numbers].reverse() : numbers}
      </ScrollView>
      {complete ? (
        <View style={styles.fill}>
          <ScrollView testID="sleep-done" style={[styles.card, { backgroundColor: pal.card }]} contentContainerStyle={styles.done}>
            <View style={styles.moon}><Icon name="moon" size={44} color="#FFFFFF" strokeWidth={1.9} /></View>
            <Text style={[styles.doneTitle, { color: pal.ink }]}>{t.azkar.completeTitle}</Text>
            <Text style={[styles.doneText, { color: pal.muted }]}>{t.azkar.completeText(w.sleep, SLEEP_AZKAR.length)}</Text>
            <Pressable
              testID="sleep-look"
              accessibilityRole="button"
              onPress={() => {
                setLooking(true);
                go(0);
              }}
              style={[styles.secondary, { borderColor: pal.accent }]}
            >
              <Text style={[styles.secondaryText, { color: pal.chipInk }]}>{t.azkar.browseAgain}</Text>
            </Pressable>
          </ScrollView>
          <Fireworks />
        </View>
      ) : (
        <View testID="sleep-card" {...swipe.panHandlers} style={[styles.card, { backgroundColor: pal.card }]}>
          <Animated.View style={[styles.fill, swipe.style]}>
            <ScrollView ref={scroller} testID="sleep-scroll" style={styles.fill} contentContainerStyle={styles.grow} onLayout={(e) => setBoxH(e.nativeEvent.layout.height)}>
              <Pressable testID="sleep-tap" accessible={false} disabled={!anywhere} onPress={tap} style={styles.grow}>
                <View style={[styles.words, { minHeight: Math.max(0, seamAt(0, boxH) - SEAM / 2) }]}>
                  <Text testID="sleep-times" style={[styles.chip, { backgroundColor: pal.chip, color: pal.chipInk }]}>{f.times(zikr.count)}</Text>
                  <View onLayout={(e) => { textY.current = e.nativeEvent.layout.y; }}>
                    <DhikrText testID="sleep-arabic-text" text={zikr.text} size={settings.fontSize} lineHeight={Math.round(settings.fontSize * 1.85)} style={styles.dhikr} ink={pal.ink} accent={pal.chipInk} soft={pal.chip} part={suras.at} onPart={(i, y) => { partY.current[i] = y; }} />
                  </View>
                  {meaning ? <Text testID="sleep-meaning" style={[styles.meaning, { color: pal.ink }, nastaliq(lang, 14)]}>{meaning.text}</Text> : null}
                </View>
                <TicketSeam palette={pal} />
                <View style={styles.stub}>
                  <Text accessibilityRole="header" style={[styles.source, { color: pal.chipInk }]}>{w.source}</Text>
                  <Text testID="sleep-arabic-ref" style={[styles.ref, { color: pal.ink }]}>{meaning?.ref || zikr.ref}</Text>
                </View>
              </Pressable>
            </ScrollView>
          </Animated.View>
          {hint ? <Text testID="sleep-hint" numberOfLines={2} style={[styles.hint, { backgroundColor: pal.ink, color: pal.bg }]}>{hint}</Text> : null}
          <View style={[styles.foot, { borderTopColor: pal.track }]}>
            <Text testID="sleep-position" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={[styles.position, { color: pal.ink }]}>{t.azkar.position(index + 1, last + 1, done)}</Text>
            <View style={styles.controls}>
              <Pressable testID="sleep-prev" accessibilityRole="button" accessibilityLabel={t.azkar.prev} onPress={() => step('prev')} style={[styles.nav, { backgroundColor: pal.bg }]}>
                <Chevron direction={rtl ? 'right' : 'left'} color={pal.ink} />
              </Pressable>
              <CountDirectionToggle
                direction={up ? 'up' : 'down'}
                onToggle={() => {
                  updateSettings((s) => ({ ...s, countDirection: up ? 'down' : 'up' }));
                  say(up ? t.azkar.countDown : t.azkar.countUp);
                }}
                palette={pal}
                size={38}
                label={t.azkar.countDirection}
                hint={up ? t.azkar.countUp : t.azkar.countDown}
              />
              <TapCounter
                testID="sleep-counter"
                remaining={left}
                total={zikr.count}
                palette={pal}
                onPress={tap}
                size={short || screenW < 340 ? 72 : 84}
                labels={{ tap: t.azkar.tap, done: t.azkar.doneTap, tapA11y: t.azkar.tapA11y, doneA11y: t.azkar.doneTapA11y, num: (n: number) => f.num(n) }}
                countUp={up}
                parts={suras.parts}
                ofLabel={t.azkar.of}
              />
              <LockToggle
                open={anywhere}
                onToggle={() => {
                  updateSettings((s) => ({ ...s, tapAnywhere: !anywhere }));
                  say(anywhere ? t.azkar.tapAnywhereOff : t.azkar.tapAnywhereOn);
                }}
                palette={pal}
                size={38}
                label={t.azkar.tapAnywhere}
                hint={anywhere ? t.azkar.tapAnywhereOn : t.azkar.tapAnywhereOff}
              />
              <Pressable testID="sleep-next" accessibilityRole="button" accessibilityLabel={t.azkar.next} onPress={() => step('next')} style={[styles.nav, { backgroundColor: pal.bg }]}>
                <Chevron direction={rtl ? 'left' : 'right'} color={pal.ink} />
              </Pressable>
            </View>
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  grow: { flexGrow: 1 },
  // Laid out from the left and turned over in Arabic, like the medals of the azkar, so the place it scrolls to is one sum.
  strip: { flexGrow: 0, direction: 'ltr' },
  stripRow: { flexGrow: 1, justifyContent: 'center' },
  cell: { width: CELL, height: MIN_TOUCH + 4, alignItems: 'center', justifyContent: 'center' },
  number: { width: 38, height: 38, borderRadius: 19, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  here: { borderWidth: 3 },
  numberText: { fontFamily: FONTS.bold, fontSize: 15, lineHeight: 22 },
  card: { flex: 1, marginHorizontal: 14, marginVertical: 8, borderRadius: 20, overflow: 'hidden' },
  words: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 16, gap: 10 },
  chip: { alignSelf: 'flex-start', fontFamily: FONTS.semibold, fontSize: 13, lineHeight: 21, paddingHorizontal: 12, paddingVertical: 3, borderRadius: RADIUS.pill, overflow: 'hidden' },
  dhikr: { fontFamily: FONTS.quran, textAlign: 'justify', writingDirection: 'rtl' },
  meaning: { fontFamily: FONTS.regular, fontSize: 14, lineHeight: 24 },
  stub: { flexGrow: 1, gap: 2, paddingHorizontal: 16, paddingTop: 4, paddingBottom: 12 },
  source: { fontFamily: FONTS.bold, fontSize: 13, lineHeight: 21 },
  ref: { fontFamily: FONTS.regular, fontSize: 14, lineHeight: 25 },
  hint: { position: 'absolute', bottom: 134, alignSelf: 'center', width: 220, textAlign: 'center', fontFamily: FONTS.regular, fontSize: 12, paddingHorizontal: 10, paddingVertical: 6, borderRadius: RADIUS.pill, overflow: 'hidden' },
  foot: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 8 },
  position: { fontFamily: FONTS.bold, fontSize: 15, textAlign: 'center', paddingHorizontal: 14 },
  controls: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 10, paddingTop: 4, paddingBottom: 10 },
  nav: { width: MIN_TOUCH, height: MIN_TOUCH, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  done: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', gap: 14, padding: 24 },
  moon: { width: 88, height: 88, borderRadius: 44, backgroundColor: '#5B3FB5', alignItems: 'center', justifyContent: 'center' },
  doneTitle: { fontFamily: FONTS.bold, fontSize: 26, textAlign: 'center' },
  doneText: { fontFamily: FONTS.regular, fontSize: 15, lineHeight: 25, textAlign: 'center' },
  secondary: { minHeight: 48, alignSelf: 'stretch', paddingHorizontal: 18, paddingVertical: 8, borderRadius: RADIUS.control, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  secondaryText: { fontFamily: FONTS.semibold, fontSize: 14, textAlign: 'center', alignSelf: 'stretch' },
});
