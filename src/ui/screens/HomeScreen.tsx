/** Home: dates, next prayer with a live countdown, today's times, the active shield and the azkar cards. */
import { Chevron } from '../components/Chevron';
import { useMemo, useState } from 'react';
import { Animated, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { userAzkar } from '../../domain/azkarCounts';
import { essentialIndices, orderedIndices } from '../../domain/essentials';
import { addDays, computeDayTimes } from '../../domain/prayerTimes';
import { skyState } from '../../domain/sky';
import { subsetProgress } from '../../domain/progress';
import type { PrayerId, SessionKind } from '../../domain/types';
import { zikrTitle } from '../../i18n/zikr';
import { useApp } from '../../state/AppState';
import { tintYears } from '../components/HijriYear';
import { AzkarAlertBanner } from '../components/AzkarAlertBanner';
import { ExactAlarmWarning, type ExactAlarmControl } from '../components/ExactAlarmWarning';
import { FlashGlow } from '../components/FlashGlow';
import { Icon } from '../components/Icon';
import { SECTION_COLORS } from '../components/ColorTile';
import { SkyArc } from '../components/SkyArc';
import { useCountdown } from '../components/LiveCountdown';
import { MedallionBoard } from '../components/MedallionBoard';
import { AlarmBell } from '../components/AlarmBell';
import { TimeBadge } from '../components/TimeBadge';
import { PrayerAdhanSheet } from '../components/PrayerAdhanSheet';
import { PrayerSheet } from '../components/PrayerSheet';
import { StoppedWarning, type StopProbe } from '../components/StoppedWarning';
import { PreAlarmSheet, type SoundPickers } from '../components/PreAlarmSheet';
import { pickAudioFile, pickRingtone } from '../../services/soundPick';
import { Sapphire } from '../components/Sapphire';
import { Shield } from '../components/Shield';
import { FONTS, GOLD, NIGHT, RADIUS, softCard, type Tokens } from '../theme';
import { locationLabel, useUi, type Ui } from '../useUi';
import { useScreenSize } from '../useScreen';
import { flashOpacity, useBreath } from '../useBreath';

const DEFAULT_PICKERS: SoundPickers = { ringtone: pickRingtone, file: pickAudioFile };

interface Props {
  /** Opens the azkar; `at` opens that dhikr directly (a medal on the board). */
  onOpenAzkar: (kind: SessionKind, essential?: boolean, at?: number) => void;
  /** Opens the calendar on today, Hijri or Gregorian first (the dates at the top). */
  onOpenCalendar?: (lead: 'hijri' | 'greg') => void;
  /** Opens the settings page (the place line, «جميع الإعدادات»). */
  onOpenSettings?: () => void;
  /** The ringtone and file pickers of the alarm before a prayer (tests pass their own). */
  pickers?: SoundPickers;
  /** Whether the phone force-stopped the app (tests pass their own). */
  stopProbe?: StopProbe;
  /** Opens «ورد الختمة»; its card shows only while a khatma plan is active. */
  onOpenWird?: () => void;
  /** Exact-alarm permission; the warning shows only when some prayer alerts. */
  exactAlarms?: ExactAlarmControl;
  /** The quick links at the end of the Hijri date (Mohamed, 12 Dec). */
  onOpenSection?: (key: QuickSection) => void;
}

export type QuickSection = 'riyadh' | 'hadith' | 'calendar' | 'stats';
const QUICK: readonly QuickSection[] = ['riyadh', 'hadith', 'calendar', 'stats'];

export function HomeScreen({ onOpenAzkar, onOpenWird, exactAlarms, onOpenCalendar, onOpenSettings, onOpenSection, pickers = DEFAULT_PICKERS, stopProbe }: Props) {
  const { now, clock, settings, snapshot, summaryFor } = useApp();
  const ui = useUi();
  const { t, f, lang, tokens: c, rtl } = ui;
  const dateShadow = c.mode === 'dark'
    ? { textShadowColor: 'rgba(0,0,0,0.85)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 3 }
    : { textShadowColor: 'rgba(15,25,45,0.24)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 2 };
  // Under 360 dp, or with the long transliterated month names, the quick links stack two by two,
  // so the Hijri date keeps its width.
  const small = useScreenSize().width < 360;
  const narrow = small || lang !== 'ar';
  const morning = summaryFor('m');
  const evening = summaryFor('e');
  const azkar = userAzkar(settings);
  const quick = subsetProgress(summaryFor(snapshot.session.kind), essentialIndices(azkar, settings.order));
  const countdown = useCountdown(snapshot.next.atMs, clock, f);
  const alert = snapshot.azkarAlert;
  const sessionDone = snapshot.summary.doneCount >= snapshot.summary.total;
  const homeLevel = alert.level !== 'none' ? alert.level : sessionDone ? 'none' : 'due';
  const alertLeft = useCountdown(alert.endsAtMs ?? snapshot.next.atMs, clock, f);
  // While the azkar time runs out, the closing time (Maghrib or sunrise), its
  // countdown and the shield breathe in amber, like the widget.
  const urgent = alert.level === 'urgent' && alert.endsAtMs !== null;
  const breath = useBreath(urgent);
  const nextFlashes = urgent && snapshot.next.id === alert.endsAt;
  const nextOpacity = nextFlashes ? flashOpacity(breath) : 1;
  const rowFlash = (id: string) => (urgent && id === alert.endsAt ? <FlashGlow testID={`prayer-row-${id}-flash`} breath={breath} variant="wash" radius={12} /> : null);
  const sky = useMemo(() => {
    const times = computeDayTimes(now, settings.location, settings.offsets, settings.method);
    return skyState(now, settings.location, times);
  }, [now, settings.location, settings.offsets, settings.method]);
  const s = styles;
  // Fast actions (Mohamed, 8 Dec): every part of the home page opens what it shows.
  const [prayerFor, setPrayerFor] = useState<PrayerId | null>(null);
  const [alarmFor, setAlarmFor] = useState<PrayerId | null>(null);
  // The muezzin choice of one prayer, from «تخصيص المؤذن» in its sheet.
  const [adhanFor, setAdhanFor] = useState<PrayerId | null>(null);
  const todayTimes = useMemo(() => computeDayTimes(now, settings.location, settings.offsets, settings.method), [now, settings.location, settings.offsets, settings.method]);
  const timeOf = (id: PrayerId) => snapshot.prayers.find((p) => p.id === id)?.time ?? '';
  // The listed day's times: today's, or tomorrow's once Isha has passed (as the list shows).
  const listTimes = useMemo(
    () => (todayTimes.isha.getTime() <= now.getTime() ? computeDayTimes(addDays(now, 1), settings.location, settings.offsets, settings.method) : todayTimes),
    [todayTimes, now, settings.location, settings.offsets, settings.method],
  );
  /** Time left until the prayer, rounded up to the minute; null once it has come. */
  const leftOf = (id: PrayerId): number | null => {
    const ms = listTimes[id].getTime() - now.getTime();
    return ms > 0 ? Math.ceil(ms / 60000) * 60000 : null;
  };
  const pressed = ({ pressed: p }: { pressed: boolean }) => (p ? s.pressedSoft : null);

  return (
    <ScrollView style={{ backgroundColor: c.bg }} contentContainerStyle={s.content} testID="home-screen">
      <StoppedWarning probe={stopProbe} onFix={onOpenSettings} />
      {Object.values(settings.alerts).some((m) => m !== 'silent') ? <ExactAlarmWarning control={exactAlarms} testID="home-exact-alarm" /> : null}
      <View style={s.header}>
        <View style={s.rowBetween}>
          {/* Both dates read as tappable (Mohamed, 15 Dec, design ج): a soft shadow under the letters
              and a small arrow after each, like «اقرأها الآن». */}
          <Pressable testID="home-gregorian-open" accessibilityRole="button" accessibilityLabel={t.home.openGregorian(f.gregorian(now))} onPress={() => onOpenCalendar?.('greg')} disabled={!onOpenCalendar} style={(st) => (small ? pressed(st) : [s.dateTap, pressed(st)])} hitSlop={8}>
            <Text testID="home-gregorian" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75} style={[s.muted, dateShadow, { color: c.muted }]}>{tintYears(f.gregorianYear(now), lang, c.hijriYear)}</Text>
            {/* Under 360 dp the arrow would squeeze the date against the place name; the shadow stays. */}
            {onOpenCalendar && !small ? <Chevron testID="home-gregorian-arrow" direction={rtl ? 'left' : 'right'} color={c.muted} size={14} /> : null}
          </Pressable>
          <Pressable testID="home-place-open" accessibilityRole="button" accessibilityLabel={t.home.openPlace(locationLabel(settings))} onPress={onOpenSettings} disabled={!onOpenSettings} style={(st) => [s.placeTap, pressed(st)]} hitSlop={8}>
            <Text testID="home-place" style={[s.muted, { color: c.muted }]}>{`${locationLabel(settings)}${t.common.comma}${t.methods[settings.method]}`}</Text>
          </Pressable>
        </View>
        {/* Long in some languages (Portuguese «18 de Jumada al-Akhirah de 1448 H»): shrinks, then wraps. */}
        <View style={s.hijriRow}>
          <Pressable testID="home-hijri-open" accessibilityRole="button" accessibilityLabel={t.home.openHijri(f.hijri(now))} onPress={() => onOpenCalendar?.('hijri')} disabled={!onOpenCalendar} style={(st) => [s.hijriTap, pressed(st)]}>
            <Text testID="home-hijri" numberOfLines={3} adjustsFontSizeToFit minimumFontScale={0.5} maxFontSizeMultiplier={1.15} style={[s.hijri, dateShadow, { color: c.ink }]}>{tintYears(f.hijri(now), lang, c.hijriYear)}</Text>
            {onOpenCalendar ? <Chevron testID="home-hijri-arrow" direction={rtl ? 'left' : 'right'} color={c.muted} size={18} /> : null}
          </Pressable>
          {onOpenSection ? (
            // Quick links to the sections read most, in their colours from «المزيد».
            <View testID="home-quick" style={[s.links, narrow && s.linksGrid]}>
              {QUICK.map((key) => {
                const label = key === 'riyadh' ? t.riyadh.title : t.tabs[key];
                return (
                  <Pressable
                    key={key}
                    testID={`home-quick-${key}`}
                    accessibilityRole="button"
                    accessibilityLabel={label}
                    onPress={() => onOpenSection(key)}
                    hitSlop={4}
                    style={(st) => [s.linkBtn, narrow && s.linkBtnSmall, { backgroundColor: `${SECTION_COLORS[key]}1F` }, pressed(st)]}
                  >
                    <Icon name={key} size={narrow ? 16 : 19} color={SECTION_COLORS[key]} strokeWidth={2.1} />
                  </Pressable>
                );
              })}
            </View>
          ) : null}
        </View>
      </View>

      {/* First thing under the date: the azkar of this time are not read yet. It shows
          as soon as the session starts (before its reminder) and breathes once its
          reminder says time is running out. */}
      <AzkarAlertBanner
        level={homeLevel}
        title={t.azkar.pending(snapshot.session.kind)}
        detail={alert.level === 'urgent' ? t.home.alertLeft(alertLeft.phrase, alert.endsLabel) : undefined}
        dark={c.mode === 'dark'}
        onPress={() => onOpenAzkar(snapshot.session.kind)}
      />

      <Pressable testID="next-card" onPress={() => setPrayerFor(snapshot.next.id)} style={(st) => [s.nextCard, { backgroundColor: c.accent }, pressed(st)]} accessibilityRole="button" accessibilityLabel={`${t.home.nextPrayer} ${snapshot.next.name} ${snapshot.next.time}${t.common.comma}${countdown.phrase}`}>
        <View style={[s.rowBetween, s.skyRow]}>
          <Text style={[s.nextLabel, { color: c.onAccent }]}>{t.home.nextPrayer}</Text>
          <SkyArc sky={sky} ink={c.onAccent} label={t.home.skyA11y(sky.phase, sky.sun ? sky.sun.progress : null, !!sky.moon)} />
        </View>
        <View style={s.rowBetween}>
          <Animated.Text testID="next-name" style={[s.nextName, s.shrink, { color: c.onAccent, opacity: nextOpacity }]}>{snapshot.next.name}</Animated.Text>
          <Text style={[s.nextTime, { color: c.onAccent }]}>{snapshot.next.time}</Text>
        </View>
        <View style={s.rowBetween}>
          <Text testID="next-countdown" style={[s.nextLabel, s.shrink, { color: c.onAccent }]}>{countdown.phrase}</Text>
          <Animated.Text testID="next-clock" style={[s.liveClock, { color: c.onAccent, opacity: nextOpacity }]}>{countdown.clock}</Animated.Text>
        </View>
      </Pressable>

      <View style={[softCard(c, 20), s.list]} accessibilityLabel={t.home.prayerTimes}>
        {snapshot.prayers.map((p, i) => (
          <Pressable
            key={p.id}
            testID={`prayer-row-${p.id}`}
            accessibilityRole="button"
            accessibilityLabel={t.home.prayerA11y(p.name, p.time)}
            accessibilityState={{ selected: p.isNext }}
            onPress={() => setPrayerFor(p.id)}
            style={(st) => [s.prayerRow, i < snapshot.prayers.length - 1 && !p.isNext && { borderBottomWidth: 1, borderBottomColor: c.line }, p.isNext && [s.nextRow, { backgroundColor: c.highlightRow, borderStartColor: c.accent }], st.pressed && { backgroundColor: c.highlightRow }]}
          >
            {rowFlash(p.id)}
            <View style={s.nameCell}>
              <Text style={[s.prayerName, { color: c.ink }, p.isNext && s.bold]}>{p.name}</Text>
              {/* How long is left until it (Mohamed, 13 Dec, design ب); nothing once it has passed. */}
              {leftOf(p.id) ? <TimeBadge text={t.home.leftBadge(f.duration(leftOf(p.id) as number))} strong={p.isNext} testID={`prayer-left-${p.id}`} /> : null}
            </View>
            <View style={s.timeCell}>
              <Text style={[s.prayerTime, { color: c.ink }, p.isNext && s.bold]}>{p.time}</Text>
              {/* The alarm before the prayer, at the row's end, as in settings (Mohamed, 13 Dec). */}
              <AlarmBell
                on={settings.preAlarms[p.id].on}
                size="sm"
                onPress={() => setAlarmFor(p.id)}
                label={t.settings.preAlarm.bellA11y(p.name)}
                testID={`home-bell-${p.id}`}
              />
            </View>
          </Pressable>
        )).flatMap((row, i) =>
          snapshot.prayers[i].id === 'fajr'
            ? [
                row,
                // Sunrise sits between Fajr and Dhuhr, quieter: it is not a prayer.
                <Pressable key="sunrise" testID="prayer-row-sunrise" accessibilityRole="button" accessibilityLabel={t.home.prayerA11y(snapshot.sunrise.name, snapshot.sunrise.time)} onPress={onOpenSettings} disabled={!onOpenSettings} style={(st) => [s.prayerRow, s.sunriseRow, { borderBottomWidth: 1, borderBottomColor: c.line }, st.pressed && { backgroundColor: c.highlightRow }]}>
                  {rowFlash('sunrise')}
                  <View style={s.sunriseName}>
                    <Icon name="sun" size={16} color={c.muted} />
                    <Text style={[s.prayerName, s.sunriseText, { color: c.muted }]}>{snapshot.sunrise.name}</Text>
                  </View>
                  <Text style={[s.prayerTime, s.sunriseText, { color: c.muted }]}>{snapshot.sunrise.time}</Text>
                </Pressable>,
              ]
            : [row],
        )}
      </View>

      <Pressable
        testID="shield-card"
        accessibilityRole="button"
        accessibilityLabel={t.home.shieldA11y(snapshot.title, snapshot.percentLabel)}
        onPress={() => onOpenAzkar(snapshot.session.kind)}
        style={[s.shieldCard, { backgroundColor: c.showcase }]}
      >
        {urgent ? <FlashGlow testID="shield-flash" breath={breath} variant="ring" radius={RADIUS.card} /> : null}
        <View style={s.shieldRow}>
          <Shield percent={snapshot.summary.percent} label={snapshot.percentLabel} a11yLabel={t.home.shieldPercentA11y(snapshot.summary.percent)} size={96} idPrefix="home" />
          <View style={s.shieldInfo}>
            <Text style={s.shieldTitle}>{snapshot.title}</Text>
            <Text style={s.shieldMuted}>{t.home.doneOf(snapshot.summary.doneCount, snapshot.summary.total)}</Text>
            <Text style={s.cheer}>{snapshot.cheer}</Text>
          </View>
        </View>
        <MedallionBoard
          testID="home-board"
          lit={snapshot.summary.lit}
          azkar={azkar}
          indices={orderedIndices(settings.order, azkar)}
          kind={snapshot.session.kind}
          palette={NIGHT}
          columns={8}
          size={34}
          gap={4}
          sparkle
          essentialHint={t.azkar.essentialHint}
          a11yLabel={(d, n) => t.home.doneOf(d, n)}
          onPressMedal={(i) => onOpenAzkar(snapshot.session.kind, false, i)}
          medalLabel={(i) => t.home.openZikr(zikrTitle(i, snapshot.session.kind, lang))}
        />
      </Pressable>

      <Pressable
        testID="open-essentials"
        accessibilityRole="button"
        accessibilityLabel={`${t.home.quickTitle}${t.common.comma}${t.home.quickSub(quick.done, quick.total)}`}
        onPress={() => onOpenAzkar(snapshot.session.kind, true)}
        style={s.quick}
      >
        <Sapphire size={32} radiant idPrefix="home-quick" sparkleOffset={0.5} />
        <View style={s.quickInfo}>
          <Text style={s.quickTitle}>{t.home.quickTitle}</Text>
          <Text style={s.quickSub}>{t.home.quickSub(quick.done, quick.total)}</Text>
        </View>
      </Pressable>

      <View style={s.azkarRow}>
        <AzkarCard testID="open-morning" kind="m" ui={ui} done={morning.doneCount} total={morning.total} onPress={() => onOpenAzkar('m')} />
        <AzkarCard testID="open-evening" kind="e" ui={ui} done={evening.doneCount} total={evening.total} onPress={() => onOpenAzkar('e')} />
      </View>

      {onOpenWird && snapshot.wird.state !== 'none' ? (
        <Pressable testID="home-wird" accessibilityRole="button" accessibilityLabel={`${snapshot.wird.title}${t.common.comma}${snapshot.wird.line}`} onPress={onOpenWird} style={[softCard(c, 20), s.wirdCard]}>
          <View style={s.rowBetween}>
            <View style={s.wirdHead}>
              <Icon name="quran" size={20} color={c.accent} />
              <Text style={[s.wirdTitle, { color: c.ink }]}>{snapshot.wird.title}</Text>
            </View>
            <Text style={[s.muted, { color: c.muted }]}>{snapshot.wird.percentLabel}</Text>
          </View>
          {snapshot.wird.line ? <Text style={[s.wirdLine, { color: c.ink }]}>{snapshot.wird.line}</Text> : null}
          {snapshot.wird.state === 'today' ? <Text style={[s.muted, { color: c.muted }]}>{snapshot.wird.sub}</Text> : null}
          <View style={[s.wirdTrack, { backgroundColor: c.track }]}>
            <View style={[s.wirdFill, { backgroundColor: c.accent, width: `${Math.max(2, snapshot.wird.progress * 100)}%` }]} />
          </View>
        </Pressable>
      ) : null}

      <PrayerSheet
        prayer={prayerFor}
        time={prayerFor ? timeOf(prayerFor) : ''}
        onClose={() => setPrayerFor(null)}
        onPreAlarm={(id) => {
          setPrayerFor(null);
          setAlarmFor(id);
        }}
        onMuezzin={(id) => {
          setPrayerFor(null);
          setAdhanFor(id);
        }}
        onAllSettings={
          onOpenSettings
            ? () => {
                setPrayerFor(null);
                onOpenSettings();
              }
            : undefined
        }
      />
      <PreAlarmSheet prayer={alarmFor} at={alarmFor ? todayTimes[alarmFor] : now} onClose={() => setAlarmFor(null)} pickers={pickers} />
      <PrayerAdhanSheet prayer={adhanFor} at={adhanFor ? todayTimes[adhanFor] : now} onClose={() => setAdhanFor(null)} pickers={pickers} />
    </ScrollView>
  );
}

/** Soft session card: a sun for the morning, a moon for the evening, and a progress bar. */
function AzkarCard({ kind, ui, done, total, onPress, testID }: { kind: SessionKind; ui: Ui; done: number; total: number; onPress: () => void; testID: string }) {
  const { t, tokens } = ui;
  const morning = kind === 'm';
  const look = morning ? morningLook(tokens) : eveningLook(tokens);
  const pct = total ? Math.round((done / total) * 100) : 0;
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={`${t.azkarTitle[kind]}${t.common.comma}${t.home.cardSub(done, total)}`}
      onPress={onPress}
      style={({ pressed }) => [softCard(tokens, 22), styles.azkarCard, { backgroundColor: look.bg }, pressed && styles.pressed]}
    >
      <View style={[styles.badge, { backgroundColor: look.badge }]}>
        <Icon name={morning ? 'sun' : 'moon'} size={22} color={look.icon} fill={morning ? 'none' : look.icon} />
      </View>
      <Text style={[styles.azkarTitle, { color: look.ink }]}>{t.azkarTitle[kind]}</Text>
      <Text style={[styles.azkarSub, { color: look.muted }]}>{t.home.cardSub(done, total)}</Text>
      <View style={[styles.bar, { backgroundColor: look.track }]}>
        <View style={[styles.barFill, { width: `${pct}%`, backgroundColor: look.fill }]} />
      </View>
    </Pressable>
  );
}

function morningLook(c: Tokens) {
  return { bg: c.mode === 'dark' ? c.cardAlt : '#FFF8E6', badge: '#FFE7A8', icon: '#C77B0A', ink: c.ink, muted: c.muted, track: c.mode === 'dark' ? c.line : '#F3E3B8', fill: GOLD.deep };
}
/** The evening card follows the appearance too: night navy in dark mode, a soft moonlit card in light mode. */
function eveningLook(c: Tokens) {
  return c.mode === 'dark'
    ? { bg: NIGHT.card, badge: '#24324B', icon: '#F0C873', ink: NIGHT.ink, muted: NIGHT.muted, track: NIGHT.track, fill: NIGHT.accent }
    : { bg: '#EEF0F7', badge: '#DCE0EE', icon: c.sessionFill.e, ink: c.ink, muted: c.muted, track: '#D7DBE8', fill: c.sessionFill.e };
}

const styles = StyleSheet.create({
  wirdCard: { padding: 16, gap: 6 },
  wirdHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  wirdTitle: { fontFamily: FONTS.bold, fontSize: 16 },
  wirdLine: { fontFamily: FONTS.semibold, fontSize: 14.5 },
  wirdTrack: { height: 6, borderRadius: 3, overflow: 'hidden', marginTop: 4 },
  wirdFill: { height: 6, borderRadius: 3 },
  content: { padding: 20, paddingTop: 8, paddingBottom: 32, gap: 16 },
  header: { gap: 4 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  muted: { fontFamily: FONTS.regular, fontSize: 13, flexShrink: 1 },
  // Room on both sides for the overhang of «هـ» and other end glyphs; the negative margin keeps
  // the text where it was. Three lines so long month names (German, at 130%) are never cut.
  hijri: { flexShrink: 1, fontFamily: FONTS.bold, fontSize: 24, paddingHorizontal: 4, marginHorizontal: -4 },
  hijriRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  hijriTap: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 4 },
  // Keeps its full width, as before the arrow: the place name beside it is the one that gives way.
  dateTap: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  links: { flexDirection: 'row', gap: 6 },
  linksGrid: { flexWrap: 'wrap', width: 66, gap: 4 },
  linkBtn: { width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  linkBtnSmall: { width: 31, height: 31, borderRadius: 10 },
  nextCard: { borderRadius: RADIUS.card, padding: 20, gap: 8 },
  skyRow: { alignItems: 'flex-start', marginBottom: -12 },
  sunriseRow: { minHeight: 44 },
  sunriseName: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  sunriseText: { fontSize: 15 },
  nextLabel: { fontFamily: FONTS.regular, fontSize: 14, opacity: 0.9 },
  liveClock: { fontFamily: FONTS.bold, fontSize: 24, fontVariant: ['tabular-nums'] },
  nextName: { fontFamily: FONTS.bold, fontSize: 34 },
  nextTime: { fontFamily: FONTS.semibold, fontSize: 26 },
  // The words give way (wrap) so the live clock beside them always stays inside the card.
  shrink: { flexShrink: 1, minWidth: 0, marginEnd: 8 },
  list: { paddingHorizontal: 8, paddingVertical: 6 },
  prayerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 48, paddingHorizontal: 12, borderRadius: 12 },
  nextRow: { borderStartWidth: 4, marginVertical: 2 },
  prayerName: { fontFamily: FONTS.medium, fontSize: 16 },
  nameCell: { flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 1, flexWrap: 'wrap' },
  prayerTime: { fontFamily: FONTS.medium, fontSize: 16 },
  bold: { fontFamily: FONTS.bold },
  shieldCard: { borderRadius: RADIUS.card, padding: 16, gap: 14 },
  shieldRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  shieldInfo: { flex: 1, gap: 4 },
  shieldTitle: { fontFamily: FONTS.bold, fontSize: 18, color: '#FFFFFF' },
  shieldMuted: { fontFamily: FONTS.regular, fontSize: 13, color: '#C5CBD6' },
  cheer: { fontFamily: FONTS.semibold, fontSize: 14, color: GOLD.light },
  quick: { flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: '#0E2A66', borderRadius: 22, padding: 16, shadowColor: '#2F7BFF', shadowOpacity: 0.35, shadowRadius: 16, shadowOffset: { width: 0, height: 6 }, elevation: 4 },
  quickInfo: { flex: 1, gap: 2 },
  quickTitle: { fontFamily: FONTS.bold, fontSize: 16, color: '#FFFFFF' },
  quickSub: { fontFamily: FONTS.regular, fontSize: 13, color: '#BFDBFF' },
  azkarRow: { flexDirection: 'row', gap: 12 },
  azkarCard: { flex: 1, padding: 16, gap: 8, minHeight: 140 },
  pressed: { transform: [{ scale: 0.98 }] },
  pressedSoft: { opacity: 0.7 },
  placeTap: { flexShrink: 1 },
  timeCell: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  badge: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  azkarTitle: { fontFamily: FONTS.bold, fontSize: 17 },
  azkarSub: { fontFamily: FONTS.regular, fontSize: 13 },
  bar: { height: 6, borderRadius: 3, overflow: 'hidden', marginTop: 'auto' },
  barFill: { height: 6, borderRadius: 3 },
});
