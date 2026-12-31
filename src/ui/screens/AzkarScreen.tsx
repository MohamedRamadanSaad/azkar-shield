/**
 * Azkar reader: one zikr at a time, a tap counter, the reward of each zikr,
 * and medallions that light up when done. The sapphire filter shows only the
 * essential azkar. When everything is done, the completion card encourages
 * doing more with the tahlil hadith and an open counter.
 */
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { Animated, Pressable, ScrollView, StyleSheet, Text, View, type ScrollViewInstance } from 'react-native';
import { AZKAR } from '../../data/azkar';
import { voiceOf, voiceTimes } from '../../data/azkarVoice';
import { userAzkar } from '../../domain/azkarCounts';
import { zikrMeaning, zikrTranslation } from '../../data/azkarI18n';
import { zikrTitle } from '../../i18n/zikr';
import { counted, visibleIndices } from '../../domain/essentials';
import { nextIncompleteIn, subsetProgress } from '../../domain/progress';
import type { SessionKind } from '../../domain/types';
import { REWARD_NAMES } from '../../i18n/strings';
import { useApp } from '../../state/AppState';
import { splitBasmala } from '../../domain/basmala';
import { moveZikrTo, playZikrList, stopZikr, zikrVoice } from '../../services/zikrVoice';
import { zikrCountHaptic, zikrDoneHaptic } from '../../services/haptics';
import { Chevron } from '../components/Chevron';
import { AzkarTimeLeft, timeLeftInHeader } from '../components/AzkarTimeLeft';
import { CountDirectionToggle } from '../components/CountDirectionToggle';
import { CountsEditor } from '../components/CountsEditor';
import { AzkarResetSheet, type ResetChoice } from '../components/AzkarResetSheet';
import { Icon } from '../components/Icon';
import { IconButton } from '../components/IconButton';
import { HEADER_PAD } from '../components/TopBar';
import { SECTION_COLORS } from '../components/ColorTile';
import { LockToggle } from '../components/LockToggle';
import { Fireworks } from '../components/Fireworks';
import { MedallionBoard } from '../components/MedallionBoard';
import { MedallionStrip } from '../components/MedallionStrip';
import { Segmented } from '../components/Segmented';
import { Sapphire } from '../components/Sapphire';
import { TapCounter } from '../components/TapCounter';
import { ZikrListen } from '../components/ZikrListen';
import { ZikrListenAll } from '../components/ZikrListenAll';
import { SEAM, TicketSeam, seamAt } from '../components/ZikrTicket';
import { FONTS, MIN_TOUCH, RADIUS, sessionPalette, nastaliq } from '../theme';
import { useScreenSize } from '../useScreen';
import { useStaged } from '../deferred';
import { useUi } from '../useUi';
import { useOnForeground } from '../useOnForeground';
import { useSwipeCards, type SwipeIntent } from '../useSwipeCards';

export const ADVANCE_DELAY_MS = 350;
export const LOCK_HINT_MS = 2200;
/** How long «أُعيد…» stays after a restart. */
export const RESET_TOAST_MS = 2400;
/** What the page draws of the voice: the dhikr read in the list and which of its times; not every fifth of a second. */
const voiceAt = () => {
  const v = zikrVoice.state();
  return v.mode === 'list' ? `${v.index} ${v.round} ${v.rounds}` : '';
};
const TAHLIL_INDEX = AZKAR.findIndex((z) => z.id === 'z32');

interface Props {
  initialKind: SessionKind;
  /** Open with the essentials filter on. */
  initialEssential?: boolean;
  /** Open on this dhikr (a medal tapped on the home page), even when it is already done. */
  initialAt?: number;
  /** For the screen gallery: the sheet of «استماع متواصل» open. */
  initialListenAll?: boolean;
}

