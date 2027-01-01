/** Home: dates, next prayer with a live countdown, today's times, the active shield and the azkar cards. */
import { Chevron } from '../components/Chevron';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Animated, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View, type ScrollViewInstance } from 'react-native';
import { userAzkar } from '../../domain/azkarCounts';
import { NAWAWI } from '../../data/nawawi';
import { PAGE_STARTS } from '../../data/quranMeta';
import { isCore, memoCounts } from '../../domain/nawawi';
import { pageOf, refOf } from '../../domain/wird';
import { homeCardOf } from '../../domain/tasmee';
import { suraName } from '../quranUi';
import { ScrollHint, SectionLabel, SectionTile, SkyTile, TeachTile, WirdRing } from '../components/HomeTiles';
import { boardIndices, essentialIndices } from '../../domain/essentials';
import type { Quick } from '../../domain/quick';
import { iqamaNow } from '../../domain/iqama';
import { addDays, computeDayTimes } from '../../domain/prayerTimes';
import { moonPhaseAt, skyState } from '../../domain/sky';
import { subsetProgress } from '../../domain/progress';
import type { PrayerId, SessionKind } from '../../domain/types';
import { zikrTitle } from '../../i18n/zikr';
import { useApp } from '../../state/AppState';
import { tintYears } from '../components/HijriYear';
import { UpdateBanner } from '../components/UpdateBanner';
import { HourChip, HourRoom, WeatherChip } from '../components/WeatherChip';
import { hourAt, isDayAt, weatherLook } from '../../domain/weather';
import { QuickAccess } from '../quick/QuickAccess';
import { QuickCarousel, type QuickCard } from '../components/QuickCarousel';
import { DISCOVERIES } from '../../domain/tour';
import { TOUR_TEXT } from '../../i18n/tour';
import { askDiscover } from '../tour/bus';
import { scroller } from '../tour/reveal';
import { spot } from '../tour/spots';
import { TalibMark } from '../components/TalibScene';
import { QuranStarIcon } from '../components/ColorIcons';
import { useWeather, type WeatherDeps } from '../useWeather';
import { ExactAlarmWarning, type ExactAlarmControl } from '../components/ExactAlarmWarning';
import { FullScreenWarning } from '../components/FullScreenWarning';
import { FlashGlow } from '../components/FlashGlow';
import { Icon, type IconName } from '../components/Icon';
import { SECTION_COLORS } from '../components/ColorTile';
import { SkyArc } from '../components/SkyArc';
import { useCountdown, useNowMs } from '../components/LiveCountdown';
import { Deferred, useStaged } from '../deferred';
import type { Fmt } from '../../i18n/format';
import { MedallionBoard } from '../components/MedallionBoard';
import { AlarmBell } from '../components/AlarmBell';
import { BookCard } from '../components/BookScenes';
import { PrayerSheets, type PrayerSheetsHandle } from '../components/PrayerSheets';
import { StoppedWarning, type StopProbe } from '../components/StoppedWarning';
import { type SoundPickers } from '../components/PreAlarmSheet';
import { pickAudioFile, pickRingtone } from '../../services/soundPick';
import { Sapphire } from '../components/Sapphire';
import { Shield } from '../components/Shield';
import { FONTS, GOLD, NIGHT, RADIUS, softCard } from '../theme';
import { locationLabel, useUi } from '../useUi';
import { useScreenSize } from '../useScreen';
import { flashOpacity, useBreath, useReducedMotion } from '../useBreath';

import { ProgramsSection } from '../components/TalibHome';

/** The khatma and Nawawi colours of the board (design أ). */
const WIRD_COLOR = '#0B6E8C';

/** Once the home page has been scrolled, the arrow inviting to scroll stays away. */
let hintGone = false;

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
  /** The quick links at the end of the Hijri date (Mohamed, 12 Dec), and the book tiles. */
  onOpenSection?: (key: QuickSection) => void;
  /** Opens the mushaf on a page; `listen` opens its recitation sheet («المصحف المعلّم»). */
  /** `tasmee`: the ayah to start «التسميع» from (the home card of a sura in progress). */
  onOpenQuran?: (target: { page: number; listen?: boolean; tasmee?: number }) => void;
  /** Opens «طالب العلم» (the programmes section and its reminder banner). */
  onOpenTalib?: () => void;
  /** A shortcut of «وصول سريع». */
  onOpenQuick?: (q: Quick) => void;
  /** «تحديث متاح»: shown first when Play offers this phone a newer build (AppShell). */
  update?: { readonly onUpdate: () => void; readonly onClose: () => void };
  /** Tests and the gallery: where the temperature comes from (useWeather). */
  weather?: WeatherDeps;
}

type QuickLink = 'riyadh' | 'hadith' | 'calendar' | 'stats';
export type QuickSection = QuickLink | 'hisn' | 'nawawi' | 'qibla';

export function HomeScreen({ onOpenAzkar, onOpenWird, onOpenQuran, onOpenTalib, onOpenQuick, update, weather, exactAlarms, onOpenCalendar, onOpenSettings, onOpenSection, pickers = DEFAULT_PICKERS, stopProbe }: Props) {
  const { now, clock, settings, snapshot, summaryFor, updateSettings } = useApp();
  const toDiscover = DISCOVERIES.length - settings.discovered.length;
  const ui = useUi();
  const { t, f, lang, tokens: c, rtl } = ui;
  const dateShadow = c.mode === 'dark'
    ? { textShadowColor: 'rgba(0,0,0,0.85)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 3 }
    : { textShadowColor: 'rgba(15,25,45,0.24)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 2 };
  const screen = useScreenSize();
  const small = screen.width < 360;
  const morning = summaryFor('m');
  const evening = summaryFor('e');
  const azkar = userAzkar(settings);
  const quick = subsetProgress(summaryFor(snapshot.session.kind), essentialIndices(azkar, settings.order));
  // The live seconds live in their own small texts (NextCount): ticking here re-drew the whole home
  // page every second, carousel and medal board included (20 Dec, the lag on the home tab).
  const minuteMs = useNowMs(clock, 60000);
  // Between an adhan and its iqama the card counts to the iqama (Mohamed, 27 Dec), then to the next prayer again.
  const iqama = useMemo(() => iqamaNow(new Date(Math.max(minuteMs, now.getTime())), settings), [minuteMs, now, settings]);
  const coming = iqama ? { id: iqama.id, label: t.home.iqamaOf(t.prayers[iqama.id]), name: t.settings.iqama.title, atMs: iqama.at.getTime(), time: f.clock(iqama.at) } : { ...snapshot.next, label: t.home.nextPrayer };
  const phraseA11y = f.countdown(minuteMs, coming.atMs);
  // The page draws its light part with the tap; its heavy parts come in after the opening motion, one a frame.
  const stage = useStaged(6);
  const alert = snapshot.azkarAlert;
  // While the azkar time runs out, the closing time (Maghrib or sunrise), its
  // countdown and the shield breathe in amber, like the widget.
  const urgent = alert.level === 'urgent' && alert.endsAtMs !== null;
  const breath = useBreath(urgent);
  const nextFlashes = urgent && snapshot.next.id === alert.endsAt;
  const nextOpacity = nextFlashes ? flashOpacity(breath) : 1;
  const rowFlash = (id: string) => (urgent && id === alert.endsAt ? <FlashGlow testID={`prayer-row-${id}-flash`} breath={breath} variant="wash" radius={12} /> : null);
  const sky = useMemo(() => {
    const times = computeDayTimes(now, settings.location, settings.offsets, settings.method, settings.asr);
    return skyState(now, settings.location, times);
  }, [now, settings.location, settings.offsets, settings.method, settings.asr]);
  const s = styles;
  // The sky takes at most about half the card on narrow phones, leaving room for the prayer's name.
  const { width: screenW } = useWindowDimensions();
  const skyScale = screenW < 360 ? 0.6 : Math.min(1, ((screenW - 80) * 0.45) / 150);
  // Fast actions (Mohamed, 8 Dec): every part of the home page opens what it shows.
  // The prayers' sheets keep which one is open to themselves: this page is not drawn again for them.
  const sheets = useRef<PrayerSheetsHandle>(null);
  const todayTimes = useMemo(() => computeDayTimes(now, settings.location, settings.offsets, settings.method, settings.asr), [now, settings.location, settings.offsets, settings.method, settings.asr]);
  // The listed day's times: today's, or tomorrow's once Isha has passed (as the list shows).
  const listTimes = useMemo(
    () => (todayTimes.isha.getTime() <= now.getTime() ? computeDayTimes(addDays(now, 1), settings.location, settings.offsets, settings.method, settings.asr) : todayTimes),
    [todayTimes, now, settings.location, settings.offsets, settings.method, settings.asr],
  );
  /** Time left until the prayer, rounded up to the minute; null once it has come. */
  const leftOf = (id: PrayerId): number | null => {
    const ms = listTimes[id].getTime() - now.getTime();
    return ms > 0 ? Math.ceil(ms / 60000) * 60000 : null;
  };
  const pressed = ({ pressed: p }: { pressed: boolean }) => (p ? s.pressedSoft : null);
  const still = useReducedMotion();
  // The scroll hint shows until the first scroll down, then not again while the app runs.
  const [hintOff, setHintOff] = useState(hintGone);
  const [viewH, setViewH] = useState(0);
  const [contentH, setContentH] = useState(0);
  const lastPage = settings.quran.page;
  const lastRef = refOf(PAGE_STARTS[lastPage - 1]);
  const memo = memoCounts(settings.nawawiMemo, NAWAWI.filter(isCore));
  // Two book tiles a row when three would squeeze long titles (small phones, large text).
  const narrowTiles = screen.width < 380 || screen.fontScale > 1.15;

  // The sliding cards in place of the four quick links, «طالب العلم» first (Mohamed, 16 Dec).
  const art = (key: IconName) => <Icon name={key} size={46} color="#FFFFFF" strokeWidth={1.8} />;
  // Mohamed's Quran mark «القرآن الكريم» in the eight-point star (board «أيقونة القرآن», pick أ), in white on the card.
  const quranArt = <QuranStarIcon size={64} color="#FFFFFF" testID="home-card-quran-star" />;
  // «التسميع» of a sura in progress (Mohamed, 18 Dec): how much of it was recited (19 Dec), first among the cards.
  // Only a tasmee from memory counts; a long press hides it, and it goes by itself after 14 days
  // without a tasmee of the sura (Islamic review, 18 Dec: a reminder, not insistence).
  const tasmeeCard = homeCardOf(settings.quran.tasmee, now.getTime());
  const cards: QuickCard[] = ([
    onOpenQuran &&
      tasmeeCard && {
        key: 'tasmee',
        title: t.tasmee.homeTitle(suraName(tasmeeCard.sura, lang)),
        sub: t.tasmee.homeDone(tasmeeCard.done.pct),
        progress: tasmeeCard.done.n / tasmeeCard.done.of,
        // Green, as Mohamed asked (19 Dec): a deep green apart from the Quran card's emerald.
        color: '#166534',
        art: art('mic'),
        onOpen: () => onOpenQuran({ page: pageOf(tasmeeCard.next), tasmee: tasmeeCard.next }),
        onHide: () => updateSettings((x) => ({ ...x, quran: { ...x.quran, tasmee: { ...x.quran.tasmee, homeCard: false } } })),
        hideHint: t.tasmee.homeCardA11y,
      },
    onOpenTalib && { key: 'talib', title: settings.talib.title || t.talib.title, sub: t.home.cards.talib, color: '#9A6B1F', art: <TalibMark dark={false} mirror={!rtl} id="hc" />, onOpen: onOpenTalib },
    onOpenQuran && { key: 'quran', title: t.quran.title, sub: t.home.cards.quran, color: SECTION_COLORS.quran, art: quranArt, onOpen: () => onOpenQuran({ page: settings.quran.page }) },
    onOpenSection && { key: 'riyadh', title: t.riyadh.title, sub: t.home.cards.riyadh, color: '#4D7C0F', art: art('riyadh'), onOpen: () => onOpenSection('riyadh') },
    onOpenSection && { key: 'hadith', title: t.tabs.hadith, sub: t.home.cards.hadith, color: SECTION_COLORS.hadith, art: art('hadith'), onOpen: () => onOpenSection('hadith') },
    onOpenSection && { key: 'hisn', title: t.tabs.hisn, sub: t.home.cards.hisn, color: '#0284C7', art: art('hisn'), onOpen: () => onOpenSection('hisn') },
    onOpenWird && { key: 'wird', title: t.wird.title, sub: t.home.cards.wird, color: '#15803D', art: quranArt, onOpen: onOpenWird },
    onOpenSection && { key: 'calendar', title: t.tabs.calendar, sub: t.home.cards.calendar, color: '#DC2626', art: art('calendar'), onOpen: () => onOpenSection('calendar') },
    onOpenSection && { key: 'stats', title: t.tabs.stats, sub: t.home.cards.stats, color: '#4F46E5', art: art('stats'), onOpen: () => onOpenSection('stats') },
    onOpenSection && { key: 'qibla', title: t.tabs.qibla, sub: t.home.cards.qibla, color: '#0F766E', art: art('qibla'), onOpen: () => onOpenSection('qibla') },
  ] as (QuickCard | undefined | false)[]).filter((x): x is QuickCard => !!x);

  // The temperature (Mohamed, 16 Dec): at the saved place, unless switched off in Settings.
  const reading = useWeather(settings.showWeather, settings.location.latitude, settings.location.longitude, now.getTime(), weather);
  const maghribMs = snapshot.prayers.find((p) => p.id === 'maghrib')?.atMs;
  const dayNow = reading ? isDayAt(reading, now.getTime(), snapshot.sunrise.atMs, maghribMs) : undefined;
  // White text on the card: a dark card (soft shadows under the clouds); dark text: a light one (a thin grey edge).
  const cardSurface: 'dark' | 'light' = c.onAccent.toUpperCase() === '#FFFFFF' ? 'dark' : 'light';
  // Beside each prayer: that hour's forecast, sun or moon by the sun at that hour (Mohamed, 21 Dec, design أ).
  const hourOf = (atMs?: number) => {
    if (!reading || atMs === undefined) return null;
    const h = hourAt(reading, atMs);
    return h ? { temp: h.temp, look: weatherLook(h.code, isDayAt(reading, atMs, snapshot.sunrise.atMs, maghribMs), h.clouds) } : null;
  };
  // What each column of the times must hold at its widest: the longest countdown a day can have, the longest name,
  // the day's longest time and reading, in the font's widest digits. Every row carries them unseen, so the columns
  // stand under each other and a countdown is one line at any hour. (They were measured once and kept: a phone left
  // open from Maghrib kept the short countdowns' width, and «د» fell to a second line; Mohamed, 21 and 25 Dec.)
  const longest = (xs: string[]) => widest(xs.reduce((a, b) => (b.length > a.length ? b : a), ''));
  const holds = {
    left: t.home.leftBadge(widest(f.duration((23 * 60 + 33) * 60_000))),
    name: snapshot.prayers.map((p) => p.name).reduce((a, b) => (b.length > a.length ? b : a), ''),
    time: longest(snapshot.prayers.map((p) => p.time)),
    temp: longest([...snapshot.prayers, snapshot.sunrise].map((p) => hourOf(p.atMs)).map((h) => (h ? `${f.num(h.temp)}°` : ''))),
  };
  /** That hour's weather in a row's middle band; nothing when it is off or not known. */
  const hourCell = (id: string, atMs: number | undefined, dim: boolean) => {
    const h = hourOf(atMs);
    return h ? (
      <View style={s.hourCell}>
        <View testID={`prayer-weather-cell-${id}`} style={s.hourBox}>
          <Hold><HourRoom text={holds.temp} /></Hold>
          <HourChip
            testID={`prayer-weather-${id}`}
            temp={h.temp}
            look={h.look}
            ink={c.ink}
            surface={c.mode === 'dark' ? 'dark' : 'light'}
            dim={dim}
            label={`${f.num(h.temp)}°${t.common.comma}${t.settings.weatherKinds[h.look.kind]}`}
            moon={h.look.night ? moonPhaseAt(new Date(atMs ?? now.getTime()), settings.location) : undefined}
          />
        </View>
      </View>
    ) : null;
  };
  // How far the phone's text size may grow a row: on the narrowest phones not at all, for one line comes first.
  const rowScale = screenW < 360 ? 1 : 1.3;

  // The tour brings its stops into view (ui/tour/reveal).
  const page = useRef<ScrollViewInstance>(null);
  const pageAt = useRef(0);
  useEffect(() => scroller('home', { node: () => page.current, at: () => pageAt.current, to: (y) => page.current?.scrollTo({ y, animated: true }) }), []);

  return (
    <View style={s.root}>
    <ScrollView
      // Clear, so the background drawn behind home shows through (AppShell, AppBackground).
      style={{ backgroundColor: 'transparent' }}
      contentContainerStyle={s.content}
      testID="home-screen"
      ref={page}
      scrollEventThrottle={64}
      onLayout={(e) => setViewH(e.nativeEvent.layout.height)}
      onContentSizeChange={(_, h) => setContentH(h)}
      onScroll={(e) => {
        pageAt.current = e.nativeEvent.contentOffset.y;
        if (e.nativeEvent.contentOffset.y > 40 && !hintGone) {
          hintGone = true;
          setHintOff(true);
        }
      }}
    >
      <StoppedWarning probe={stopProbe} onFix={onOpenSettings} />
      {Object.values(settings.alerts).some((m) => m !== 'silent') ? <ExactAlarmWarning control={exactAlarms} testID="home-exact-alarm" /> : null}
      <FullScreenWarning testID="home-full-screen" />
      <View style={s.header}>
        {/* A small phone with large text: the place takes a line of its own, not a narrow column. */}
        <View style={[s.rowBetween, small && screen.fontScale > 1.15 && s.wraps]}>
          {/* Both dates read as tappable (Mohamed, 15 Dec, design ج): a soft shadow under the letters
              and a small arrow after each, like «اقرأها الآن». */}
          <Pressable testID="home-gregorian-open" accessibilityRole="button" accessibilityLabel={t.home.openGregorian(f.gregorian(now))} onPress={() => onOpenCalendar?.('greg')} disabled={!onOpenCalendar} style={(st) => (small ? pressed(st) : [s.dateTap, pressed(st)])} hitSlop={8}>
            <Text testID="home-gregorian" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75} style={[s.muted, s.bold, dateShadow, { color: c.muted }]}>{tintYears(f.gregorianYear(now), lang, c.hijriYear)}</Text>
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
          {/* «اكتشف درع المسلم» (Mohamed, 1 Jan, design ج): under the place's name, with how many are left to open. */}
          <Pressable ref={spot('home-discover')} collapsable={false} testID="home-discover" accessibilityRole="button" accessibilityLabel={TOUR_TEXT[lang].discoverOpen(toDiscover ? f.num(toDiscover) : null)} onPress={askDiscover} hitSlop={6} style={(st) => [s.discover, { backgroundColor: c.card }, pressed(st)]}>
            <Icon name="compass" size={21} color={c.accent} strokeWidth={2} />
            {toDiscover ? (
              <View testID="home-discover-left" style={[s.discoverLeft, { borderColor: c.bg }]}>
                <Text allowFontScaling={false} style={s.discoverLeftText}>{f.num(toDiscover)}</Text>
              </View>
            ) : null}
          </Pressable>
        </View>
      </View>

      {update ? <UpdateBanner onUpdate={update.onUpdate} onClose={update.onClose} /> : null}
      {/* The azkar and «طالب العلم» warnings moved to the bell beside the light/dark switch (Mohamed,
          18 Dec, design ب: components/HomeBell). */}
      {/* Every section, one card at a time, «طالب العلم» first (Mohamed, 16 Dec: board أ), right
          right under the date. */}
      {cards.length ? (
        <Deferred ready={stage >= 1} height={176} testID="home-loading-cards">
          <View ref={spot('home-cards')} collapsable={false}>
            <QuickCarousel cards={cards} />
          </View>
        </Deferred>
      ) : null}

      <Pressable testID="next-card" onPress={() => sheets.current?.open('prayer', coming.id)} style={(st) => [s.nextCard, { backgroundColor: c.accent }, pressed(st)]} accessibilityRole="button" accessibilityLabel={`${iqama ? coming.label : `${t.home.nextPrayer} ${coming.name}`} ${coming.time}${t.common.comma}${phraseA11y}`}>
        {/* Two compact columns (Mohamed, 17 Dec): the label, the prayer, the time left and the
            weather on one side; the sky, the prayer's time and the clock on the other. */}
        <View style={s.nextCols}>
          <View style={[s.nextCol, s.shrink]}>
            <Text style={[s.nextLabel, { color: c.onAccent }]}>{iqama ? t.prayers[iqama.id] : t.home.nextPrayer}</Text>
            <Animated.Text testID="next-name" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} maxFontSizeMultiplier={1.15} style={[s.nextName, { color: c.onAccent, opacity: nextOpacity }]}>{coming.name}</Animated.Text>
            <NextCount testID="next-countdown" show="phrase" target={coming.atMs} clock={clock} f={f} style={[s.nextLabel, { color: c.onAccent }]} />
            {reading ? <View style={s.weatherRow}><WeatherChip w={reading} ink={c.onAccent} compact={screenW < 360} day={dayNow} surface={cardSurface} room={screenW - 100 - Math.round(150 * skyScale)} moon={sky.moonPhase} /></View> : null}
          </View>
          <View style={[s.nextCol, s.nextEnd]}>
            <SkyArc sky={sky} ink={c.onAccent} scale={skyScale} look={reading ? weatherLook(reading.code, dayNow ?? reading.day, reading.clouds) : undefined} surface={cardSurface} label={t.home.skyA11y(sky.phase, sky.sun ? sky.sun.progress : null, !!sky.moon)} />
            <Text maxFontSizeMultiplier={1.15} style={[s.nextTime, { color: c.onAccent }]}>{coming.time}</Text>
            <NextCount testID="next-clock" show="clock" target={coming.atMs} clock={clock} f={f} style={[s.liveClock, { color: c.onAccent, opacity: nextOpacity }]} />
          </View>
        </View>
      </Pressable>

      <SectionLabel text={t.home.prayerTimes} color={c.muted} testID="home-sec-times" />
      <View ref={spot('home-times')} collapsable={false} style={[softCard(c, 20), s.list]} accessibilityLabel={t.home.prayerTimes}>
        {snapshot.prayers.map((p, i) => (
          <Pressable
            key={p.id}
            testID={`prayer-row-${p.id}`}
            accessibilityRole="button"
            accessibilityLabel={t.home.prayerA11y(p.name, p.time)}
            accessibilityState={{ selected: p.isNext }}
            onPress={() => sheets.current?.open('prayer', p.id)}
            style={(st) => [s.prayerRow, i < snapshot.prayers.length - 1 && !p.isNext && { borderBottomWidth: 1, borderBottomColor: c.line }, p.isNext && [s.nextRow, { backgroundColor: c.highlightRow, borderStartColor: c.accent }], st.pressed && { backgroundColor: c.highlightRow }]}
          >
            {rowFlash(p.id)}
            <View testID={`prayer-name-cell-${p.id}`} style={s.nameCell}>
              <Hold>
                <Text maxFontSizeMultiplier={rowScale} style={[s.prayerName, s.bold]}>{`${holds.name} `}</Text>
                <Text maxFontSizeMultiplier={rowScale} style={[s.leftLine, s.bold]}>{`${holds.left} `}</Text>
              </Hold>
              <Text numberOfLines={1} maxFontSizeMultiplier={rowScale} style={[s.prayerName, { color: c.ink }, p.isNext && s.bold]}>{p.name}</Text>
              {/* How long is left until it, on its own line under the name (Mohamed, 15 Dec, design أ);
                  nothing once it has passed. */}
              {leftOf(p.id) ? (
                <Text testID={`prayer-left-${p.id}`} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.58} maxFontSizeMultiplier={rowScale} style={[s.leftLine, { color: p.isNext ? c.accent : c.muted }, p.isNext && s.bold]}>
                  {t.home.leftBadge(f.duration(leftOf(p.id) as number))}
                </Text>
              ) : null}
            </View>
            {hourCell(p.id, p.atMs, !p.isNext && !leftOf(p.id))}
            <View testID={`prayer-time-cell-${p.id}`} style={s.timeCol}>
            <Hold><View style={s.timeCell}><Text maxFontSizeMultiplier={rowScale} style={[s.prayerTime, s.bold]}>{holds.time}</Text><View style={s.bellRoom} /></View></Hold>
            <View style={s.timeCell}>
              <Text maxFontSizeMultiplier={rowScale} style={[s.prayerTime, { color: c.ink }, p.isNext && s.bold]}>{p.time}</Text>
              {/* The alarm before the prayer, at the row's end, as in settings (Mohamed, 13 Dec). */}
              <AlarmBell
                on={settings.preAlarms[p.id].on}
                size="sm"
                onPress={() => sheets.current?.open('alarm', p.id)}
                label={t.settings.preAlarm.bellA11y(p.name)}
                testID={`home-bell-${p.id}`}
              />
            </View>
            </View>
          </Pressable>
        )).flatMap((row, i) =>
          snapshot.prayers[i].id === 'fajr'
            ? [
                row,
                // Sunrise sits between Fajr and Dhuhr, quieter: it is not a prayer.
                <Pressable key="sunrise" testID="prayer-row-sunrise" accessibilityRole="button" accessibilityLabel={t.home.prayerA11y(snapshot.sunrise.name, snapshot.sunrise.time)} onPress={onOpenSettings} disabled={!onOpenSettings} style={(st) => [s.prayerRow, s.sunriseRow, { borderBottomWidth: 1, borderBottomColor: c.line }, st.pressed && { backgroundColor: c.highlightRow }]}>
                  {rowFlash('sunrise')}
                  {/* The same columns as the prayers, so its temperature stands under theirs (Mohamed, 26 Dec). */}
                  <View testID="prayer-name-cell-sunrise" style={s.nameCell}>
                    <Hold>
                      <Text maxFontSizeMultiplier={rowScale} style={[s.prayerName, s.bold]}>{`${holds.name} `}</Text>
                      <Text maxFontSizeMultiplier={rowScale} style={[s.leftLine, s.bold]}>{`${holds.left} `}</Text>
                    </Hold>
                    <View style={s.sunriseName}>
                      <Icon name="sun" size={16} color={c.muted} />
                      <Text maxFontSizeMultiplier={rowScale} style={[s.prayerName, s.sunriseText, { color: c.muted }]}>{snapshot.sunrise.name}</Text>
                    </View>
                  </View>
                  {hourCell('sunrise', snapshot.sunrise.atMs, snapshot.sunrise.atMs <= now.getTime())}
                  <View testID="prayer-time-cell-sunrise" style={s.timeCol}>
                    <Hold><View style={s.timeCell}><Text maxFontSizeMultiplier={rowScale} style={[s.prayerTime, s.bold]}>{holds.time}</Text><View style={s.bellRoom} /></View></Hold>
                    <Text maxFontSizeMultiplier={rowScale} style={[s.prayerTime, s.sunriseText, { color: c.muted }]}>{snapshot.sunrise.time}</Text>
                  </View>
                </Pressable>,
              ]
            : [row],
        )}
      </View>

      <Deferred ready={stage >= 2} height={260} testID="home-loading-now">
      <SectionLabel text={t.home.sections.now} color={c.muted} testID="home-sec-now" />
      <View style={s.tileRow}>
        <SkyTile testID="open-morning" kind="m" dark={c.mode === 'dark'} still={still} title={t.azkarTitle.m} sub={t.home.cardSub(morning.doneCount, morning.total)} progress={morning.total ? morning.doneCount / morning.total : 0} onPress={() => onOpenAzkar('m')} a11y={`${t.azkarTitle.m}${t.common.comma}${t.home.cardSub(morning.doneCount, morning.total)}`} />
        <SkyTile testID="open-evening" kind="e" dark={c.mode === 'dark'} still={still} title={t.azkarTitle.e} sub={t.home.cardSub(evening.doneCount, evening.total)} progress={evening.total ? evening.doneCount / evening.total : 0} onPress={() => onOpenAzkar('e')} a11y={`${t.azkarTitle.e}${t.common.comma}${t.home.cardSub(evening.doneCount, evening.total)}`} />
      </View>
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
      {onOpenQuick ? <QuickAccess onOpen={onOpenQuick} /> : null}
      </Deferred>


      {onOpenQuran ? (
        <Deferred ready={stage >= 3} height={230} testID="home-loading-quran">
          <SectionLabel text={t.home.sections.quran} color={c.muted} testID="home-sec-quran" />
          <Pressable
            testID="home-continue"
            accessibilityRole="button"
            accessibilityLabel={`${t.quran.continue}${t.common.comma}${t.quran.continueAt(suraName(lastRef.sura, lang), lastRef.aya)}${t.common.comma}${t.quran.pageOf(lastPage)}`}
            onPress={() => onOpenQuran({ page: lastPage })}
            style={(st) => [softCard(c, 18), s.cont, pressed(st)]}
          >
            <View style={[s.contBadge, { backgroundColor: `${SECTION_COLORS.quran}1F` }]}>
              <Icon name="quran" size={22} color={SECTION_COLORS.quran} />
            </View>
            <View style={s.contInfo}>
              <Text style={[s.wirdTitle, { color: c.ink }]}>{t.quran.continue}</Text>
              <Text style={[s.muted, { color: c.muted }]}>{`${t.quran.continueAt(suraName(lastRef.sura, lang), lastRef.aya)}${t.common.comma}${t.quran.pageOf(lastPage)}`}</Text>
              {/* What the bar shows, written beside it (Mohamed, 16 Dec: «الشريط الأخضر بيدل على إيه؟»). */}
              <View style={s.shareRow}>
                <View style={[s.wirdTrack, s.shareTrack, { backgroundColor: c.track }]}>
                  <View style={[s.wirdFill, { backgroundColor: SECTION_COLORS.quran, width: `${Math.max(2, Math.round((lastPage / PAGE_STARTS.length) * 100))}%` }]} />
                </View>
                <Text testID="home-continue-share" style={[s.share, { color: SECTION_COLORS.quran }]}>{t.home.mushafShare(f.num(Math.round((lastPage / PAGE_STARTS.length) * 100)))}</Text>
              </View>
            </View>
            <Chevron direction={rtl ? 'left' : 'right'} color={c.muted} size={16} />
          </Pressable>
          <View style={s.tileRow}>
            <View ref={spot('home-teach')} collapsable={false} style={s.wide}>
              <TeachTile testID="home-teach" rtl={rtl} stacked={narrowTiles} still={still} title={t.home.teach} sub={t.home.teachSub} onPress={() => onOpenQuran({ page: lastPage, listen: true })} />
            </View>
            {onOpenWird ? (
              <SectionTile
                testID="home-wird"
                tokens={c}
                rtl={rtl}
                still={still}
                color={WIRD_COLOR}
                art={<WirdRing color={WIRD_COLOR} progress={snapshot.wird.progress} still={still} />}
                title={t.wird.title}
                sub={snapshot.wird.state === 'none' ? t.wird.widget.start : snapshot.wird.percentLabel}
                a11y={`${snapshot.wird.title}${t.common.comma}${snapshot.wird.line}`}
                onPress={onOpenWird}
              />
            ) : null}
          </View>
        </Deferred>
      ) : null}

      {onOpenSection ? (
        <Deferred ready={stage >= 4} height={300} testID="home-loading-books">
          <SectionLabel text={t.home.sections.books} color={c.muted} testID="home-sec-books" />
          {/* Drawn scenes (Mohamed, 15 Dec, design أ): Riyad across the screen, Hisn and the Forty
              side by side under it so the books take little room. */}
          <BookCard testID="home-tile-riyadh" kind="riyadh" wide rtl={rtl} still={still} title={t.riyadh.title} sub={t.home.riyadhSub} onPress={() => onOpenSection('riyadh')} />
          <View style={s.tileRow}>
            <BookCard testID="home-tile-hisn" kind="hisn" rtl={rtl} still={still} title={t.tabs.hisn} sub={t.home.hisnSub} onPress={() => onOpenSection('hisn')} />
            <BookCard place={spot('home-nawawi')} testID="home-tile-nawawi" kind="nawawi" rtl={rtl} still={still} lit={memo.done} title={t.nawawi.title} sub={t.nawawi.progress(f.num(memo.done), f.num(memo.total))} onPress={() => onOpenSection('nawawi')} />
          </View>
        </Deferred>
      ) : null}

      {onOpenTalib ? (
        <Deferred ready={stage >= 5} height={200} testID="home-loading-talib">
          <ProgramsSection onPress={onOpenTalib} />
        </Deferred>
      ) : null}

      <Deferred ready={stage >= 6} height={330} testID="home-loading-shield">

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
          indices={boardIndices(settings.order, azkar)}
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
      </Deferred>

      <PrayerSheets ref={sheets} pickers={pickers} onAllSettings={onOpenSettings} />
    </ScrollView>
      {/* «انزل، تحت شيء»: while more lies below and the page has not been scrolled yet. */}
      {!hintOff && viewH > 0 && contentH > viewH + 24 ? <ScrollHint color={c.accent} still={still} rtl={rtl} /> : null}
    </View>
  );
}