export function AzkarScreen({ initialKind, initialEssential = false, initialAt, initialListenAll }: Props) {
  const { summaryFor, tap, reset, resetOne, resetDay, settings, updateSettings, extraToday, addExtra, snapshot, clock, openedAzkar } = useApp();
  const { t, f, lang, rtl, tokens } = useUi();
  const [kind, setKind] = useState<SessionKind>(initialKind);
  const [essentialOnly, setEssentialOnly] = useState(initialEssential);
  const [extraMode, setExtraMode] = useState(false);
  // After «تصفح الأذكار من جديد»: the cards are shown again, counts untouched.
  // A medal tapped on the home page opens its dhikr; if the session is already done, it opens browsing.
  // (Only then: an open session still ends on the closing screen once it is finished.)
  const [browsing, setBrowsing] = useState(
    () => initialAt !== undefined && subsetProgress(summaryFor(initialKind), counted(visibleIndices(initialEssential, userAzkar(settings), settings.order))).complete,
  );
  const [countsOpen, setCountsOpen] = useState(false);
  const summary = summaryFor(kind);
  // These azkar are open: their vibrating reminder stops (now, and on coming back to the app).
  useEffect(() => {
    openedAzkar(kind);
  }, [kind]);
  useOnForeground(() => openedAzkar(kind));
  // Opened again for the other list (from a reminder, say): show that one.
  useEffect(() => {
    if (initialKind === kind) return;
    setKind(initialKind);
    setExtraMode(false);
    setIndex(firstOpen(initialKind, essentialOnly));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialKind]);
  // The user's own order and essentials (set in «ترتيب الأذكار وعددها»).
  const azkar = userAzkar(settings);
  const visible = visibleIndices(essentialOnly, azkar, settings.order);
  const firstOpen = (k: SessionKind, onlyEssential: boolean) => {
    const list = visibleIndices(onlyEssential, azkar, settings.order);
    const next = nextIncompleteIn(summaryFor(k), list);
    // The opening line is read first while nothing of the session is done yet; never resumed to after.
    if (list.length > 0 && azkar[list[0]].kind === 'opening' && next === counted(list)[0]) return list[0];
    return next === -1 ? list[0] : next;
  };
  const [index, setIndex] = useState(() =>
    initialAt !== undefined && visibleIndices(initialEssential, azkar, settings.order).includes(initialAt) ? initialAt : firstOpen(initialKind, initialEssential),
  );
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  /** The dhikr the auto-advance is about to open, while it waits. */
  const pendingNext = useRef<number | null>(null);
  const hintTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [lockHint, setLockHint] = useState<string | null>(null);
  // The reward is always under the ticket's line; its proof and the book's note open under it. A new dhikr opens on its text.
  const [details, setDetails] = useState(false);
  const scroller = useRef<ScrollViewInstance>(null);
  const seamY = useRef(0);
  /** The details were just opened: once they are laid out, the line goes to the top, so they are read at once. */
  const toShow = useRef(false);
  const [headH, setHeadH] = useState(0);
  const [boxH, setBoxH] = useState(0);
  useEffect(() => {
    setDetails(false);
    scroller.current?.scrollTo?.({ y: 0, animated: false });
  }, [index, kind]);
  const toggleDetails = () => {
    toShow.current = !details;
    setDetails(!details);
  };
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
      if (hintTimer.current) clearTimeout(hintTimer.current);
    },
    [],
  );

  const stage = useStaged(1);
  const pal = sessionPalette(kind, tokens);
  // While this session's time is running out, the header counts down to its end.
  const alert = snapshot.azkarAlert;
  // The header holds the two-line pill only on wide phones (it shares the row
  // with the back button, the session switch and two icons); larger system
  // text needs a wider phone. Otherwise the countdown gets its own row.
  const { width: screenW, height: screenH, fontScale } = useScreenSize();
  const pillFits = timeLeftInHeader(screenW, fontScale);
  // «إعدادات الأذكار» sits beside the night button; on narrow phones a third icon
  // would squeeze the Morning/Evening switch, so there it moves to the filter row.
  const settingsInTop = screenW >= 360;
  // Short phones: a smaller counter leaves the text more room.
  const shortScreen = screenH < 700;
  // A short phone with large system text: the line under the dhikr's name (its reward, which is
  // under the ticket's line, and its kind) steps aside so the dhikr's own text keeps a few lines (audit, 21 Dec:
  // 320×568, font 1.3, one line of it showed).
  const tight = shortScreen && fontScale > 1.15;
  // A soft fade at the card's foot while more text lies below.
  const [moreBelow, setMoreBelow] = useState(false);
  const scrollBox = useRef({ box: 0, content: 0, y: 0 });
  const checkMore = () => {
    const b = scrollBox.current;
    setMoreBelow(b.content - b.box - b.y > 8);
  };
  const timeLeft = alert.level === 'urgent' && alert.endsAtMs !== null && alert.endsAt === (kind === 'm' ? 'sunrise' : 'maghrib') ? alert.endsAtMs : null;
  const zikr = azkar[index];
  const en = zikrTranslation(zikr.id, lang);
  const position = Math.max(0, visible.indexOf(index));
  // The opening line (z00) is read, not counted: it has no counter and no place in «الذكر ١ من …».
  const opening = zikr.kind === 'opening';
  const shown = counted(visible);
  const remaining = Math.max(0, zikr.repeat - summary.counts[index]);
  const progress = subsetProgress(summary, shown);
  const showDone = progress.complete && !browsing;
  const title = zikrTitle(index, kind, lang);
  const text = kind === 'e' && zikr.text.e ? zikr.text.e : zikr.text.m;
  const surah = splitBasmala(text);
  const voice = voiceOf(zikr, kind);
  // Where it comes from (the opening, z25, z26).
  const notice = en ? (en.notice ?? zikr.notice) : zikr.notice;
  const kindLabel = zikr.repeat > 1 ? `${t.azkar.kinds[zikr.kind]}${t.common.comma}${f.times(zikr.repeat)}` : t.azkar.kinds[zikr.kind];
  const listName = essentialOnly ? t.essentials : t.azkarTitle[kind];
  // When every dhikr of the session is done, the end screen is the final one
  // whatever the filter: no "continue with the rest", nothing is left.
  const allDone = summary.lit.length > 0 && summary.lit.every(Boolean);
  const doneIndices = counted(allDone ? visibleIndices(false, azkar, settings.order) : visible);
  const doneName = allDone ? t.azkarTitle[kind] : listName;
  const counterLabels = { tap: t.azkar.tap, done: t.azkar.doneTap, tapA11y: t.azkar.tapA11y, doneA11y: t.azkar.doneTapA11y, num: (n: number) => f.num(n) };
  // Reading side: "back/previous" points to the start edge.
  const startDir = rtl ? 'right' : 'left';
  const endDir = rtl ? 'left' : 'right';

  const goToPosition = (pos: number) => {
    // Moving by hand cancels a pending auto-advance.
    if (timer.current) clearTimeout(timer.current);
    pendingNext.current = null;
    const to = visible[Math.max(0, Math.min(visible.length - 1, pos))];
    setIndex(to);
    moveZikrTo(to);
  };
  // Swipe, the arrows and the auto-advance all move the same way: the next
  // card glides in from the end side, the previous one from the start side.
  const canGo = (intent: SwipeIntent) => (intent === 'next' ? position < visible.length - 1 : position > 0);
  const swipe = useSwipeCards({ rtl, canGo, onSwipe: (intent) => goToPosition(position + (intent === 'next' ? 1 : -1)) });
  // «استماع متواصل»: the cards follow the voice, and the voice follows a card moved by hand.
  const [heardIndex, round, rounds] = useSyncExternalStore(zikrVoice.subscribe, voiceAt).split(' ').map(Number);
  const reading = rounds > 0;
  useEffect(() => stopZikr, [kind, essentialOnly, showDone]);
  useEffect(() => {
    if (!reading || index === heardIndex) return;
    setIndex(heardIndex);
    swipe.enter('next');
  }, [reading, heardIndex]); // eslint-disable-line react-hooks/exhaustive-deps
  const toHear = visible.slice(position).flatMap((i) => voiceTimes(azkar[i], kind, 1));
  const canListen = toHear.length > 0;
  const listenAll = (times: boolean) => {
    if (timer.current) clearTimeout(timer.current);
    pendingNext.current = null;
    const from = visible.slice(position).map((i) => ({ index: i, files: voiceTimes(azkar[i], kind, times ? azkar[i].repeat : 1), title: zikrTitle(i, kind, lang) }));
    void playZikrList(from.filter((z) => z.files.length > 0), listName).then((r) => (r === 'failed' ? voiceFailed() : undefined));
  };
  const voiceFailed = () => showToast(t.azkar.getFailed);
  const step = (intent: SwipeIntent) => {
    if (!canGo(intent)) return;
    goToPosition(position + (intent === 'next' ? 1 : -1));
    swipe.enter(intent);
  };

  // A dhikr that reaches its count moves on to the next after a short pause.
  // A tap during that pause is not lost: it moves on at once and counts on the
  // next dhikr (taps in a steady rhythm used to land there and do nothing).
  const countOn = (i: number, pos: number) => {
    const left = Math.max(0, azkar[i].repeat - summary.counts[i]);
    if (left === 0 || azkar[i].kind === 'opening') return;
    tap(kind, i);
    // Each count: a light tick; the last one: one firm pulse instead (never both).
    const last = left === 1;
    if (last && settings.vibration.zikrDone) zikrDoneHaptic();
    else if (settings.vibration.zikrCount) zikrCountHaptic();
    // While the list is read aloud, the voice moves the cards, not the count.
    if (!last || reading) return;
    if (pos < visible.length - 1) {
      const target = visible[pos + 1];
      pendingNext.current = target;
      timer.current = setTimeout(() => {
        pendingNext.current = null;
        setIndex(target);
        swipe.enter('next');
      }, ADVANCE_DELAY_MS);
    }
  };
  const onTap = () => {
    const target = pendingNext.current;
    if (target !== null) {
      if (timer.current) clearTimeout(timer.current);
      pendingNext.current = null;
      setIndex(target);
      swipe.enter('next');
      countOn(target, visible.indexOf(target));
      return;
    }
    if (remaining === 0 || opening) {
      step('next');
      return;
    }
    countOn(index, position);
  };

  // Lock open: a tap anywhere on the card counts. A short hint says which way it went.
  const tapAnywhere = settings.tapAnywhere;
  const toggleLock = () => {
    const next = !tapAnywhere;
    updateSettings((s) => ({ ...s, tapAnywhere: next }));
    setLockHint(next ? t.azkar.tapAnywhereOn : t.azkar.tapAnywhereOff);
    if (hintTimer.current) clearTimeout(hintTimer.current);
    hintTimer.current = setTimeout(() => setLockHint(null), LOCK_HINT_MS);
  };

  // Counter reads down to zero, or up to the target; same hint as the lock.
  const countUp = settings.countDirection === 'up';
  const toggleDirection = () => {
    const next = countUp ? 'down' : 'up';
    updateSettings((s) => ({ ...s, countDirection: next }));
    setLockHint(next === 'up' ? t.azkar.countUp : t.azkar.countDown);
    if (hintTimer.current) clearTimeout(hintTimer.current);
    hintTimer.current = setTimeout(() => setLockHint(null), LOCK_HINT_MS);
  };

  const toggleEssential = () => {
    const next = !essentialOnly;
    setEssentialOnly(next);
    setExtraMode(false);
    setBrowsing(false);
    setIndex(firstOpen(kind, next));
  };

  const switchKind = (k: SessionKind) => {
    if (timer.current) clearTimeout(timer.current);
    pendingNext.current = null;
    setKind(k);
    setExtraMode(false);
    setBrowsing(false);
    setIndex(firstOpen(k, essentialOnly));
  };

  // Restart opens a menu: this dhikr, this list, or the whole day (Mohamed, 21 Dec).
  const [resetOpen, setResetOpen] = useState(false);
  const [resetToast, setResetToast] = useState<string | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
  }, []);
  const showToast = (text: string) => {
    setResetToast(text);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setResetToast(null), RESET_TOAST_MS);
  };

  const browseAgain = () => {
    setBrowsing(true);
    setExtraMode(false);
    setIndex(visible[0]);
  };

  const openCounts = () => {
    setCountsOpen(true);
    if (!settings.azkarSettingsSeen) updateSettings((s) => ({ ...s, azkarSettingsSeen: true }));
  };

  const restart = () => {
    reset(kind);
    setExtraMode(false);
    setBrowsing(false);
    setIndex(visible[0]);
  };

  const onResetPick = (choice: ResetChoice) => {
    setResetOpen(false);
    if (timer.current) clearTimeout(timer.current);
    pendingNext.current = null;
    if (choice === 'one') {
      resetOne(kind, index);
      showToast(t.azkar.resetDoneOne);
    } else if (choice === 'session') {
      restart();
      showToast(t.azkar.resetDoneSession(kind));
    } else {
      resetDay();
      setExtraMode(false);
      setBrowsing(false);
      setIndex(visible[0]);
      showToast(t.azkar.resetDoneDay);
    }
  };

  const settingsButton = <IconButton testID="azkar-settings" icon="sliders" label={t.azkar.settingsBtn} onPress={openCounts} background={pal.accent} color={pal.onAccent} />;
  // Points at the button until the first tap: second from the end in the top bar, last in the filter row.
  // On the shortest phones (4", 568 dp) it floats over the card's top, hiding the name until tapped,
  // instead of pushing the card down: in the flow it pushed the counter below the card's foot (audit,
  // 21 Dec: pt, font 1.3, 320×568). From 640 dp the flow has room, and a float would half-cover the name.
  const floatCallout = screenH < 600;
  const calloutBody = (
    <Pressable testID="azkar-settings-callout" accessibilityRole="button" accessibilityLabel={t.azkar.settingsHint} onPress={openCounts} style={styles.calloutRow}>
      <View style={[styles.callout, { backgroundColor: pal.accent }, floatCallout && styles.calloutFloat]}>
        <Icon name="sliders" size={16} color={pal.onAccent} strokeWidth={2.1} />
        <Text style={[styles.calloutText, { color: pal.onAccent }]}>{t.azkar.settingsHint}</Text>
      </View>
      <View style={[styles.calloutTip, { borderBottomColor: pal.accent, end: HEADER_PAD.x + 14 + (settingsInTop ? MIN_TOUCH + 8 : 0) }]} />
    </Pressable>
  );
  const callout = settings.azkarSettingsSeen ? null : floatCallout ? (
    <View testID="azkar-settings-callout-float" style={styles.calloutAnchor}>
      <View style={styles.calloutOver}>{calloutBody}</View>
    </View>
  ) : calloutBody;

  return (
    <View style={[styles.screen, { backgroundColor: pal.bg }]} testID="azkar-screen">
      {/* Row 1: the session, restart and app controls (no back arrow: the tab bar
          and the phone's back button take you out). Row 2: the list filter and
          the medallions. «مستعجل؟» stays in row 2: with its label it does not fit
          beside the session switch and the four icons, even on wide phones. */}
      <View style={styles.topBar}>
        {/* Morning or evening, side by side and compact; while its time runs, what is
            left sits in the space after it (or on its own row on narrow phones). */}
        <Segmented
          testID="kind"
          label={t.azkar.chooser}
          value={kind}
          onChange={switchKind}
          options={[{ value: 'm', label: t.sessions.m }, { value: 'e', label: t.sessions.e }]}
          colors={{ track: pal.card, active: pal.accent, activeInk: pal.onAccent, ink: pal.muted }}
          compact
        />
        <View style={styles.spacer}>
          {timeLeft !== null && pillFits ? <AzkarTimeLeft endsAtMs={timeLeft} label={t.azkar.untilEnd(kind)} clock={clock} f={f} dark={tokens.mode === 'dark'} /> : null}
        </View>
        <IconButton testID="reset" icon="restart" label={t.azkar.reset} onPress={() => setResetOpen(true)} background={pal.card} color={pal.ink} />
        {/* «إعدادات الأذكار»: order, counts and what shows. Accent-filled with a sliders
            icon so it is not mistaken for the app's gear; a callout points at it until
            the first tap. */}
        {settingsInTop ? settingsButton : null}
        <IconButton
          testID="toggle-dark"
          icon={tokens.mode === 'dark' ? 'sun' : 'moon'}
          label={tokens.mode === 'dark' ? t.topBar.light : t.topBar.dark}
          onPress={() => updateSettings((s) => ({ ...s, appearance: s.appearance === 'dark' ? 'light' : 'dark' }))}
          background={pal.card}
          color={tokens.mode === 'dark' ? SECTION_COLORS.sun : SECTION_COLORS.moon}
        />
      </View>
      {settingsInTop ? callout : null}
      {timeLeft !== null && !pillFits ? (
        <View style={styles.timeLeftRow}>
          <AzkarTimeLeft shape="row" endsAtMs={timeLeft} label={t.azkar.untilEnd(kind)} clock={clock} f={f} dark={tokens.mode === 'dark'} />
        </View>
      ) : null}
      {/* Row 2: the list filter and the medallions (scrolling sideways).
          Where you are shows at the card's foot. */}
      <View style={styles.subBar}>
        <Pressable
          testID="essential-filter"
          accessibilityRole="switch"
          accessibilityState={{ checked: essentialOnly }}
          accessibilityLabel={t.azkar.essentialA11y}
          onPress={toggleEssential}
          style={[styles.filter, essentialOnly ? styles.filterOn : { backgroundColor: pal.card, borderColor: pal.track }]}
        >
          <Sapphire size={16} radiant={essentialOnly} idPrefix="filter" sparkleOffset={0.25} />
          <Text numberOfLines={1} style={[styles.filterText, { color: essentialOnly ? '#FFFFFF' : pal.ink }]}>{essentialOnly ? t.azkar.essentialOn : t.azkar.hurry}</Text>
        </Pressable>
        {showDone || stage < 1 ? (
          // The medallions (one drawing a dhikr) come a frame after the card, in their own place.
          <View style={[styles.spacer, !showDone && styles.stripRoom]} />
        ) : (
          <MedallionStrip
            azkar={azkar}
            lit={summary.lit}
            indices={shown}
            currentIndex={index}
            kind={kind}
            palette={pal}
            size={shortScreen ? 30 : 34}
            rtl={rtl}
            essentialHint={t.azkar.essentialHint}
            a11yLabel={t.home.doneOf(progress.done, shown.length)}
            itemLabel={(p) => zikrTitle(shown[p], kind, lang)}
            onPick={(p) => goToPosition(visible.indexOf(shown[p]))}
          />
        )}
        {settingsInTop ? null : settingsButton}
      </View>
      {settingsInTop ? null : callout}

      {showDone && extraMode ? (
        <View testID="extra-view" style={[styles.card, styles.center, { backgroundColor: pal.card }]}>
          <Text style={[styles.doneTitle, { color: pal.ink, fontSize: 22 }]}>{t.azkar.extraTitle}</Text>
          <Text style={[styles.zikrText, styles.centerText, { color: pal.ink, fontSize: settings.fontSize, lineHeight: Math.round(settings.fontSize * 1.85) }]}>
            {AZKAR[TAHLIL_INDEX].text.m}
          </Text>
          <TapCounter
            testID="extra-counter"
            open
            remaining={extraToday}
            total={0}
            palette={pal}
            onPress={addExtra}
            size={104}
            labels={{ ...counterLabels, tap: t.azkar.extraTap, tapA11y: () => t.azkar.extraA11y(extraToday) }}
          />
          <Text testID="extra-count" style={[styles.small, { color: pal.muted }]}>{t.azkar.extraCount(extraToday)}</Text>
        </View>
      ) : showDone ? (
        <View style={styles.celebrate}>
          <ScrollView testID="done-view" style={[styles.card, { backgroundColor: pal.card }]} contentContainerStyle={styles.done}>
            <MedallionBoard
              testID="done-board"
              lit={summary.lit}
              azkar={azkar}
              kind={kind}
              palette={pal}
              columns={8}
              size={allDone && essentialOnly ? 26 : 32}
              gap={4}
              available={screenW - 28 - 40}
              indices={doneIndices}
              sparkle
              a11yLabel={(d, n) => t.home.doneOf(d, n)}
            />
            <Text style={[styles.doneTitle, { color: pal.ink }]}>{t.azkar.completeTitle}</Text>
            <Text testID="done-text" style={[styles.doneText, { color: pal.muted }]}>{t.azkar.completeText(doneName, doneIndices.length)}</Text>
            <Pressable testID="browse-again" accessibilityRole="button" onPress={browseAgain} style={[styles.secondary, { borderColor: pal.accent }]}>
              <Text style={[styles.secondaryText, { color: pal.chipInk }]}>{t.azkar.browseAgain}</Text>
            </Pressable>
            {essentialOnly && !allDone ? (
              <Pressable testID="continue-all" accessibilityRole="button" onPress={toggleEssential} style={[styles.secondary, { borderColor: pal.accent }]}>
                <Text style={[styles.secondaryText, { color: pal.chipInk }]}>{t.azkar.continueAll}</Text>
              </Pressable>
            ) : null}
            <View testID="more-good" style={[styles.more, { backgroundColor: pal.chip }]}>
              <Text style={[styles.moreTitle, { color: pal.chipInk }]}>{t.azkar.moreTitle}</Text>
              <Text style={[styles.moreHadith, { color: pal.ink }]}>{t.azkar.moreHadith}</Text>
              <Text style={[styles.virtueSource, { color: pal.muted }]}>{t.azkar.moreSource}</Text>
              <Pressable testID="more-tahlil" accessibilityRole="button" onPress={() => setExtraMode(true)} style={[styles.primary, { backgroundColor: pal.accent }]}>
                <Text style={[styles.primaryText, { color: pal.onAccent }]}>{t.azkar.moreButton}</Text>
              </Pressable>
            </View>
          </ScrollView>
          <Fireworks />
        </View>
      ) : (
        <>
          {/* The card stays put: only the dhikr itself (title, text) slides when it changes,
              so the tabs and the counter never move under the finger. The swipe is caught
              anywhere on the card. The scroll view is never inside a touchable (Android
              would not let it scroll): the title and the scrolled content each carry the tap. */}
          <View testID="zikr-card" {...swipe.panHandlers} style={[styles.card, { backgroundColor: pal.card }]}>
            {/* The dhikr's name, reward and kind: they slide with the dhikr. */}
            <View testID="zikr-head" style={styles.headRow} onLayout={(e) => setHeadH(e.nativeEvent.layout.height)}>
              <Animated.View style={[styles.headInfo, swipe.style]}>
                <Pressable testID="zikr-card-tap" accessible={false} disabled={!tapAnywhere} onPress={onTap} android_ripple={tapAnywhere ? { color: pal.track, foreground: true } : undefined}>
                  <Text testID="zikr-title" numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.75} style={[styles.title, { color: pal.ink }]}>{title}</Text>
                  {tight ? null : (
                    <View style={styles.metaRow}>
                      <Text testID="reward-name" numberOfLines={2} style={[styles.meta, styles.shrink, { color: pal.muted }]}>{REWARD_NAMES[lang][zikr.icon]}</Text>
                      <Text testID="kind-chip" numberOfLines={1} style={[styles.chip, { backgroundColor: pal.chip, color: pal.chipInk }]}>{rounds > 1 && heardIndex === index ? t.azkar.listenRound(f.num(round), f.num(rounds)) : kindLabel}</Text>
                    </View>
                  )}
                </Pressable>
              </Animated.View>
              {canListen ? <ZikrListenAll palette={pal} names={toHear} onPlay={listenAll} initialOpen={initialListenAll} /> : null}
              {voice !== null ? <ZikrListen key={`${zikr.id}${kind}`} name={voice} palette={pal} onFailed={voiceFailed} /> : null}
            </View>
            <Animated.View testID="zikr-slide" style={[styles.slide, swipe.style]}>
            <View style={styles.textScroll}>
            <ScrollView
              ref={scroller}
              testID="zikr-scroll"
              style={styles.textScroll}
              contentContainerStyle={styles.textGrow}
              scrollEventThrottle={64}
              onLayout={(e) => {
                scrollBox.current.box = e.nativeEvent.layout.height;
                setBoxH(e.nativeEvent.layout.height);
                checkMore();
              }}
              onContentSizeChange={(_w, h) => {
                scrollBox.current.content = h;
                if (toShow.current) {
                  toShow.current = false;
                  scroller.current?.scrollTo?.({ y: seamY.current, animated: true });
                }
                checkMore();
              }}
              onScroll={(e) => {
                scrollBox.current.y = e.nativeEvent.contentOffset.y;
                checkMore();
              }}
            >
            <Pressable testID="zikr-text-tap" accessible={false} disabled={!tapAnywhere} onPress={onTap} style={styles.textGrow}>
              <View testID="zikr-upper" style={[styles.textPad, { minHeight: Math.max(0, seamAt(headH, boxH) - SEAM / 2) }]}>
              {surah.basmala ? (
                <Text testID="basmala" style={[styles.zikrText, styles.basmala, { color: pal.chipInk, fontSize: settings.fontSize, lineHeight: Math.round(settings.fontSize * 1.85) }]}>
                  {surah.basmala}
                </Text>
              ) : null}
              <Text testID="zikr-text" style={[styles.zikrText, { color: pal.ink, fontSize: settings.fontSize, lineHeight: Math.round(settings.fontSize * 1.85) }]}>
                {surah.rest}
              </Text>
              {zikr.alternative ? (
                <View testID="zikr-alternative" style={styles.alternative}>
                  <View style={[styles.altRule, { backgroundColor: pal.track }]} />
                  <Text style={[styles.altLabel, { color: pal.chipInk }]}>{lang === 'ar' ? zikr.alternative.label : t.azkar.altLabel}</Text>
                  <Text style={[styles.zikrText, { color: pal.ink, fontSize: settings.fontSize, lineHeight: Math.round(settings.fontSize * 1.85) }]}>{zikr.alternative.text}</Text>
                </View>
              ) : null}
              {en ? (
                <View testID="meaning" style={[styles.virtue, { borderColor: pal.track, borderWidth: 1 }]}>
                  <Text style={[styles.virtueTitle, { color: pal.chipInk }]}>{t.azkar.meaning}</Text>
                  <Text style={[styles.virtueText, { color: pal.ink }, nastaliq(lang, 14)]}>{zikrMeaning(zikr.id, kind, lang)}</Text>
                </View>
              ) : null}
              </View>
              <View onLayout={(e) => { seamY.current = e.nativeEvent.layout.y; }}>
                <TicketSeam palette={pal} />
              </View>
              <View testID="virtue" style={styles.stub}>
                {zikr.virtue ? (
                  <>
                    <View style={styles.rewardHead}>
                      <Text accessibilityRole="header" style={[styles.virtueTitle, { color: pal.chipInk }]}>{t.azkar.reward}</Text>
                      {zikr.proof || zikr.hisn ? (
                        <Pressable testID="virtue-details" accessibilityRole="button" accessibilityState={{ expanded: details }} onPress={toggleDetails} hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}>
                          <Text style={[styles.detailsText, { color: pal.muted }]}>{details ? t.azkar.hideDetails : t.azkar.details}</Text>
                        </Pressable>
                      ) : null}
                    </View>
                    <Text testID="virtue-text" style={[styles.rewardText, { color: pal.ink }, nastaliq(lang, 15)]}>{en ? en.virtue : zikr.virtue.text}</Text>
                    <Text testID="virtue-source" style={[styles.rewardSource, { color: pal.muted }]}>{en ? en.source : zikr.virtue.source}</Text>
                  </>
                ) : notice ? (
                  // The opening line has no narrated reward: where it comes from is said in its place.
                  <Text testID="zikr-notice" style={[styles.notice, { color: pal.muted }, nastaliq(lang, 14)]}>{notice}</Text>
                ) : null}
                {details && (zikr.proof || zikr.hisn) ? (
                  <View testID="virtue-more" style={[styles.virtue, styles.detailsBox, { backgroundColor: pal.chip }]}>
                    {/* The evidence from the Quran and the authentic Sunnah comes first, in every language (Mohamed, 20 Dec). */}
                    {zikr.proof ? (
                      <View testID="virtue-proof" style={zikr.hisn ? [styles.proof, { borderBottomColor: pal.track }] : styles.proofAlone}>
                        <Text style={[styles.virtueTitle, { color: pal.chipInk }]}>{t.azkar.proofTitle}</Text>
                        <Text testID="virtue-proof-text" style={[styles.virtueText, { color: pal.ink }, nastaliq(lang, 14)]}>{en?.proof ?? zikr.proof.text}</Text>
                        <Text style={[styles.virtueSource, { color: pal.muted }]}>{en?.proofSource ?? zikr.proof.source}</Text>
                      </View>
                    ) : null}
                    {zikr.hisn ? (
                      <>
                        <Text style={[styles.virtueTitle, { color: pal.chipInk }]}>{t.azkar.hisnNote}</Text>
                        <Text testID="virtue-hisn" style={[styles.virtueText, { color: pal.ink }]}>{zikr.hisn}</Text>
                      </>
                    ) : null}
                  </View>
                ) : null}
              </View>
            </Pressable>
            </ScrollView>
            {moreBelow ? (
              <Svg testID="zikr-more-below" pointerEvents="none" style={styles.fade} width="100%" height={36}>
                <Defs>
                  <LinearGradient id="fade" x1="0" y1="0" x2="0" y2="1">
                    <Stop offset="0" stopColor={pal.card} stopOpacity={0} />
                    <Stop offset="1" stopColor={pal.card} stopOpacity={1} />
                  </LinearGradient>
                </Defs>
                <Rect width="100%" height={36} fill="url(#fade)" />
              </Svg>
            ) : null}
            </View>
            </Animated.View>
            {browsing && progress.complete ? (
              <Pressable testID="browse-back" accessibilityRole="button" onPress={() => setBrowsing(false)} style={[styles.browseBack, { backgroundColor: pal.chip }]}>
                <Text numberOfLines={1} style={[styles.browseBackText, { color: pal.chipInk }]}>{t.azkar.browseBack}</Text>
              </Pressable>
            ) : null}
            {lockHint ? (
              <Text testID="tap-lock-hint" numberOfLines={2} style={[styles.lockHint, { backgroundColor: pal.ink, color: pal.bg }]}>
                {lockHint}
              </Text>
            ) : null}
            {/* The card's foot: previous and next at the ends, the counter in the middle,
                count direction on its start side and the tap lock on its end side. */}
            <View style={[styles.foot, { borderTopColor: pal.track }]}>
            {/* Where you are, in clear type right above the counter. */}
            <Text testID="progress-label" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={[styles.position, { color: pal.ink }]}>
              {opening ? t.azkar.openingPlace : t.azkar.position(shown.indexOf(index) + 1, shown.length, progress.done)}
            </Text>
            <View style={styles.controls}>
              <Pressable testID="prev" accessibilityRole="button" accessibilityLabel={t.azkar.prev} onPress={() => step('prev')} style={[styles.navBtn, { backgroundColor: pal.bg }]}>
                <Chevron testID="prev-icon" direction={startDir} color={pal.ink} />
              </Pressable>
              <CountDirectionToggle direction={countUp ? 'up' : 'down'} onToggle={toggleDirection} palette={pal} size={LOCK_SIZE} label={t.azkar.countDirection} hint={countUp ? t.azkar.countUp : t.azkar.countDown} />
              {/* The opening line (Mohamed, 20 Dec): the same counter button as every dhikr, «ابدأ» inside it. */}
              {opening ? (
                <TapCounter testID="opening-begin" word={t.azkar.openingBegin} wordA11y={t.azkar.openingBeginA11y} remaining={1} total={1} palette={pal} onPress={() => step('next')} size={shortScreen ? 72 : COUNTER} labels={counterLabels} />
              ) : (
                <TapCounter remaining={remaining} total={zikr.repeat} palette={pal} onPress={onTap} size={shortScreen ? 72 : COUNTER} labels={counterLabels} countUp={countUp} ofLabel={t.azkar.of} />
              )}
              <LockToggle open={tapAnywhere} onToggle={toggleLock} palette={pal} size={LOCK_SIZE} label={t.azkar.tapAnywhere} hint={tapAnywhere ? t.azkar.tapAnywhereOn : t.azkar.tapAnywhereOff} />
              <Pressable testID="next" accessibilityRole="button" accessibilityLabel={t.azkar.next} onPress={() => step('next')} style={[styles.navBtn, { backgroundColor: pal.bg }]}>
                <Chevron testID="next-icon" direction={endDir} color={pal.ink} />
              </Pressable>
            </View>
            </View>
          </View>
        </>
      )}
      <CountsEditor visible={countsOpen} onClose={() => setCountsOpen(false)} withOptions />
      <AzkarResetSheet
        visible={resetOpen}
        kind={kind}
        palette={pal}
        current={!showDone && !extraMode && !opening ? { name: title, done: summary.counts[index], total: zikr.repeat } : null}
        onPick={onResetPick}
        onClose={() => setResetOpen(false)}
      />
      {resetToast ? (
        <View pointerEvents="none" style={styles.toastWrap}>
          <Text testID="reset-toast" accessibilityLiveRegion="polite" numberOfLines={2} style={[styles.toast, { backgroundColor: pal.ink, color: pal.bg }]}>
            {resetToast}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

const LOCK_SIZE = 38;
const COUNTER = 84;

const styles = StyleSheet.create({
  celebrate: { flex: 1 },
  calloutRow: { paddingHorizontal: HEADER_PAD.x, paddingTop: 6, alignItems: 'flex-end' },
  calloutTip: { position: 'absolute', top: 0, width: 0, height: 0, borderLeftWidth: 7, borderRightWidth: 7, borderBottomWidth: 7, borderLeftColor: 'transparent', borderRightColor: 'transparent' },
  callout: { flexDirection: 'row', alignItems: 'center', gap: 8, alignSelf: 'stretch', paddingHorizontal: 12, paddingVertical: 8, borderRadius: RADIUS.control },
  calloutText: { flexShrink: 1, fontFamily: FONTS.semibold, fontSize: 13, lineHeight: 19 },
  // Short phones: no height in the flow; the bubble is drawn over the card's top, above its shadow.
  calloutAnchor: { height: 0, zIndex: 10, elevation: 10 },
  calloutOver: { position: 'absolute', top: 0, start: 0, end: 0 },
  calloutFloat: { elevation: 10, shadowColor: '#000', shadowOpacity: 0.25, shadowRadius: 8, shadowOffset: { width: 0, height: 3 } },
  browseBack: { alignSelf: 'center', marginBottom: 6, paddingHorizontal: 14, minHeight: 32, justifyContent: 'center', borderRadius: RADIUS.pill },
  browseBackText: { fontFamily: FONTS.semibold, fontSize: 13 },
  toastWrap: { position: 'absolute', left: 16, right: 16, bottom: 24, alignItems: 'center' },
  toast: { fontFamily: FONTS.semibold, fontSize: 14, lineHeight: 21, paddingHorizontal: 16, paddingVertical: 9, borderRadius: RADIUS.pill, overflow: 'hidden', maxWidth: 340, textAlign: 'center' },
  lockHint: { position: 'absolute', bottom: 134, alignSelf: 'center', width: 220, textAlign: 'center', fontFamily: FONTS.regular, fontSize: 12, paddingHorizontal: 10, paddingVertical: 6, borderRadius: RADIUS.pill, overflow: 'hidden' },
  // The morning/evening switch is 50 tall (44 and its 3 padding), the buttons 44 and centred: 3 less on top puts them where the top bar puts its own.
  screen: { flex: 1, paddingTop: HEADER_PAD.top - 3 },
  // The same padding as every other header, so the light/dark switch stays put when you change tab.
  topBar: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: HEADER_PAD.x, gap: 8 },
  subBar: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingTop: 8, gap: 10 },
  stripRoom: { height: MIN_TOUCH + 6 },
  spacer: { flex: 1, alignItems: 'center', justifyContent: 'center', minWidth: 0 },
  timeLeftRow: { paddingHorizontal: 16, paddingBottom: 4 },
  iconBtn: { width: MIN_TOUCH, height: MIN_TOUCH, borderRadius: RADIUS.control, alignItems: 'center', justifyContent: 'center' },
  filter: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: MIN_TOUCH, paddingHorizontal: 12, borderRadius: RADIUS.pill, borderWidth: 1 },
  filterOn: { backgroundColor: '#123A8C', borderColor: '#5AA2FF' },
  filterText: { fontFamily: FONTS.semibold, fontSize: 13 },
  small: { fontFamily: FONTS.regular, fontSize: 13 },
  card: { flex: 1, marginHorizontal: 14, marginTop: 8, marginBottom: 8, borderRadius: 20, overflow: 'hidden' },
  center: { alignItems: 'center', justifyContent: 'center', gap: 16, padding: 20 },
  centerText: { textAlign: 'center' },
  headRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, paddingTop: 10, paddingBottom: 2 },
  headInfo: { flexGrow: 1, flexShrink: 1, minWidth: 0 },
  slide: { flex: 1 },
  title: { fontFamily: FONTS.bold, fontSize: 16 },
  meta: { fontFamily: FONTS.regular, fontSize: 12 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
  shrink: { flexShrink: 1 },
  chip: { fontFamily: FONTS.semibold, fontSize: 12, paddingHorizontal: 10, paddingVertical: 4, borderRadius: RADIUS.pill, overflow: 'hidden' },
  textScroll: { flex: 1 },
  fade: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  textGrow: { flexGrow: 1 },
  textPad: { paddingHorizontal: 16, paddingTop: 8, paddingBottom: 16, gap: 12 },
  stub: { flexGrow: 1, gap: 2, paddingHorizontal: 16, paddingTop: 4, paddingBottom: 12 },
  rewardHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  rewardText: { fontFamily: FONTS.regular, fontSize: 15, lineHeight: 26 },
  rewardSource: { fontFamily: FONTS.regular, fontSize: 13, lineHeight: 20 },
  detailsBox: { marginTop: 8 },
  proofAlone: { gap: 4 },
  detailsText: { fontFamily: FONTS.semibold, fontSize: 13 },
  zikrText: { fontFamily: FONTS.quran, textAlign: 'justify', writingDirection: 'rtl' },
  basmala: { textAlign: 'center', marginBottom: 6 },
  alternative: { marginTop: 14, gap: 8 },
  altRule: { height: 1, width: 56, alignSelf: 'center', borderRadius: 1 },
  altLabel: { fontFamily: FONTS.semibold, fontSize: 13, textAlign: 'center' },
  virtue: { borderRadius: 16, padding: 14, gap: 4 },
  virtueTitle: { fontFamily: FONTS.bold, fontSize: 13 },
  proof: { gap: 4, paddingBottom: 10, marginBottom: 4, borderBottomWidth: StyleSheet.hairlineWidth },
  virtueText: { fontFamily: FONTS.regular, fontSize: 13, lineHeight: 22 },
  virtueSource: { fontFamily: FONTS.regular, fontSize: 12 },
  foot: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 8 },
  position: { fontFamily: FONTS.bold, fontSize: 15, textAlign: 'center', paddingHorizontal: 14 },
  controls: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 10, paddingTop: 4, paddingBottom: 10 },
  navBtn: { width: MIN_TOUCH, height: MIN_TOUCH, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  done: { alignItems: 'center', gap: 14, padding: 20 },
  doneTitle: { fontFamily: FONTS.bold, fontSize: 26, textAlign: 'center' },
  doneText: { fontFamily: FONTS.regular, fontSize: 15, textAlign: 'center' },
  more: { alignSelf: 'stretch', borderRadius: 18, padding: 16, gap: 8 },
  moreTitle: { fontFamily: FONTS.bold, fontSize: 16 },
  moreHadith: { fontFamily: FONTS.regular, fontSize: 14, lineHeight: 24 },
  notice: { fontFamily: FONTS.regular, fontSize: 14, lineHeight: 24 },
  primary: { minHeight: 48, alignSelf: 'stretch', paddingHorizontal: 22, borderRadius: RADIUS.control, alignItems: 'center', justifyContent: 'center', marginTop: 6 },
  // The full width of the button (Mohamed, 21 Dec: «تصفح الأذكار من» with no «جديد»): a label shrink-wrapped by
  // `alignItems: 'center'` was measured short on Android and its last word fell to a clipped second line.
  primaryText: { fontFamily: FONTS.semibold, fontSize: 15, textAlign: 'center', alignSelf: 'stretch' },
  secondary: { minHeight: 44, alignSelf: 'stretch', paddingHorizontal: 18, paddingVertical: 8, borderRadius: RADIUS.control, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  secondaryText: { fontFamily: FONTS.semibold, fontSize: 14, textAlign: 'center', alignSelf: 'stretch' },
});