/** The next prayer's live words or clock: only this text ticks each second, not the whole page. */
/** The same text with every digit the widest of the font, so what it holds never outgrows it. */
const widest = (s: string) => s.replace(/[٠-٩]/g, '٣').replace(/\d/g, '0');

/** Gives its column the width of what is inside, unseen and with no height. */
const Hold = ({ children }: { children: ReactNode }) => (
  <View style={styles.hold} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">{children}</View>
);

function NextCount({ target, clock, f, show, style, testID }: { target: number; clock: () => Date; f: Fmt; show: 'phrase' | 'clock'; style: object; testID: string }) {
  const c = useCountdown(target, clock, f);
  return (
    <Animated.Text testID={testID} maxFontSizeMultiplier={show === 'clock' ? 1.15 : undefined} style={style}>
      {show === 'clock' ? c.clock : c.phrase}
    </Animated.Text>
  );
}

const styles = StyleSheet.create({
  weatherRow: { flexDirection: 'row', marginTop: 4 },
  nextCols: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
  nextCol: { gap: 4 },
  nextEnd: { alignItems: 'flex-end', justifyContent: 'space-between' },
  root: { flex: 1 },
  wirdCard: { padding: 16, gap: 6 },
  wirdHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  wirdTitle: { fontFamily: FONTS.bold, fontSize: 16 },
  wirdLine: { fontFamily: FONTS.semibold, fontSize: 14.5 },
  wirdTrack: { height: 6, borderRadius: 3, overflow: 'hidden', marginTop: 4 },
  shareRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 4 },
  shareTrack: { flex: 1, marginTop: 0 },
  share: { fontFamily: FONTS.bold, fontSize: 12, flexShrink: 0 },
  wirdFill: { height: 6, borderRadius: 3 },
  content: { padding: 20, paddingTop: 8, paddingBottom: 32, gap: 16 },
  header: { gap: 4 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  muted: { fontFamily: FONTS.regular, fontSize: 13, flexShrink: 1 },
  // Room on both sides for the overhang of «هـ» and other end glyphs; the negative margin keeps
  // the text where it was. Three lines so long month names (German, at 130%) are never cut.
  hijri: { flexShrink: 1, fontFamily: FONTS.bold, fontSize: 24, paddingHorizontal: 4, marginHorizontal: -4 },
  hijriRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  discover: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  discoverLeft: { position: 'absolute', top: -5, end: -5, minWidth: 20, height: 20, paddingHorizontal: 4, borderRadius: 10, borderWidth: 1.5, backgroundColor: '#C8941E', alignItems: 'center', justifyContent: 'center' },
  discoverLeftText: { color: '#1F1503', fontFamily: FONTS.bold, fontSize: 11, lineHeight: 16 },
  hijriTap: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 4 },
  // Keeps its full width, as before the arrow: the place name beside it is the one that gives way.
  dateTap: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  nextCard: { borderRadius: RADIUS.card, paddingHorizontal: 20, paddingVertical: 16 },
  sunriseRow: { minHeight: 44 },
  sunriseName: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  sunriseText: { fontSize: 15 },
  nextLabel: { fontFamily: FONTS.regular, fontSize: 14, opacity: 0.9 },
  liveClock: { fontFamily: FONTS.bold, fontSize: 24, lineHeight: 32, fontVariant: ['tabular-nums'] },
  nextName: { fontFamily: FONTS.bold, fontSize: 34, lineHeight: 46 },
  nextTime: { fontFamily: FONTS.semibold, fontSize: 26, lineHeight: 36 },
  // The words give way (wrap) so the live clock beside them always stays inside the card.
  shrink: { flexShrink: 1, minWidth: 0, marginEnd: 8 },
  list: { paddingHorizontal: 8, paddingVertical: 6 },
  // Every row keeps the next prayer's start border (clear), so the columns line up with its row too.
  prayerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 48, paddingHorizontal: 12, borderRadius: 12, borderStartWidth: 4, borderStartColor: 'transparent' },
  nextRow: { borderStartWidth: 4, marginVertical: 2 },
  prayerName: { fontFamily: FONTS.medium, fontSize: 16 },
  // As wide as the widest name in the list (the same in every row); it gives way first on a narrow phone.
  nameCell: { flexGrow: 0, flexShrink: 1, minWidth: 0, paddingVertical: 4, gap: 1 },
  hold: { height: 0, overflow: 'hidden', opacity: 0 },
  leftLine: { fontFamily: FONTS.regular, fontSize: 12.5 },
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
  tileRow: { flexDirection: 'row', gap: 10 },
  wrap: { flexWrap: 'wrap' },
  wide: { flex: 2 },
  cont: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14 },
  contBadge: { width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  contInfo: { flex: 1, gap: 3 },
  pressed: { transform: [{ scale: 0.98 }] },
  pressedSoft: { opacity: 0.7 },
  wraps: { flexWrap: 'wrap', rowGap: 2 },
  placeTap: { flexShrink: 1 },
  timeCell: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  bellRoom: { width: 32 },
  // Its own width always (never under the time on narrow phones with large text): the name wraps first.
  // Every row gives the weather the same middle band, and inside it one box as wide as the
  // widest reading, so the icons and the degrees stand under each other.
  hourCell: { flexGrow: 1, flexShrink: 0, alignItems: 'center', paddingHorizontal: 6 },
  hourBox: { alignItems: 'flex-start' },
  // The bells stay at the row's end and the times sit beside them.
  timeCol: { flexShrink: 0, alignItems: 'flex-end' },
  badge: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  azkarTitle: { fontFamily: FONTS.bold, fontSize: 17 },
  azkarSub: { fontFamily: FONTS.regular, fontSize: 13 },
  bar: { height: 6, borderRadius: 3, overflow: 'hidden', marginTop: 'auto' },
  barFill: { height: 6, borderRadius: 3 },
});
