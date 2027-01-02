/**
 * Screens gallery: renders one app screen, chosen by the URL hash, with
 * sample data, for screenshots at many phone sizes (see shoot.sh).
 * #<page>[-light|-en|-fr|-de|-pt|-gps|-long] — pages: home, azkar, azkar-opening, azkar-notice, azkar-evening, azkar-proof, azkar-baqara, azkar-baqara-end, azkar-short, azkar-urgent, azkar-done, azkar-done-all, azkar-browse, azkar-seen, azkar-reset, azkar-reset-e, azkar-order, azkar-order-new, azkar-order-ask, azkar-own-new, azkar-own-found, azkar-own-ready, azkar-own-offline, azkar-own-machine, azkar-own-card, azkar-own-row, azkar-own-row-open, azkar-options, azkar-options-end, letters, letters-second, letters-empty, letters-offline, letters-all, letters-ten, letters-end, letters-saved, letters-broken, tour, tour-cards, tour-azkar, tour-quran, tour-more, azkar-tour-lamp, letter, letter-end, letter-words, letter-large, letter-video, letter-share, letter-share-1 … -5,
 * misbaha, misbaha-list, stats, stats-missed, stats-qada, stats-since, stats-debt, hisn, hisn-chapter, hadith, hadith-cat, hadith-read, hadith-read-tr, home-wird, home-talib-bell, wird, wird-missed, wird-done, wird-setup, wird-setup-amount, quran, quran-sheet, quran-notes, sources, more, qibla, places, misbaha-edit, methods, calendar, settings, settings-end, settings-azkar, settings-widget, settings-adhan, settings-prayers, settings-silence, settings-next, settings-sound, settings-prealarm, settings-prealarm-clips, clips, clips-sheet, clips-time, clips-custom, clips-ask, clips-azkar, clips-offline, counts.
 */
import { HomeBell } from '../../src/ui/components/HomeBell';
import { HomeMail, MailPointer } from '../../src/ui/letters/HomeMail';
import { LetterScreen, ShareLetter } from '../../src/ui/letters/LetterScreen';
import { AllLettersScreen, LettersScreen } from '../../src/ui/letters/LettersScreens';
import { LettersGuard } from '../../src/ui/letters/LettersGuard';
import { TOUR_TEXT } from '../../src/i18n/tour';
import { cleanPage } from '../../src/domain/letters';
import { LETTERS_TEXT } from '../../src/i18n/letters';
import { lettersStore } from '../../src/services/letters';
import { Loading } from '../../src/ui/components/Loading';
import { Amiri_400Regular, Amiri_700Bold, useFonts as useAmiri } from '@expo-google-fonts/amiri';
import { NotoNastaliqUrdu_400Regular } from '@expo-google-fonts/noto-nastaliq-urdu/400Regular';
import { IBMPlexSansArabic_400Regular, IBMPlexSansArabic_500Medium, IBMPlexSansArabic_600SemiBold, IBMPlexSansArabic_700Bold, useFonts as usePlex } from '@expo-google-fonts/ibm-plex-sans-arabic';
import { registerRootComponent } from 'expo';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Animated, Platform, ScrollView, View } from 'react-native';
import { initialWindowMetrics, SafeAreaFrameContext, SafeAreaInsetsContext, SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { AZKAR } from '../../src/data/azkar';
import { DEFAULT_MISBAHA, type MisbahaState } from '../../src/domain/misbaha';
import { computeDayTimes } from '../../src/domain/prayerTimes';
import { DEFAULT_SETTINGS } from '../../src/domain/settings';
import type { PrayerAdhan, PrayerId } from '../../src/domain/types';
import { RiyadhBookScreen, RiyadhScreen } from '../../src/ui/screens/RiyadhScreen';
import { RiyadhChapterScreen } from '../../src/ui/screens/RiyadhChapterScreen';
import { RiyadhDrawer } from '../../src/ui/components/RiyadhDrawer';
import { ForceUpdate } from '../../src/ui/components/ForceUpdate';
import { ReviewPrompt } from '../../src/ui/components/ReviewPrompt';
import { IntroSplash } from '../../src/ui/components/IntroSplash';
import type { Lang } from '../../src/domain/types';
import type { SessionRecord } from '../../src/domain/stats';
import { memoryStatsStore } from '../../src/services/statsDb';
import { addListen as addQuranListen, addSeconds as addQuranSeconds, EMPTY_LOG as EMPTY_QURAN_LOG, type QuranLog } from '../../src/domain/quranStats';
import { TAFSIR_GROUP_STARTS } from '../../src/data/tafsirGroups';
import { quranId } from '../../src/domain/talibSources';
import { LoadingMark } from '../../src/ui/heavy';
import { memoryQuran } from '../../src/services/quranText';
import { newPlan, schedule, todayOf, type WirdPlan } from '../../src/domain/wird';
import { QuranNotesScreen } from '../../src/ui/screens/QuranNotesScreen';
import { MarqoomIcon, WirdColorIcon } from '../../src/ui/components/ColorIcons';
import { MushafScreen, PlayerBar } from '../../src/ui/screens/MushafScreen';
import { AppShell } from '../../src/ui/AppShell';
import { DEFAULT_AYAH_NUMBER, SHAPE_LOOK } from '../../src/domain/ayahNumber';
import { MUSHAF_DAY, mushafColors } from '../../src/ui/mushaf/mushafArt';
import { tokensOf } from '../../src/ui/mushaf/MushafPage';
import { WordTajweedSheet } from '../../src/ui/components/WordTajweedSheet';
import { afterLazim, pairAt, type SheetWord } from '../../src/domain/wordTajweed';
import { SECTION_COLORS } from '../../src/ui/components/ColorTile';
import { suraName } from '../../src/ui/quranUi';
import { QuranScreen } from '../../src/ui/screens/QuranScreen';
import { AboutScreen } from '../../src/ui/screens/AboutScreen';
import { SourcesScreen } from '../../src/ui/screens/SourcesScreen';
import { WirdScreen } from '../../src/ui/screens/WirdScreen';
import { WirdSetupScreen } from '../../src/ui/screens/WirdSetupScreen';
import { AppProvider, useApp } from '../../src/state/AppState';
import { CountsEditor } from '../../src/ui/components/CountsEditor';
import { MoreSheet } from '../../src/ui/components/MoreSheet';
import { TabBar } from '../../src/ui/components/TabBar';
import { HisnChapterScreen } from '../../src/ui/screens/HisnChapterScreen';
import { HadithCategoryScreen } from '../../src/ui/screens/HadithCategoryScreen';
import { HadithReaderScreen } from '../../src/ui/screens/HadithReaderScreen';
import type { Settings } from '../../src/domain/types';
import { NawawiScreen } from '../../src/ui/screens/NawawiScreen';
import { HadithScreen } from '../../src/ui/screens/HadithScreen';
import { BookScreen } from '../../src/ui/library/BookScreen';
import { LibraryDrawer } from '../../src/ui/library/LibraryDrawer';
import { AllBooksScreen, LibraryScreen } from '../../src/ui/library/LibraryScreens';
import { ReaderScreen } from '../../src/ui/library/ReaderScreen';
import { LIBRARY_TEXT } from '../../src/i18n/library';
import { ALERT_SOUNDS } from '../../src/data/alertSounds';
import AUDIO_DEMO from './audioDemo.json';
import { CLIPS_HOME, type ClipsAt } from '../../src/domain/audioLib';
import { AUDIO_LIB_TEXT } from '../../src/i18n/audioLib';
import { clipMarks } from '../../src/services/clipMarks';
import { showClip } from '../../src/services/clipPlayer';
import { ClipsScreen } from '../../src/ui/screens/ClipsScreen';
import { KunuzScreen, KunuzSectionScreen } from '../../src/ui/screens/KunuzScreen';
import { WinnerCup } from '../../src/ui/components/WinnerCup';
import { AcademyScreen } from '../../src/ui/academy/AcademyScreen';
import { academy } from '../../src/ui/academy/store';
import { academyTitle, type AcademyView } from '../../src/ui/academy/views';
import { AcademyBell } from '../../src/ui/academy/alerts';
import { WhoBadge, whoIsIn } from '../../src/ui/academy/who';
import { httpAcademyApi } from '../../src/services/academyApi';
import { demoAcademyApi } from '../../src/services/academyDemo';
import type { Academy, Me, StaffContest, StudentHome } from '../../src/domain/academy';
import { planItems } from '../../src/domain/academyFollow';
import { CARD_COLORS, type Application, type Applications, type ApplyForm, type Invite, type Panel } from '../../src/domain/academyManage';
import { dateKey } from '../../src/domain/sessions';
import { addDaysToKey } from '../../src/domain/wird';
import { HisnScreen } from '../../src/ui/screens/HisnScreen';
import { TopBar } from '../../src/ui/components/TopBar';
import { IconButton } from '../../src/ui/components/IconButton';
import { AppBackground, HeaderFade } from '../../src/ui/components/AppBackground';
import { showZikrVoice } from '../../src/services/zikrVoice';
import { AzkarScreen } from '../../src/ui/screens/AzkarScreen';
import { CalendarScreen } from '../../src/ui/screens/CalendarScreen';
import { BeadsFan, type FanPlace } from '../../src/ui/quick/BeadsFan';
import { BeadsSheet } from '../../src/ui/quick/BeadsSheet';
import { QuickAccess } from '../../src/ui/quick/QuickAccess';
import { QuickSheet } from '../../src/ui/quick/QuickSheet';
import { SleepScreen } from '../../src/ui/screens/SleepScreen';
import { HISN } from '../../src/data/hisn';
import { BEADS_AZKAR } from '../../src/domain/beads';
import { freshSleep, SLEEP_AZKAR } from '../../src/domain/sleepAzkar';
import { HomeScreen } from '../../src/ui/screens/HomeScreen';
import { MisbahaScreen } from '../../src/ui/screens/MisbahaScreen';
import { SettingsScreen } from '../../src/ui/screens/SettingsScreen';
import { QiblaScreen } from '../../src/ui/screens/QiblaScreen';
import { StatsScreen } from '../../src/ui/screens/StatsScreen';
import { useUi } from '../../src/ui/useUi';
import { TalibPrograms } from '../../src/ui/screens/TalibPrograms';
import { TalibCert, TalibPopup, TalibQuiz, TalibScreen, TalibSetup, TalibReview, TalibStudy, TalibTest } from '../../src/ui/screens/TalibScreen';
import { HADITHS, HADITH_CATEGORIES } from '../../src/data/hadeethenc';
import { buildIndex } from '../../src/domain/hadith';
import { DEFAULT_TALIB, matnOf, plusDays, poolOf, quizOf, type TalibState } from '../../src/domain/talib';
import { AdhanScreen } from '../../src/ui/components/AdhanScreen';
import { DEFAULT_NOTICES } from '../../src/domain/decor';
import { decor as decorStore } from '../../src/services/decor';
import { Celebration } from '../../src/ui/decor/Celebration';
import { DecorStrip } from '../../src/ui/decor/DecorStrip';
import { useDecorNow } from '../../src/ui/decor/useDecor';
import { WordsLine } from '../../src/ui/decor/WordsLine';
import { useStage } from '../../src/ui/stage/useStage';

const hash = (typeof window !== 'undefined' && window.location.hash.slice(1)) || 'home';
/** «decor»: the page as it is in the days of the decoration (AppShell draws it there). */
const FLAGS = ['light', 'en', 'fr', 'de', 'pt', 'ur', 'gps', 'long', 'decor'];
const parts = hash.split('-');
const flags = parts.filter((x) => FLAGS.includes(x));
// «fsNNN» is the phone's font-size setting, read by the react-native shim.
const page = parts.filter((x) => !FLAGS.includes(x) && !/^fs\d+$/.test(x) && !/^tone[a-z]+$/.test(x)).join('-');
/** «toneblue» etc.: the background pattern's colour (Settings «لون الزخرفة»). */
const toneFlag = parts.find((x) => /^tone[a-z]+$/.test(x))?.slice(4);
const light = flags.includes('light');
if (flags.includes('decor')) decorStore.trial(true);
const uiLang: Lang = (['en', 'fr', 'de', 'pt', 'ur'] as const).find((l) => flags.includes(l)) ?? 'ar';
/**
 * Location variants: «gps» is a fix named by an Arabic-language geocoder with no
 * listed place near it; «long» is the longest listed city name.
 */
const location = flags.includes('gps')
  ? { latitude: 21.49, longitude: 39.25, label: 'حي الأمير عبدالمجيد بن عبدالعزيز' }
  : flags.includes('long')
    ? { latitude: 50.1109, longitude: 8.6821, label: 'فرانكفورت', placeId: 'frankfurt' }
    : DEFAULT_SETTINGS.location;

const DAY = new Date(2026, 10, 28);
const times = computeDayTimes(DAY, DEFAULT_SETTINGS.location);
const NOW = page === 'home-iqama' ? new Date(times.dhuhr.getTime() + 6 * 60000) : page === 'azkar-urgent' ? new Date(times.sunrise.getTime() - 12 * 60000)
  // After Isha the list is tomorrow's, with the day's longest countdowns (Mohamed's phone, 25 Dec, 9:09 p.m.).
  : page === 'home-times' ? new Date(2026, 10, 28, 21, 9) : new Date(2026, 10, 28, 7, 10);
/** A 30-day khatma started on the 21st: on track (day 8), or three days behind, or finished. */
const basePlan = newPlan({ startDate: '2026-11-21', startAyah: 0, mode: { kind: 'days', days: 30 }, now: 1 });
const portions = schedule(basePlan);
/** «إحصاءات القرآن» (design أ): two weeks of reading, a few pages a day, ending today. */
const galleryQuranLog: QuranLog = (() => {
  let log = EMPTY_QURAN_LOG;
  const perDay = [4, 6, 2, 0, 5, 8, 3, 4, 0, 7, 3, 5, 6, 4];
  perDay.forEach((n, i) => {
    const d = new Date(NOW.getFullYear(), NOW.getMonth(), NOW.getDate() - (perDay.length - 1 - i), 12);
    const day = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    for (let p = 0; p < n; p++) log = addQuranSeconds(log, day, String(1 + ((i * 7 + p) % 80)), 150);
    // Today, two of the pages with a recitation playing (listening).
    if (i === perDay.length - 1) for (let p = 0; p < 2; p++) log = addQuranListen(log, day, String(1 + ((i * 7 + p) % 80)), 150);
  });
  return log;
})();
const wirdPlan: WirdPlan | null = page.startsWith('wird') || page.startsWith('quran') || page === 'home-wird' || page.startsWith('stats-quran')
  ? page === 'wird-done'
    ? { ...basePlan, read: 6236, lastDoneDay: '2026-11-28', lastDone: { from: 6100, to: 6236 } }
    : { ...basePlan, read: portions[page === 'wird-missed' ? 3 : 6].to, bookmark: page === 'wird' ? portions[6].to + 12 : null }
  : null;
const ADHAN_PAGE: { prayer: PrayerId; own: PrayerAdhan; playing: boolean } =
  page === 'adhan-screen-maghrib' ? { prayer: 'maghrib', own: { source: 'muezzin', muezzin: 'surayhi' }, playing: true }
  : page === 'adhan-screen-dhuhr' ? { prayer: 'dhuhr', own: { source: 'muezzin', muezzin: 'abdulbasit' }, playing: true }
  : page === 'adhan-screen-isha' ? { prayer: 'isha', own: { source: 'file', file: { uri: 'content://adhan', name: 'adhan.mp3' } }, playing: false }
  : { prayer: 'fajr', own: { source: 'muezzin', muezzin: 'october' }, playing: true };
/** «طالب العلم» pages: three learned (today's fourth waiting), or the stage's ten in review, or at the test. */
const talibPool = page.startsWith('talib') || page === 'hadith-talib' || page.startsWith('home-talib') ? poolOf(buildIndex(HADITHS, HADITH_CATEGORIES), [5], new Set()) : [];
const talibCount = page === 'talib' || page.startsWith('talib-study') || page === 'talib-popup' || page === 'hadith-talib' || page.startsWith('home-talib') || page === 'talib-quiz' ? 3 : 10;
const talibIdx = page.startsWith('talib-setup') ? buildIndex(HADITHS, HADITH_CATEGORIES) : null;
/** A topic with sub-topics, for the sheet's page (the first such root). */
const talibKidsRoot = talibIdx ? ((talibIdx.children.get(0) ?? []).find((r) => (talibIdx.children.get(r.id) ?? []).length >= 2)?.id ?? 0) : 0;
const talibVerses = page.startsWith('talib-verse');
/** The test and its review, on a programme of verses and hadiths: a stage, or (-two) the second one. */
const talibMixed = page.startsWith('talib-test') || page.startsWith('talib-stage-review');
const talibMix = talibMixed
  ? (() => {
      const has = new Set((require('../quran/sample.json') as { ayahs: { g: number }[] }).ayahs.map((a) => a.g));
      const verses = TAFSIR_GROUP_STARTS.filter((g) => g >= 5672 && has.has(g)).map(quranId);
      const n = page.includes('-two') ? 10 : 5;
      return Array.from({ length: n }, (_, i) => [verses[i], talibPool[i].id]).flat();
    })()
  : [];
const talibQuizCue = page === 'talib-quiz' ? quizOf(talibPool.slice(0, talibCount).map((h) => ({ id: h.id, matn: matnOf(h)! })), '2026-11-28', 7) : null;
const talib: TalibState = page.startsWith('talib-setup') || page.startsWith('talib-guide')
  ? { ...DEFAULT_TALIB, guided: !page.startsWith('talib-guide'), chapters: page === 'talib-setup-settings' ? [5] : [] }
  : page.startsWith('talib') || page === 'hadith-talib' || page.startsWith('home-talib')
  ? {
      ...DEFAULT_TALIB,
      on: true,
      guided: true,
      quiz: page === 'talib-quiz',
      quizCue: talibQuizCue,
      chapters: talibVerses ? [] : [5],
      sources: talibVerses ? { quran: [30], nawawi: [], riyadh: [] } : DEFAULT_TALIB.sources,
      name: uiLang === 'ar' ? 'عبد الله بن محمد' : 'Abdullah ibn Muhammad',
      items: talibVerses ? [] : talibMixed ? talibMix.map((id, i) => ({ id, learned: plusDays('2026-11-28', i - talibMix.length), reviews: [] })) : talibPool.slice(0, talibCount).map((h, i) => ({ id: h.id, learned: plusDays('2026-11-28', i - talibCount), reviews: [] })),
      certs: page === 'talib-cert' || (talibMixed && page.includes('-two')) ? [{ stage: 1, day: '2026-11-28', score: 9, total: 10, no: 27 }] : [],
      popupDay: page === 'talib-popup' ? null : '2026-11-28',
    }
  : DEFAULT_TALIB;
/** Several programmes (Mohamed, 16 Dec): «برامجي» and the home tile with a second one. */
const severalPrograms = page.startsWith('home-talib') || page.startsWith('talib-programs');
const talibPrograms: TalibState[] = severalPrograms
  ? [
      { ...DEFAULT_TALIB, id: 'k1', title: uiLang === 'ar' ? 'فهم جزء عمّ مع ابني' : 'Juz ʿAmma with my son', on: true, guided: true, chapters: [], sources: { quran: [30], nawawi: [], riyadh: [] }, items: [] },
      { ...DEFAULT_TALIB, id: 'k2', title: uiLang === 'ar' ? 'رياض الصالحين' : 'Riyad as-Salihin', guided: true },
      // «برامجي» full (ten): «استعادة» waits, with its line.
      ...(page === 'talib-programs-trash-full' ? Array.from({ length: 7 }, (_, i) => ({ ...DEFAULT_TALIB, id: `f${i}`, title: `${uiLang === 'ar' ? 'برنامج' : 'Programme'} ${i + 3}`, guided: true })) : []),
    ]
  : [];
/** «المهملات» of «برامجي» (21 Dec): two programmes ended, one well on, one never started. */
const talibTrash = page === 'talib-programs-trash' || page === 'talib-programs-trash-full'
  ? [
      { program: { ...DEFAULT_TALIB, id: 't1', on: true, guided: true, title: uiLang === 'ar' ? 'حفظ الأربعين النووية مع الأسرة' : 'The Forty Hadith with the whole family', chapters: [5], items: talibPool.slice(0, 7).map((h) => ({ id: h.id, learned: '2026-11-20', reviews: [] })) }, endedAt: new Date(2026, 10, 27, 9).getTime() },
      { program: { ...DEFAULT_TALIB, id: 't2', guided: true, title: uiLang === 'ar' ? 'برنامج الأسرة' : 'Family programme' }, endedAt: new Date(2026, 8, 30, 9).getTime() },
    ]
  : [];
const settings = {
  ...DEFAULT_SETTINGS,
  talib,
  talibPrograms,
  talibTrash,
  ...(page === 'clips-remove' || page === 'clips' ? { clips: [{ id: 'eid1', name: 'تكبيرات العيد', about: '', secs: 42, type: 'audio/mpeg', uri: 'file:///eid1.mp3' }] } : {}),
  ...(page.startsWith('adhan-screen') ? { prayerAdhan: { ...DEFAULT_SETTINGS.prayerAdhan, [ADHAN_PAGE.prayer]: ADHAN_PAGE.own } } : {}),
  // The first-launch tour covers the app shell; only the onboarding pages show it.
  onboarded: !page.startsWith('onboarding'),
  wird: { ...DEFAULT_SETTINGS.wird, plan: page === 'wird-setup' || page === 'wird-setup-amount' ? null : wirdPlan, history: page === 'wird-done' ? [{ started: '2026-10-20', finished: '2026-11-18', days: 30 }, { started: '2026-11-21', finished: '2026-11-28', days: 8 }] : [] },
  quranNotes: [
    { g: 149, text: uiLang !== 'ar' ? 'A middle nation: balance in everything.' : 'أمة وسطًا: العدل والخيار، وشهادة على الناس.', at: '2026-11-27' },
    { g: 2, text: 'الرحمن الرحيم', at: '2026-11-20' },
  ],
  quranMarks: [150, 6230],
  // Nawawi pages: a few hadiths memorised and some under review.
  nawawiMemo: (page.startsWith('nawawi') && page !== 'nawawi-start' ? { '66511': 'done', '4563': 'done', '66512': 'done', '66513': 'review', '66514': 'review' } : {}) as Settings['nawawiMemo'],
  quran: {
    ...DEFAULT_SETTINGS.quran,
    ...(uiLang === 'ur' ? { tafsir: 'junagarhi' as const } : {}),
    recitations: [
      { id: 'g1', name: 'حفظ جزء عمّ', reciter: 'minshawi' as const, repeatAyah: 3, repeatRange: 1, pause: 5, from: 5672, to: 5681, continues: true, count: 10, stopAt: 'sura' as const, next: 5692, last: { from: 5682, to: 5691, day: '2026-11-27' } },
      { id: 'g2', name: 'الملك قبل النوم', reciter: 'husary' as const, repeatAyah: 1, repeatRange: 1, pause: 0, from: 5241, to: 5270, continues: false, count: 30, stopAt: 'none' as const, next: 5241 },
    ],
    history: [
      { g: 150, at: Date.now() - 2 * 3600e3 },
      { g: 1 , at: Date.now() - 26 * 3600e3 },
      { g: 5672, at: Date.now() - 3 * 86400e3 },
    ],
    // The riwayat pages read Warsh (the gallery's stand-in has it downloaded).
    riwayat: page.startsWith('mushaf-warsh') ? { current: 'warsh' as const, pages: { warsh: page === 'mushaf-warsh-1' ? 1 : 22 } } : DEFAULT_SETTINGS.quran.riwayat,
    tasmee: {
      ...DEFAULT_SETTINGS.quran.tasmee,
      ready: !/tasmee-(intro|download)/.test(page),
      pron: page.startsWith('tasmee'),
      // From memory, from memory, read with the text shown (apart: Islamic review, 18 Dec), and one from
      // before the modes. The home card's sura was recited from memory yesterday.
      history: /^tasmee-(history|player|suras|detail)/.test(page) || page.startsWith('stats-quran')
        ? [
            {
              at: NOW.getTime() - 3 * 3600e3, from: 148, to: 152, memo: 3, pron: 1, id: 'g1', ms: 95000, rec: true, counts: { different: 1, notHeard: 1, added: 1, pron: 1 }, hide: true,
              // «تفاصيل التسميع» (design ب, 20 Dec): a word said differently, one not heard, a pronunciation note, an addition.
              notes: [
                { k: 'different' as const, g: 148, w: 3, t: 30000 },
                { k: 'notHeard' as const, g: 149, w: 7, t: 42000 },
                { k: 'pron' as const, g: 150, w: 2, p: 'madd' as const, t: 52000 },
                { k: 'added' as const, g: 151, w: 0 },
              ],
            },
            { at: NOW.getTime() - 27 * 3600e3, from: 148, to: 152, memo: 4, pron: 0, hide: true },
            { at: NOW.getTime() - 2 * 86400e3, from: 5241, to: 5252, memo: 0, pron: 0, hide: false },
            { at: NOW.getTime() - 3 * 86400e3, from: 5241, to: 5252, memo: 0, pron: 0 },
          ]
        : page === 'home-tasmee'
          ? [{ at: NOW.getTime() - 26 * 3600e3, from: 7, to: 60, memo: 0, pron: 0, hide: true }]
          : [],
      weak: (/^tasmee-(history|player|suras|detail)/.test(page) || page.startsWith('stats-quran') ? { '148:3': 3, '149:7': 2, '9:4': 2 } : {}) as Record<string, number>,
      // «التسجيل» (design أ, 18 Dec): asked on its own page, kept elsewhere so the pages go on to the tasmee.
      record: page === 'tasmee-rec-ask' ? ('ask' as const) : ('yes' as const),
      // The progress: al-Fatiha whole and some of al-Baqara; the home card continues al-Baqara.
      // «السور المسمَّعة» adds al-Mulk whole and a little of Ya-Sin, for the ring complete and nearly empty.
      done: /^tasmee-(history|player|suras|detail)/.test(page) || page === 'home-tasmee' || page.startsWith('stats-quran') ? ([[0, 6], [7, 60], [148, 152], ...(page === 'tasmee-suras' ? ([[3705, 3709], [5241, 5270]] as [number, number][]) : [])] as [number, number][]) : [],
      lastSura: page === 'home-tasmee' ? 2 : 0,
    },
    // «التجويد الملوّن» (18 Dec): the layer on, its key open unless folded.
    tajweed: page.includes('tajweed'), tajweedKey: !page.endsWith('-folded'),
    ayahNumber: page === 'quran-options-number' || page === 'quran-plain-number' ? SHAPE_LOOK.one : page.startsWith('quran-options-number') ? { ring: 'green' as const, fill: 'red' as const, num: 'ink' as const } : DEFAULT_AYAH_NUMBER,
    page: 22, night: page === 'mushaf-night' || page === 'quran-options-number-night' || page === 'mushaf-plain-night' || page === 'mushaf-plain-tajweed-night' || page === 'mushaf-plain-tajweed-word-night' || page === 'mushaf-plain-tajweed-pair-night', paper: page.endsWith('-white') ? ('white' as const) : page.endsWith('-green') ? ('green' as const) : page.endsWith('-blue') ? ('blue' as const) : ('yellow' as const), view: page === 'mushaf-scroll' || page === 'mushaf-plain-scroll' ? ('scroll' as const) : ('pages' as const), look: page.includes('plain') ? ('plain' as const) : ('green' as const) },
  appearance: light ? ('light' as const) : ('dark' as const),
  ...(toneFlag ? { backgroundTone: toneFlag as never } : {}),
  language: uiLang,
  location,
  method: flags.includes('long') ? ('germany' as const) : DEFAULT_SETTINGS.method,
  ...(page.includes('iqama') ? { iqama: { fajr: 25, dhuhr: 20, asr: 15, maghrib: 10, isha: 90 } } : {}),
  reminders: { ...DEFAULT_SETTINGS.reminders, m: { on: true, anchor: 'before' as const, minutes: 30 } },
  tapAnywhere: true,
  // The «إعدادات الأذكار» callout shows on the plain azkar page; the other azkar pages hide it.
  azkarSettingsSeen: page !== 'azkar',
  hisnFavorites: [29, 36, 98],
  library: {
    ...DEFAULT_SETTINGS.library,
    seen: page !== 'more',
    kept: Object.fromEntries([2836957, 2836958, 2832683, 2821335, 286768, 2388, 497019, 1880].map((id) => [id, 1])),
    last: { id: 2832683, at: 9 },
    at: { 2832683: 9, 2836958: 12 },
    tapped: page !== 'library-read-new',
    marks: {
      2832683: [{ id: 3, at: 9, b: 1, note: 'أراجع هذا الباب مع ابني يوم الجمعة.', w: '' }, { id: 1, at: 1, b: 2, note: '', w: 'لولا أن أشق على أمتي لأمرتهم بالسواك مع كل وضوء' }],
      2836958: [{ id: 2, at: 12, x: 0.75, y: 0.24, note: 'نكمل من هنا.' }, { id: 4, at: 12, x: 0.3, y: 0.5, note: '' }],
    } as Record<number, { id: number; at: number; b?: number; x?: number; y?: number; note: string; w?: string }[]>,
  },
  riyadh: { ...DEFAULT_SETTINGS.riyadh, favPages: [5, 6], favHadiths: [1, 15], notes: { '5': 'النية محلها القلب، وأراجع نيتي قبل كل عمل.', '7': 'الصبر ثلاثة أنواع.' }, last: 6, at: { h: 15, y: 40 }, mark: { p: 5, h: 2 } },
  hisnLast: 36,
  // «وصول سريع» (30 Dec): empty at first, then his own.
  focusMode: (page.endsWith('lantern') ? 'lantern' : page.endsWith('curtain') ? 'curtain' : 'light') as 'light' | 'curtain' | 'lantern',
  beadsPins: page === 'beads-fan-four' ? ['27-20', '27-14', '27-2', '1-0'] : /pin/.test(page) ? BEADS_AZKAR.slice(0, 6).map((d) => d.key).concat('27-2') : [],
  quick: /^(quick-(row|edit)|home-quick)/.test(page) ? [{ k: 'sleep' }, { k: 'sura:18' }, { k: 'hisn:26' }, { k: 'section:qibla' }, { k: 'book:2832683', t: 'مختصر فقه السنة' }, { k: 'hisn:25' }] : [],
  hadithFavorites: [6274],
  hadithLast: 5907,
  ...(page === 'settings-silence' ? { silence: { on: true, after: 5, lasts: 30 } } : null),
};
const key = 'm:2026-11-28';
const progress = {
  buckets: {
    // azkar-opening: a session not begun, so it opens on the opening line (z00).
    [key]: AZKAR.map((z, i) => (page === 'azkar-opening' ? 0 : page === 'stats-store' ? z.repeat : page === 'azkar-done' ? (z.essential ? z.repeat : 0) : page === 'azkar-done-all' || page === 'azkar-browse' ? z.repeat : i < 6 ? z.repeat : i === 6 ? 1 : 0)),
  },
};
const misbaha: MisbahaState = {
  ...DEFAULT_MISBAHA,
  active: 1,
  items: DEFAULT_MISBAHA.items.map((t, i) => (i === 1 ? { ...t, count: 12, total: 112, cycles: 1, lastAt: NOW.getTime() - 60000 } : i === 0 ? { ...t, count: 6, total: 106, cycles: 1, lastAt: NOW.getTime() - 86400000 } : t)),
};
const rec = (d: number, kind: 'm' | 'e', mins: number): SessionRecord => {
  const end = new Date(2026, 10, d, kind === 'm' ? 6 : 16, 40).getTime();
  return { day: `2026-11-${String(d).padStart(2, '0')}`, kind, done: 32, total: 32, essentialDone: 15, taps: 320, completedAt: end, startedAt: end - mins * 60000 };
};
/** Past sessions left unfinished: they feed «most missed» (the gallery's today is the 28th). */
const mask = (undone: number[]) => AZKAR.map((_, i) => (undone.includes(i) ? '0' : '1')).join('');
const partial = (d: number, kind: 'm' | 'e', undone: number[]): SessionRecord => ({
  day: `2026-11-${String(d).padStart(2, '0')}`, kind, done: AZKAR.length - undone.length, total: AZKAR.length, essentialDone: 14, taps: 200, completedAt: null, doneMask: mask(undone),
});
/** The store image's month (stats-store): morning and evening nearly every day, a few evenings missed. */
const STORE_MONTH = {
  sessions: Array.from({ length: 27 }, (_, i) => i + 1).flatMap((d) => [rec(d, 'm', 12 + (d % 5)), ...([6, 13, 19].includes(d) ? [] : [rec(d, 'e', 14 + (d % 4))])]),
  extras: { '2026-11-24': 33 },
};
const beads = { daily: { '2026-11-25': 330, '2026-11-27': 99, '2026-11-28': 33 } };
/** A phone facing west-north-west, so the dial is visibly turned. */
const heading = { watch: async (cb: (r: { trueHeading: number | null; magHeading: number; accuracy: number }) => void) => { cb({ trueHeading: 290, magHeading: 290, accuracy: 3 }); return () => undefined; } };
const tilt = { watch: () => () => undefined };

/** Opens a view by pressing its control once the page has drawn (RN web keeps testID as data-testid). */
function ScrollTo({ id }: { id: string }) {
  useEffect(() => {
    // Waits for the block to exist, then scrolls it to the top of the screen.
    let tries = 0;
    const t = setInterval(() => {
      const el = document.querySelector(`[data-testid="${id}"]`) as HTMLElement | null;
      if (el || ++tries > 25) {
        clearInterval(t);
        el?.scrollIntoView({ block: 'start' });
      }
    }, 200);
    return () => clearInterval(t);
  }, [id]);
  return null;
}

/** Answers `n` questions of the test, whatever they are, and stops at the next. */
function Answer({ n }: { n: number }) {
  useEffect(() => {
    let left = n;
    const el = (id: string) => document.querySelector(`[data-testid="${id}"]`) as HTMLElement | null;
    const t = setInterval(() => {
      if (left <= 0) return clearInterval(t);
      const part = [0, 1, 2, 3, 4].map((k) => el(`talib-part-${k}`)).find(Boolean);
      const next = el('talib-next');
      if (part) return part.click();
      if (next && next.getAttribute('aria-disabled') !== 'true') {
        left--;
        return next.click();
      }
      el('talib-opt-0')?.click();
    }, 60);
    return () => clearInterval(t);
  }, [n]);
  return null;
}

function PressN({ id, n }: { id: string; n: number }) {
  // Presses a control n times, a little apart, so a step-by-step flow can be walked to a given step.
  useEffect(() => {
    let done = 0;
    if (!n) return;
    const t = setInterval(() => {
      const el = document.querySelector(`[data-testid="${id}"]`) as HTMLElement | null;
      if (el) { el.click(); done += 1; }
      if (done >= n) clearInterval(t);
    }, 250);
    return () => clearInterval(t);
  }, [id, n]);
  return null;
}

/** «تجويد الكلمة»: the sheet a held word opens (a long press is not simulated on the web), on ayah g's word at. */
function GalleryWordSheet({ g, at, count, page, dark, pair, word }: { g: number; at: number; count: 1 | 2; page: number; dark: boolean; pair?: string; word?: string }) {
  const { quran } = useApp();
  const [list, setList] = useState<SheetWord[] | null>(null);
  const [counts, setCounts] = useState<(readonly [number, number])[] | null>(null);
  useEffect(() => {
    quran.page(page).then((lines) => {
      const words: SheetWord[] = [];
      for (const l of lines) if (l.k === 'txt') for (const t of tokensOf(l.d ?? l.p, l.j)) if (t.g === g && /[\u0621-\u064A\u0671]/.test(t.text)) words.push(t);
      setList(words);
    });
    quran.tajweedCounts(g).then(setCounts);
  }, [quran, g, page]);
  if (!list) return null;
  // «الحكم بين كلمتين» (20 Dec): the first pair of that rule in the ayah, opened as a long press opens it.
  const i = pair ? list.findIndex((_, k) => pairAt(list, k)?.rule === pair) : -1;
  const p = i >= 0 ? pairAt(list, i) : null;
  // A word alone after ۘ (Hafs review, 20 Dec): «مِّنۡهُم» in «بَعۡضࣲۘ مِّنۡهُم» (البقرة ٢٥٣), with where its colour comes from.
  const w = word ? list.findIndex((t) => t.text.replace(/[\p{M}\u00A0]/gu, '').startsWith(word)) : -1;
  if (w >= 0) at = w;
  return (
    <WordTajweedSheet
      open={p ? { g, words: list.slice(i, i + 2), next: list[i + 2], pair: p } : { g, words: list.slice(at, at + count), next: list[at + count], lazim: count === 1 ? afterLazim(list, at) : null }}
      c={mushafColors('plain', dark, 'yellow')}
      dark={dark}
      counts={counts}
      canPrev={count === 1 && at > 0}
      canNext={count === 1 && at + 1 < list.length}
      onAdd={noop}
      onSingle={noop}
      onClose={noop}
    />
  );
}

/** One after the other, each once it is there. */
const NO_STEPS: string[] = [];
/** Where the page of the sounds is. */
const CLIPS_AT: Record<string, ClipsAt> = { 'clips-part': { lib: 'i', tag: 'ibtihal' }, 'clips-lib': { lib: 'f' }, 'clips-menu-fiqh': { lib: 'a' }, 'clips-item': { lib: 'q', item: 728787 }, 'clips-marks': { lib: 'marks' } };
const CLIP_STEPS: Record<string, string[]> = {
  'clips-menu-fiqh': ['audio-lib-f'],
  'clips-remove': ['clip-keep-eid1'],
  'clips-sheet': ['clip-use-jamanahum'],
  'clips-time': ['clip-use-jamanahum', 'clip-to-dhuhr'],
  'clips-custom': ['clip-use-jamanahum', 'clip-to-dhuhr', 'pre-alarm-minutes-custom'],
  'clips-azkar': ['clip-use-jamanahum', 'clip-to-azkar-m'],
  'clips-ask': ['clip-use-jamanahum', 'clip-to-azkar-m', 'clip-ok'],
  'clips-set': ['clip-use-jamanahum', 'clip-to-dhuhr', 'clip-ok'],
};
const BEFORE_ALL = ['intro-whole', 'index-all'];
const COMMENT_SEND = ['comment-send'];
function PressEach({ ids }: { ids: string[] }) {
  const [n, setN] = useState(0);
  useEffect(() => {
    if (n >= ids.length) return;
    const t = setInterval(() => {
      const el = document.querySelector(`[data-testid="${ids[n]}"]`) as HTMLElement | null;
      if (!el) return;
      clearInterval(t);
      el.click();
      setN(n + 1);
    }, 200);
    return () => clearInterval(t);
  }, [ids, n]);
  return null;
}

/** As AppShell gives the reader: the whole screen, no header and no tab bar. */
function Whole({ children }: { children: React.ReactNode }) {
  const { rtl, tokens } = useUi();
  const insets = useSafeAreaInsets();
  return <View style={{ flex: 1, paddingTop: insets.top, paddingBottom: insets.bottom, backgroundColor: tokens.bg, direction: rtl ? 'rtl' : 'ltr' }}><View style={{ flex: 1 }}>{children}</View></View>;
}

/** A press in the middle of a thing, where a finger would be. */
function TapPage({ id }: { id: string }) {
  useEffect(() => {
    let tries = 0;
    const t = setInterval(() => {
      const el = document.querySelector(`[data-testid="${id}"]`) as HTMLElement | null;
      if (!el && ++tries < 40) return;
      clearInterval(t);
      if (!el) return;
      const r = el.getBoundingClientRect();
      el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, clientX: r.left + r.width * 0.5, clientY: Math.min(r.top + r.height * 0.4, 420) }));
    }, 300);
    return () => clearInterval(t);
  }, [id]);
  return null;
}

function Press({ id, after = 0 }: { id: string; after?: number }) {
  useEffect(() => {
    // Waits for the control to exist (data may still be loading), then presses it once.
    let tries = 0;
    const t = setInterval(() => {
      const el = document.querySelector(`[data-testid="${id}"]`) as HTMLElement | null;
      if (el || ++tries > 25) {
        clearInterval(t);
        if (after) setTimeout(() => (document.querySelector(`[data-testid="${id}"]`) as HTMLElement | null)?.click(), after);
        else el?.click();
      }
    }, 200);
    return () => clearInterval(t);
  }, [id, after]);
  return null;
}

/** The site's service answers, without the site. */
function Vowelled() {
  useEffect(() => {
    const real = window.fetch;
    window.fetch = (async (url: RequestInfo | URL, init?: RequestInit) =>
      String(url).endsWith('/api/tashkeel') ? new Response(JSON.stringify({ text: 'اللَّهُمَّ ارْحَمْ وَالِدَيَّ كَمَا رَبَّيَانِي صَغِيرًا' })) : real(url, init)) as typeof fetch;
    return () => void (window.fetch = real);
  }, []);
  return null;
}

/** Types into a text field (as a person would: React sees an input event), once it exists. */
function Type({ id, text, after = 0 }: { id: string; text: string; after?: number }) {
  useEffect(() => {
    let tries = 0;
    const t = setInterval(() => {
      const el = document.querySelector(`[data-testid="${id}"]`) as HTMLInputElement | null;
      if (el || ++tries > 30) {
        clearInterval(t);
        if (!el) return;
        setTimeout(() => {
          Object.getOwnPropertyDescriptor((el as HTMLElement) instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype, 'value')?.set?.call(el, text);
          el.dispatchEvent(new Event('input', { bubbles: true }));
        }, after);
      }
    }, 200);
    return () => clearInterval(t);
  }, [id, text, after]);
  return null;
}

const services = {
  loadSettings: async (): Promise<Settings> => (page === 'azkar-tour-lamp' ? ({ ...settings, tourSeen: true } as Settings) : page.startsWith('azkar-own-card') || page.startsWith('azkar-own-row') ? { ...settings, order: ['u1'], own: [{ id: 'u1', name: 'دعاء للوالدين', text: 'اللَّهُمَّ ارْحَمْ وَالِدَيَّ كَمَا رَبَّيَانِي صَغِيرًا', count: 3, when: 'both', essential: true, off: false }] } as Settings : settings),
  saveSettings: async () => undefined,
  loadProgress: async () => progress,
  saveProgress: async () => undefined,
  reschedule: async () => undefined,
  updateWidgets: async () => undefined,
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  // «mushaf-loading» (27 Dec): a page that is still being read.
  quran: page.endsWith('mushaf-loading') ? { ...memoryQuran(require('../quran/sample.json')), page: () => new Promise<never>(() => undefined) } : memoryQuran(require('../quran/sample.json')),
  stats: memoryStatsStore(page === 'app-live' ? undefined : page === 'stats-store' ? STORE_MONTH : { sessions: [rec(22, 'm', 14), rec(23, 'm', 11), rec(23, 'e', 16), rec(24, 'm', 12), rec(24, 'e', 18), rec(26, 'e', 17), rec(27, 'm', 13), partial(25, 'm', [8, 20]), partial(26, 'm', [8]), partial(27, 'e', [8, 20, 25])], extras: { '2026-11-24': 33 } }),
};
const noop = () => undefined;
const asyncNoop = async () => undefined;
/** The temperature on home: a fixed reading at the gallery's place, never the network. */
const galleryWeather = {
  load: async () => null,
  fetch: async (lat: number, lon: number) => {
    // Today's hours, so every prayer row shows its weather (Mohamed, 21 Dec; board «weathericons»): a
    // clear Fajr, the sun behind a cloud at Dhuhr (code 3 under thin high cloud, the sun shining), a
    // white-grey overcast at Asr, a few clouds at Maghrib, thunder at Isha; the card now: the sun behind a cloud.
    const d0 = new Date(NOW.getFullYear(), NOW.getMonth(), NOW.getDate()).getTime();
    const thin = { low: 0, mid: 0, high: 100, sun: 1 };
    const sky = (h: number) => (h === 12 ? { code: 3, clouds: thin } : h === 15 ? { code: 3, clouds: { low: 70, mid: 10, high: 90, sun: 0 } } : h === 17 ? { code: 1 } : h === 19 ? { code: 95 } : { code: 0, clouds: { low: 0, mid: 0, high: 0, sun: 1 } });
    const hours = Array.from({ length: 48 }, (_, i) => ({ t: d0 + i * 3_600_000, temp: 12 + Math.round(8 * Math.sin(((i % 24) - 8) / 4)), ...sky(i % 24) }));
    return { at: NOW.getTime(), lat: Math.round(lat * 100) / 100, lon: Math.round(lon * 100) / 100, temp: 24, max: 27, min: 14, code: 3, day: true, hours, clouds: thin };
  },
};

/** Made-up articles for the pictures: short sayings of the app's own, a hadith already in its books, and an ayah. */

/** A part of the mail that cannot be drawn: what LettersGuard shows in its place. */
function MailFault(): ReactNode {
  throw new Error('mail');
}
const LETTERS_DEMO = cleanPage({
  more: true,
  coming: [],
  letters: ['قليل يدوم خير من كثير ينقطع', 'ابدأ يومك بذكر الله قبل أن تنظر في هاتفك وتشغلك رسائل الناس', 'الكلمة الطيبة شجرة', 'ركعتان قبل النوم', 'بيت فيه قرآن', 'صديق يذكّرك', 'رتّب وقتك على صلاتك', 'شكر النعمة', 'قبل أن تتكلم', 'ساعة بلا هاتف'].map((title, i) => ({
    id: 40 - i, title, cover: /^letters-scene-/.test(page) && !i ? Number(page.slice(14)) : [0, 8, 9, 11, 2, 10, 12, 5, 13, 7][i], at: new Date(NOW.getTime() - (page === 'letters-many' ? [0, 0, 0, 1, 2, 2, 3, 4, 5, 6][i] : i) * 86_400_000 - 3_600_000 - i * 60_000).toISOString(), words: i ? [i, 2 * i, 1, 0] : [20, 36, 9, 4], opens: i === 2 ? 0 : 1284 - 137 * i, avg: i === 2 ? 0 : 104 - 9 * i, video: i === 1 || page === 'letter-video' ? 'aaaaaaaaaaa' : null, line: i ? null : 'اختر عملًا صغيرًا، وافعله كل يوم في الوقت نفسه.',
    body: [
      { k: 'p', s: 1, c: 0, a: 0, t: [['قد يحمّس الإنسان نفسه يومًا فيقرأ كثيرًا، ثم ينقطع أسابيع. ', 0], ['والأنفع أن يختار شيئًا يسيرًا يثبت عليه.', 1]] },
      { k: 'hadith', s: 1, c: 1, a: 0, t: [['أحبُّ الأعمالِ إلى اللهِ أدومُها وإن قلَّ. متفق عليه', 0]] },
      { k: 'h', s: 2, c: 0, a: 0, t: [['كيف تبدأ؟', 0]] },
      { k: 'p', s: 1, c: 0, a: 0, t: [['صفحة من القرآن بعد كل صلاة تصير ', 0], ['خمس صفحات في اليوم', 4], ['. وذكر قصير تحافظ عليه خير لك من ورد طويل ', 0], ['تتركه', 2], ['.', 0]] },
      { k: 'ayah', s: 2, c: 2, a: 1, t: [['فَاذْكُرُونِي أَذْكُرْكُمْ', 0]] },
      { k: 'step', s: 1, c: 3, a: 0, t: [['خطوة اليوم: ', 1], ['اختر ذكرًا واحدًا، وداوم عليه أسبوعًا.', 0]] },
      { k: 'p', s: 0, c: 0, a: 0, t: [['هذا نص تجريبي للعرض.', 0]] },
    ],
  })),
})!;

/** Presses what is named, one after another, once the page is drawn. */
function Pressed({ ids, children }: { ids: readonly string[]; children: React.ReactNode }) {
  useEffect(() => {
    if (!ids.length) return;
    let k = 0;
    const t = setInterval(() => {
      const el = document.querySelector<HTMLElement>(`[data-testid="${ids[k]}"]`);
      if (!el) return;
      el.click();
      if (++k >= ids.length) clearInterval(t);
    }, 250);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return <>{children}</>;
}

function Frame({ tab, children, top = true, more = false, moreQuery }: { tab: 'home' | 'azkar' | 'misbaha' | 'hisn' | 'hadith' | 'riyadh' | 'kunuz' | 'kunuz-sites' | 'stats' | 'qibla' | 'calendar' | 'wird' | 'quran' | 'clips' | 'library' | 'letters'; children: React.ReactNode; top?: boolean; more?: boolean; moreQuery?: string }) {
  const { t, rtl, tokens } = useUi();
  const { updateSettings, settings } = useApp();
  const insets = useSafeAreaInsets();
  const [beads, setBeads] = useState<FanPlace | null>(null);
  const mailAt = useRef(null);
  const onPlace = useCallback((k: string, p: FanPlace) => (k === 'misbaha' ? setBeads(p) : undefined), []);
  const mushafPage = page.startsWith('mushaf') || page.startsWith('app-mushaf');
  const talibRoad = ['talib', 'talib-stage', 'talib-gate', 'talib-end', 'talib-cert-peek'].includes(page);
  // As AppShell: «برامجي» has its title, the back button and «المهملات» beside dark mode (21 Dec).
  const talibList = page.startsWith('talib-programs');
  const decorNow = useDecorNow(false, new Date());
  const stage = useStage({ now: NOW, home: tab === 'home' && page.startsWith('home-stage'), busy: false, rtl, words: { article: LETTERS_TEXT[uiLang].fresh, bell: t.topBar.alerts }, onOpen: noop });
  return (
    <View style={{ flex: 1, paddingTop: insets.top, backgroundColor: tokens.bg, direction: rtl ? 'rtl' : 'ltr' }}>
      {/* As AppShell: the pattern behind every page but the mushaf's paper. */}
      {!mushafPage ? <AppBackground dark={tokens.mode === 'dark'} bg={tokens.bg} tone={settings.backgroundTone} /> : null}
      {/* As AppShell: the occasion's bunting, and the moving words on home. */}
      {decorNow && !mushafPage ? <DecorStrip decor={page === 'home-lanterns' ? { ...decorNow, shape: 'lanterns' } : page === 'home-stars' ? { ...decorNow, shape: 'stars', motion: 'strong' } : decorNow} dark={tokens.mode === 'dark'} rtl={rtl} busy={page === 'celebration'} label="" onLantern={noop} /> : null}
      {page.startsWith('home-words') ? <WordsLine words={{ motion: page === 'home-words-glow' ? 'glow' : 'pass', color: page === 'home-words-glow' ? 1 : 0, text: 'مسابقة حفظ جزء عمّ تبدأ أول رمضان إن شاء الله، سجّل من صفحة الأكاديميات' }} /> : null}
      {/* The calendar draws its own header (its views sit in the title row). */}
      {top && tab !== 'calendar' && tab !== 'hisn' ? (
        <TopBar
          title={tab === 'letters' ? LETTERS_TEXT[uiLang][/-(all|ten|end|saved)$/.test(page) ? 'all' : 'title'] : tab === 'library' ? LIBRARY_TEXT[uiLang].title : talibList ? t.talib.myPrograms : talibRoad ? settings.talib.title || t.talib.title : tab === 'home' ? t.appName : tab === 'wird' ? t.wird.title : tab === 'quran' ? t.quran.title : tab === 'riyadh' ? t.riyadh.title : tab === 'clips' ? AUDIO_LIB_TEXT[uiLang].libs[(CLIPS_AT[page] ?? CLIPS_HOME).lib] : tab === 'kunuz' ? t.kunuz.title : tab === 'kunuz-sites' ? t.kunuz.sections.aqeedah : t.tabs[tab]}
          // As AppShell: the programme's settings on its road.
          extra={
            talibList ? (
              <IconButton testID="talib-trash" icon="trash" label={t.talib.trash} onPress={noop} background={tokens.card} color={tokens.mode === 'dark' ? '#F2B8B5' : '#B3261E'} />
            ) : talibRoad && settings.talib.on ? (
              <IconButton testID="talib-settings" icon="sliders" label={t.talib.settings} onPress={noop} background={tokens.accent} color={tokens.onAccent} />
            ) : tab === 'misbaha' ? (
              <IconButton testID="misbaha-settings" icon="sliders" label={t.misbaha.options} onPress={noop} background={tokens.accent} color={tokens.onAccent} />
            ) : tab === 'home' ? (
              // As AppShell: the day's warnings beside the dark-mode button (18 Dec, design ب).
              <View style={{ flexDirection: 'row', gap: 8 }}><HomeMail at={mailAt} onOpen={noop} /><HomeBell onOpenAzkar={noop} onOpenTalib={noop} /></View>
            ) : tab === 'library' && !/^library-(book|all|comment)/.test(page) ? (
              <IconButton testID="library-ask" icon="bookUpload" label={LIBRARY_TEXT[uiLang].ask} onPress={noop} background={tokens.accent} color={tokens.onAccent} size={24} />
            ) : undefined
          }
          extraFits={talibList ? rtl : tab === 'library' || talibRoad || tab === 'misbaha' || tab === 'home'}
          onBack={talibList || tab === 'letters' || page === 'clips-item' || page === 'clips-marks' ? noop : undefined}
          tokens={tokens}
          darkA11y={t.topBar.light}
          onToggleDark={() => updateSettings((s) => s)}
          backA11y={t.common.back}
          rtl={rtl}
          menu={tab === 'clips' && page !== 'clips-item' && page !== 'clips-marks' ? { onPress: noop, a11y: '', testID: 'audio-menu', color: SECTION_COLORS.clips } : tab === 'riyadh' ? { onPress: () => undefined, a11y: t.riyadh.menuA11y, testID: 'riyadh-menu', color: SECTION_COLORS.riyadh } : undefined}
        />
      ) : null}
      {/* As AppShell: the words that always point at the mail. */}
      {top && tab === 'home' && !stage.speaks ? <MailPointer at={mailAt} onOpen={noop} /> : null}
      {stage.slot}
      <Animated.View style={[{ flex: 1 }, stage.page]}>
        {children}
        {top && tab !== 'calendar' && tab !== 'hisn' ? <HeaderFade color={tokens.bg} /> : null}
        {more ? (
          <MoreSheet
            labels={t.more}
            rtl={rtl}
            initialQuery={moreQuery}
            onClose={noop}
            tokens={tokens}
            items={[
              { key: 'hisn', group: 'reading', label: t.tabs.hisn, icon: 'hisn', color: SECTION_COLORS.hisn, selected: false, onPress: noop },
              { key: 'wird', group: 'reading', label: t.wird.title, icon: 'quran', art: <WirdColorIcon />, badge: settings.wird.seen ? undefined : t.wird.newBadge, selected: false, onPress: noop },
              { key: 'hadith', group: 'reading', label: t.tabs.hadith, icon: 'hadith', color: SECTION_COLORS.hadith, selected: tab === 'hadith', onPress: noop },
              { key: 'riyadh', group: 'reading', label: t.riyadh.title, icon: 'riyadh', color: SECTION_COLORS.riyadh, badge: settings.riyadh.seen ? undefined : t.wird.newBadge, selected: tab === 'riyadh', onPress: noop },
              { key: 'library', group: 'reading', label: LIBRARY_TEXT[uiLang].title, icon: 'books', color: SECTION_COLORS.library, badge: t.wird.newBadge, selected: tab === 'library', onPress: noop },
              { key: 'talib', group: 'programs' as const, label: t.talib.title, icon: 'book' as const, color: SECTION_COLORS.talib, selected: false, onPress: noop },
              { key: 'academy', group: 'programs' as const, label: t.academy, icon: 'school' as const, color: SECTION_COLORS.academy, selected: false, onPress: noop },
              { key: 'marqoom', group: 'programs' as const, label: t.marqoom.title, icon: 'world' as const, art: <MarqoomIcon size={38} />, soon: t.marqoom.soon, selected: false, onPress: noop },
              { key: 'ask', group: 'programs', label: LIBRARY_TEXT[uiLang].ask, icon: 'bookUpload', color: SECTION_COLORS.library, selected: false, onPress: noop },
              { key: 'calendar', group: 'tools', label: t.tabs.calendar, icon: 'calendar', color: SECTION_COLORS.calendar, selected: tab === 'calendar', onPress: noop },
              { key: 'qibla', group: 'tools', label: t.tabs.qibla, icon: 'qibla', color: SECTION_COLORS.qibla, selected: tab === 'qibla', onPress: noop },
              { key: 'stats', group: 'tools', label: t.tabs.stats, icon: 'stats', color: SECTION_COLORS.stats, selected: tab === 'stats', onPress: noop },
              { key: 'kunuz', group: 'tools', label: t.kunuz.title, icon: 'world', color: SECTION_COLORS.kunuz, selected: false, onPress: noop },
              { key: 'about', group: 'app', label: t.about.title, icon: 'heart', color: SECTION_COLORS.heart, selected: false, onPress: noop },
              { key: 'share', group: 'app', label: t.about.share, icon: 'share', color: SECTION_COLORS.share, selected: false, onPress: noop },
              { key: 'tour', group: 'app', label: TOUR_TEXT[uiLang].replay, icon: 'compass', color: SECTION_COLORS.kunuz, selected: false, onPress: noop },
              { key: 'settings', group: 'app', label: t.tabs.settings, icon: 'settings', color: SECTION_COLORS.settings, selected: false, onPress: noop },
            ]}
          />
        ) : null}
      </Animated.View>
      {stage.over}
      <TabBar
        items={[
          { key: 'home', label: t.tabs.home, icon: 'home', color: SECTION_COLORS.home },
          { key: 'azkar', label: t.tabs.azkar, icon: 'azkar', color: SECTION_COLORS.azkar },
          { key: 'quran', label: t.tabs.quran, icon: 'quran', color: SECTION_COLORS.quran },
          { key: 'misbaha', label: t.tabs.misbaha, icon: 'misbaha', color: SECTION_COLORS.misbaha },
          { key: 'clips', label: t.clips.title, icon: 'cloudSound', color: SECTION_COLORS.clips, count: page === 'home' || page === 'more' ? (uiLang === 'ar' ? '٣' : uiLang === 'ur' ? '۳' : '3') : undefined },
          { key: 'more', label: t.tabs.more, icon: 'more', color: SECTION_COLORS.more, dot: !settings.riyadh.seen },
        ]}
        active={more || tab === 'stats' || tab === 'calendar' || tab === 'qibla' || tab === 'wird' || tab === 'hadith' || tab === 'riyadh' || tab === 'kunuz' || tab === 'kunuz-sites' || tab === 'hisn' || tab === 'library' ? 'more' : tab === 'letters' ? 'home' : tab}
        onChange={noop}
        tokens={tokens}
        rtl={rtl}
        bottomInset={insets.bottom}
        onPlace={onPlace}
      />
      {page.startsWith('beads-fan') && beads ? <BeadsFan open place={beads} pins={settings.beadsPins} onPick={noop} onClose={noop} /> : null}
    </View>
  );
}

/** The slim player with a recitation state built here (the gallery plays no sound). */
function GalleryPlayer() {
  const { t, lang } = useUi();
  return (
    <PlayerBar
      c={MUSHAF_DAY}
      state={{ active: true, playing: true, waiting: false, failed: false, plan: { from: 7, to: 16, repeatAyah: 3, repeatRange: 1 }, step: { g: 16, ayahRound: 2, rangeRound: 1 }, reciter: 'husary', pause: 0 }}
      label={t.wird.sheet.title(suraName(2, lang), 10)}
      onSettings={noop}
    />
  );
}

/**
 * «المسابقات والأكاديميات» on its made-up academy: the page after what must come before it (signed in,
 * accepted, a wird set, an answer given).
 */
const TUHFA_PART = { id: 283121502, name: 'تحفة الأطفال', unit: 'v', from: 2, to: 5 } as const;
const ACADEMY_VIEWS: Record<string, AcademyView> = {
  'academy-start': { at: 'home' }, 'academy-enter': { at: 'enter' }, 'academy-again': { at: 'home' }, 'academy-no-student': { at: 'home' }, 'academy-looks': { at: 'home' }, 'academy-phone': { at: 'phone' }, 'academy-countries': { at: 'phone' }, 'academy-confirm': { at: 'confirm' }, 'academy-confirm-over': { at: 'confirm' }, 'academy-join': { at: 'join' }, 'academy-join-end': { at: 'join' }, 'academy-join-wrong': { at: 'join' }, 'academy-join2': { at: 'join2' },
  'academy-sahaba': { at: 'sahaba' }, 'academy-story': { at: 'sahaba' }, 'academy-waiting': { at: 'home' }, 'academy-home': { at: 'home' }, 'academy-account': { at: 'account' }, 'academy-settings': { at: 'account' }, 'academy-out': { at: 'account' }, 'academy-wipe': { at: 'account' }, 'academy-photo': { at: 'account' }, 'academy-me-staff': { at: 'account' }, 'academy-none': { at: 'contests' }, 'academy-only': { at: 'contests' }, 'academy-filtering': { at: 'pupils' }, 'academy-filtered': { at: 'pupils' }, 'academy-dhikr': { at: 'dhikr' }, 'academy-prayers': { at: 'prayers' }, 'academy-girl': { at: 'prayers' }, 'academy-contests': { at: 'contests' },
  'academy-contest': { at: 'contest', id: 'c1' }, 'academy-card': { at: 'contest', id: 'c1' }, 'academy-myday': { at: 'contest', id: 'c1' }, 'academy-result': { at: 'contest', id: 'c1' }, 'academy-send': { at: 'send', kind: 'tasmee', from: [45, 1], to: [45, 6] }, 'academy-ask': { at: 'send', kind: 'question' }, 'academy-replies': { at: 'replies' },
  'academy-part': { at: 'part', part: TUHFA_PART, wird: 'w1' }, 'academy-pick': { at: 'contest', id: 'c2' }, 'academy-parts': { at: 'contestParts', id: 'c2' }, 'academy-parts-done': { at: 'contestParts', id: 'c1' }, 'academy-part-new': { at: 'contestPart', id: 'c2' }, 'academy-part-first': { at: 'contestPart', id: 'c1' }, 'academy-wird-book': { at: 'wird', id: 's2' }, 'academy-book-sheet': { at: 'wird', id: 's2' }, 'academy-send-book': { at: 'send', kind: 'tasmee', book: TUHFA_PART },
  'academy-circle': { at: 'home' }, 'academy-students': { at: 'home' }, 'academy-admin': { at: 'home' }, 'academy-request': { at: 'request', id: 's1' }, 'academy-wird': { at: 'wird', id: 's2' }, 'academy-sura': { at: 'wird', id: 's2' }, 'academy-review': { at: 'review', id: 'b5' }, 'academy-announced': { at: 'contests' }, 'academy-announce': { at: 'contestEdit' }, 'academy-dates': { at: 'contestEdit' }, 'academy-table': { at: 'contest', id: 'c1' }, 'academy-publish': { at: 'contest', id: 'c1' }, 'academy-judge': { at: 'judge', id: 'c1', student: 's2' },
  'academy-marks': { at: 'marks', id: 'c1' }, 'academy-alerts': { at: 'alerts' }, 'academy-alerts-staff': { at: 'alerts' },
  'academy-not-staff': { at: 'home' },
  'academy-terms': { at: 'home' }, 'academy-phone-agree': { at: 'phone' }, 'academy-report-news': { at: 'news' }, 'academy-report-who': { at: 'account' }, 'academy-reported': { at: 'news' }, 'academy-blocks': { at: 'account' },
  'academy-attendance': { at: 'attendance' }, 'academy-came': { at: 'attendance' }, 'academy-lost': { at: 'lost' }, 'academy-timetable': { at: 'table' }, 'academy-holiday': { at: 'table' }, 'academy-news': { at: 'news' }, 'academy-news-new': { at: 'news' }, 'academy-plan': { at: 'plan', id: 's2' }, 'academy-plan-again': { at: 'plan', id: 's2' },
  'academy-exams': { at: 'exams' }, 'academy-exam-new': { at: 'exams' }, 'academy-exam-one': { at: 'exams' }, 'academy-certs': { at: 'certs' }, 'academy-report': { at: 'report' }, 'academy-watch': { at: 'watch' }, 'academy-branches': { at: 'branches' }, 'academy-branch-new': { at: 'branches' }, 'academy-log': { at: 'log' }, 'academy-cups': { at: 'cups' },
  'academy-mynews': { at: 'news' }, 'academy-guardian': { at: 'home' }, 'academy-child': { at: 'child', id: 's2' }, 'academy-children': { at: 'home' },
  'academy-filter': { at: 'home' }, 'academy-code': { at: 'home' }, 'academy-invited': { at: 'enter' }, 'academy-mycard': { at: 'join2' }, 'academy-leave': { at: 'account' },
  'academy-apply': { at: 'apply' }, 'academy-apply-wrong': { at: 'apply' }, 'academy-apply2': { at: 'apply' }, 'academy-apply3': { at: 'apply' }, 'academy-apply4': { at: 'apply' }, 'academy-asked': { at: 'home' }, 'academy-asked-one': { at: 'home' },
  'academy-new': { at: 'home' }, 'academy-super': { at: 'home' }, 'academy-teachers': { at: 'teachers' }, 'academy-teacher-new': { at: 'teachers' }, 'academy-teacher-one': { at: 'teachers' }, 'academy-supers': { at: 'supers' }, 'academy-super-new': { at: 'supers' },
  'academy-circles': { at: 'circles' }, 'academy-circle-one': { at: 'circles' }, 'academy-invite': { at: 'circles' }, 'academy-pupils': { at: 'pupils' }, 'academy-place': { at: 'pupils' }, 'academy-pupils-all': { at: 'pupils' }, 'academy-pupil-one': { at: 'pupils' }, 'academy-pupil-new': { at: 'pupils' }, 'academy-look': { at: 'look' }, 'academy-removals': { at: 'removals' }, 'academy-stopped': { at: 'home' }, 'academy-pupil-settings': { at: 'pupils' }, 'academy-pupil-remove': { at: 'pupils' }, 'academy-teacher-remove': { at: 'teachers' }, 'academy-logo-remove': { at: 'look' }, 'academy-follow': { at: 'follow' },
};
/** The manager's pages, and the one pressed on each. */
const ACADEMY_RUN: Record<string, string[]> = {
  parts: [], 'parts-done': [], 'part-new': [], 'part-first': ['amount-source-book'],
  admin: [], new: [], super: [], teachers: [], 'teacher-new': ['staff-new'], 'teacher-one': ['staff-t1'], supers: [], 'super-new': ['staff-new'], circles: [], 'circle-one': ['circle-h1'], invite: ['circle-invite-h1'],
  pupils: [], place: ['accept-s1'], 'me-staff': [], filtering: ['pupils-tab-all', 'list-filter'], filtered: ['pupils-tab-all', 'quick-circle:h1'], 'pupils-all': ['pupils-tab-all'], 'pupil-one': ['pupils-tab-all', 'pupil-s2'], 'pupil-new': ['pupil-new'], look: ['link-fb'], removals: [], 'pupil-settings': ['pupils-tab-all', 'pupil-s2', 'pupil-settings'], 'pupil-remove': ['pupils-tab-all', 'pupil-s2', 'pupil-settings', 'pupil-remove'], 'teacher-remove': ['staff-t1', 'staff-settings', 'staff-remove', 'staff-remove-agree'], 'logo-remove': ['look-logo-remove'], follow: [],
  attendance: [], came: ['came-s3', 'came-s4', 'came-s4', 'came-save'], lost: [], timetable: [], holiday: ['holiday-new'], news: [], 'news-new': ['news-new'], plan: [], 'plan-again': ['plan-stop'],
  exams: [], 'exam-new': ['exam-new'], 'exam-one': ['exam-e2'], report: [], watch: [], branches: [], 'branch-new': ['branch-new'], log: [], cups: [],
};
/** What is pressed on the others, in order. */
const ACADEMY_PRESS: Record<string, string[]> = {
  pick: ['branch-c2'], 'book-sheet': ['part-other'],
  guardian: ['academy-guardian-row'], countries: ['phone-country'], 'join-wrong': ['join-send'], 'join-end': ['join-send'], story: ['sahabi-4'], settings: ['account-settings'], out: ['account-out'], wipe: ['account-settings', 'account-remove'], photo: ['account-photo'], leave: ['account-settings', 'account-leave'], sura: ['range-from'], card: ['contest-enter'], dates: ['contest-test'], publish: ['contest-publish'],
  'phone-agree': ['phone-whatsapp'], 'report-news': ['report-news-n1', 'report-why-abuse'], reported: ['report-news-n1', 'report-why-abuse', 'report-send'], 'report-who': ['account-settings', 'account-report'], blocks: ['account-settings'],
  filter: ['find-filter'], code: ['find-code'], 'apply-wrong': ['apply-next'], 'asked-one': ['application-p1'], ...ACADEMY_RUN,
};
/** A drawn face, for the pages that show a picture. */
const FACE = 'data:image/webp;base64,UklGRl4CAABXRUJQVlA4IFICAADwGACdASrAAMAAPrVaqE2nJaQiJ9ZoSOAWiWdu4W0Q2J8zP3sW4jqVaqvAWuzc839yrNEhh7c839jmcrfWm/T2vyAObTD24s2HbA7yW0DWB0yZoVpSrLibB0FWYVExt+ig8TntI1gh6s3FuVFrJ1pWrT4RdAnCPXEIEQE2+VWaIElgTCvgm0gKjV2zTrAMy5gAAtu1v1+3fr5mw3jQrd8qj9QjRAneq413Z0LRDmYQ6KqEKmZOD/7NQk+5VYdjA/IDRy4Rn6xWhiE86OAOUv4AAP77kFvzbyNvo5VX985J/DkQCTKIgAVodD6DzpfJvjO7o7DukleNiGLntUOjrbZYXo3MltMyBkbNJFg5LgbJaB+XBTzYZO7/sAN+rj88++XAHVBaFHoGARQ4Pq1ZvcYLgQHff6ig8mS74KtPJxYKthPvqYo87Cjr384Tm62Jy9Zu0PfPjiJn8g4m6cKeBoZ89Skv0zHu2syNza2Nf/2HACV8hHON/Pl+stl5K3zPLcg5AtmxPhMi0eYouVqfMY0ymNqsydYNE6FL7GFVjhLSw5ipsGD88WAfvMOBiEb3zOQjT3ebhK5gTVMgymKTrl9Zm8Yh+hwRQSqyyARe/xKMts5v+l4oehkUFlqxznkxO5J+l2hYnaCYlPooCoMNaBQbIhwW2bhDFvXMK2fhworkcMuQq73zBQBWOkUpGkW+QT8BaACQJGfnies7vKfhR5+B2cF02F+/L5mEClL/z4MkNpOzXKzKT364LMlpADaMaqu6603bg/25ofXErBsXVST34AA=';
const ACADEMY_STAFF = [...Object.keys(ACADEMY_RUN), 'circle', 'students', 'request', 'wird', 'wird-book', 'book-sheet', 'sura', 'review', 'announced', 'announce', 'dates', 'table', 'publish', 'judge', 'not-staff', 'marks', 'alerts-staff'];
function AcademyPage() {
  const [ready, setReady] = useState(false);
  const { tokens, rtl, t } = useUi();
  const insets = useSafeAreaInsets();
  const what = page.slice('academy-'.length);
  const view = ACADEMY_VIEWS[page];
  useEffect(() => {
    void (async () => {
      const api = demoAcademyApi(() => NOW, 0);
      const role = ACADEMY_STAFF.includes(what) ? (what in ACADEMY_RUN || ['announced', 'announce', 'dates', 'table', 'publish', 'judge', 'request', 'marks', 'alerts-staff'].includes(what) ? 'admin' : 'teacher') : 'student';
      const form = { name: 'عبدالرحمن محمد علي', day: '10', month: '5', year: '2015', gender: 'm', grade: 'p6', guardian: 'محمد علي', guardianOk: true, juz: 5, contact: null, contactIso: '', message: 'أحفظ خمسة أجزاء، وأرجو أن أتمّ حفظ القرآن مع شيخ يصحّح لي التلاوة.', mutun: ['الأربعون النووية'], sahabi: 'عبدالله بن مسعود' } as const;
      const login = await api.send<never>('POST', 'login/start', { phone: '+201001234567' });
      const { academies } = await api.get<{ academies: Academy[] }>('academies');
      const place = academies[0];
      const asking: ApplyForm = { kind: 'charity', name: 'جمعية نور القرآن الكريم', country: 'EG', city: 'السادات', boss: 'محمود سالم', way: 'both', links: { fb: 'facebook.com/noor', yt: 'youtube.com/@noor', wa: '' }, color: CARD_COLORS[4] };
      const base = { ready: true, role, academy: place } as const;
      // Each background a card can have, with a mark from the server and without one.
      if (what === 'looks') {
        const looks = ([['stars', '#0E7A53', 'أكاديمية النور المبين', 'السادات'], ['waves', '#1E3A66', 'أكاديمية الفرقان', 'تحفيظ القرآن الكريم والتجويد والقراءات عن بُعد لجميع الأعمار'], ['light', '#8A2F3B', 'دار الهدى', ''], ['still', '#8A5A12', 'حلقات المسجد', 'مدينة نصر']] as const).map(([motion, color, name, at], i) => ({ id: i ? `a${i}` : 'alnoor', name, place: at, look: { motion, color, logo: '' } }));
        academy.use({ ...api, get: async (path) => (path === 'academies' ? { academies: looks, sms: false } : {}) as never }, { ready: true, role });
      } else if (what.startsWith('apply')) academy.use(api, { ...base, phone: '1001234567', apply: what === 'apply-wrong' ? null : asking, applyStep: Math.max(0, Number(what.slice(5) || 1) - 1) || 0 });
      else if (what.startsWith('asked')) {
        const one = (id: string, x: Partial<Application>): Application => ({ ...asking, links: { fb: 'https://facebook.com/noor' }, id, phone: '201001234567', state: 'waiting', reason: '', createdAt: 1, ...x });
        const all: Applications = { waiting: [one('p1', {}), one('p2', { kind: 'circle', name: 'حلقة مسجد الفتح', country: 'SA', city: 'الرياض' })], mine: [one('p3', { name: 'أكاديمية البيان', kind: 'academy' }), one('p4', { state: 'accepted', name: 'أكاديمية الهدى', kind: 'academy' }), one('p5', { state: 'declined', reason: 'لم نصل إلى المسؤول على رقمه' })] };
        academy.use({ ...api, get: async (path, q) => (path === 'applications' ? all : api.get(path, q)) as never }, { ...base, choosing: 'academy', me: await api.get<Me>('me'), session: { token: 'demo', role: 'student', academyId: '' } });
      } else if (['start', 'enter', 'filter', 'code'].includes(what)) academy.use(api, base);
      else if (what === 'invited') academy.use(api, { ...base, invite: await api.get<Invite>('invites/FAJR23') });
      else if (['phone', 'phone-agree', 'countries', 'confirm', 'confirm-over'].includes(what)) academy.use(api, { ...base, agreed: what === 'phone', phone: '1001234567', login, loginAt: Date.now() - (what === 'confirm-over' ? 190_000 : 19_000), sending: what === 'confirm' });
      else {
        let me = await api.get<Me>('me');
        if (role === 'student' && !what.startsWith('join') && what !== 'sahaba' && what !== 'story' && what !== 'no-student' && what !== 'child' && what !== 'children') {
          me = await api.send<Me>('POST', 'requests', { academy: 'alnoor', ...form, ...(what === 'girl' ? { gender: 'f', name: 'مريم محمد علي' } : {}), birth: '2015-05-10' });
          const id = me.students[0].id;
          if (what !== 'waiting') {
            await api.send('POST', `requests/${id}`, { answer: 'accept', circle: what === 'girl' ? 'h2' : 'h1' });
            if (what !== 'mycard') await api.send('PUT', `students/${id}`, { grade: form.grade, juz: form.juz, mutun: form.mutun, sahabi: form.sahabi });
            await api.send('POST', 'wirds', { students: [id], kind: 'new', from: [45, 1], to: [45, 6], due: addDaysToKey(dateKey(NOW), 1) });
            await api.send('POST', 'wirds', { students: [id], kind: 'review', from: [78, 1], to: [78, 40], due: dateKey(NOW) });
            await api.send('PUT', 'days', { student: id, day: dateKey(NOW), morning: 2, dhikr: 60, prayers: { fajr: what === 'girl' ? 'h+' : 'm+', dhuhr: 'h' } });
            const b = await api.send<{ id: string }>('POST', 'submissions', { student: id, kind: 'tasmee', from: [45, 1], to: [45, 6] });
            await api.putAudio(`submissions/${b.id}/audio`, 'x', 84);
            await api.send('POST', `submissions/${b.id}`, { grade: 'repeat', reply: 'أحسنت، بقي موضعان فقط.', notes: [{ at: 14, text: 'قف على رأس الآية، ولا تصل الثانية بالثالثة' }, { at: 52, text: 'أطِل المدّ، وأعدها ثلاث مرات' }] });
            await api.send('POST', 'submissions', { student: id, kind: 'question', body: 'هل أراجع جزء عمّ مع الحفظ الجديد؟' });
            if (['myday', 'result', 'alerts', 'home', 'contests', 'account', 'only'].includes(what)) {
              const today = dateKey(NOW);
              const five = { fajr: 'm+', dhuhr: 'm+', asr: 'm', maghrib: 'h+', isha: 'm' };
              for (let i = 1; i <= 18; i += 1) if (i % 7) await api.send('PUT', 'days', { student: id, day: addDaysToKey(today, -i), morning: 2, evening: i % 5 ? 2 : 0, dhikr: 100, beads: 33, prayers: five });
              await api.send('POST', 'contests/c1/enter', { student: id });
              if (what === 'result' || what === 'alerts') {
                await api.send('PUT', 'contests/c1/marks', { student: id, quran: 610, jabr: 45 });
                const c1 = (await api.get<StudentHome>('home', { student: id, day: today })).contests[0];
                await api.send('POST', 'contests', { ...c1, test: today });
                await api.send('POST', 'contests/c1/results');
              }
            }
            me = await api.get<Me>('me');
          }
        }
        if (what === 'child' || what === 'children') {
          for (const s of ['s2', 's3']) await api.send('PUT', `students/${s}/guardian`, { phone: '+201001234567' });
          await api.send('POST', 'wirds', { students: ['s2'], kind: 'new', from: [67, 1], to: [67, 14], due: addDaysToKey(dateKey(NOW), 1) });
          await api.send('POST', 'submissions/b5', { grade: 'mutqin', reply: 'ما شاء الله، بارك الله فيك.', notes: [] });
          me = await api.get<Me>('me');
        }
        if (what === 'removals' || what === 'admin') {
          await api.send('DELETE', 'students/s2');
          await api.send('POST', 'students/s3', { staff: 'a1', gone: true });
        }
        if (what === 'stopped') me = await api.send<Me>('DELETE', `students/${me.students[0].id}`);
        if (what === 'certs' || what === 'home') {
          await api.send('POST', 'exams', { students: [me.students[0].id], juz: 30, day: dateKey(NOW), time: '17:00', committee: 'الشيخ عبدالله والشيخ أحمد' });
          if (what === 'certs') await api.send('POST', 'exams/' + (await api.get<{ exams: { id: string }[] }>('exams', { staff: 'a1' })).exams.at(-1)!.id, { grade: 'mutqin', note: '' });
        }
        if (what === 'plan-again') await api.send('POST', 'plans', { student: 's2', items: planItems({ from: [67, 1], way: 'down', amount: 0.5, days: [0, 2, 4], weeks: 4, review: 3 }, dateKey(NOW)) });
        if (['pick', 'parts', 'part-new', 'parts-done'].includes(what)) {
          const c = what === 'parts-done' ? 'c1' : 'c2';
          await api.send('POST', `contests/${c}/branches`, { first: what === 'parts-done' ? 'خمسة أجزاء' : 'جزء عمّ', branch: 'عشرة أجزاء', from: [29, 46], to: [114, 6], ages: [12, 0], winners: 3 });
          await api.send('POST', `contests/${c}/branches`, { branch: 'تحفة الأطفال', book: { ...TUHFA_PART, from: 1, to: 61 }, ages: [0, 0], winners: 3 });
          if (what === 'pick') for (const [x, y] of [['s2', 'c2'], ['s3', 'c2']]) await api.send('POST', `contests/${y}/enter`, { student: x });
        }
        if (what === 'parts-done') {
          const { contests } = await api.get<{ contests: StaffContest[] }>('contests', { staff: 'a1' });
          await api.send('POST', 'contests', { ...contests.find((x) => x.id === 'c1'), test: dateKey(NOW) });
          await api.send('POST', 'contests/c1/results');
        }
        if (what === 'wird-book' || what === 'book-sheet') await api.send('POST', 'wirds', { students: ['s2'], kind: 'new', book: TUHFA_PART, due: dateKey(NOW) });
        if (what === 'home') await api.send('POST', 'wirds', { students: [me.students[0].id], kind: 'new', book: TUHFA_PART, due: dateKey(NOW) });
        if (what === 'publish') {
          const { contests } = await api.get<{ contests: StaffContest[] }>('contests', { staff: 'a1' });
          await api.send('POST', 'contests', { ...contests.find((x) => x.id === 'c1'), test: dateKey(NOW) });
        }
        if (what === 'terms') me = { ...me, terms: false };
        if (what === 'blocks') {
          await api.send('POST', 'blocks', { as: me.students[0].id, id: 't1' });
          me = await api.get<Me>('me');
        }
        if (what === 'account') await api.send('PUT', `photos/${me.students[0].id}`, { photo: FACE });
        if (what === 'account') me = await api.get<Me>('me');
        if (what === 'supers' || what === 'teacher-one') await api.send('POST', 'staff', { role: 'super', name: 'عبدالعزيز سالم', phone: '+201055555555', perms: ['students', 'circles', 'contests'] });
        const empty = async (path: string, q?: never) => {
          const got = (await api.get(path, q)) as Panel;
          return path === 'manage' ? { ...got, academy: { ...got.academy, links: {}, rating: { stars: 0, raters: 0 } }, staff: got.staff.slice(0, 1), circles: [], students: [], counts: { students: 0, waiting: 0 } } : got;
        };
        if (what === 'super') me = { ...me, staff: me.staff.map((x) => (x.role === 'admin' ? { ...x, role: 'super' as const, name: 'عبدالعزيز سالم', perms: ['students', 'circles'] as const } : x)) };
        if (what.startsWith('filter') && role === 'admin') for (const [name, birth] of [['مريم خالد علي', '2013-03-01'], ['سارة محمود علي', '2009-03-01']]) await api.send('POST', 'students', { phone: '+201000000077', name, birth, gender: 'f', juz: 12, guardian: '', circle: 'h2' });
        // One contest opens itself; none has its own page.
        const fewer = async (path: string, q?: never) => {
          const got = (await api.get(path, q)) as StudentHome;
          return path === 'home' ? { ...got, contests: got.contests.filter((x) => what === 'only' && x.id === 'c1') } : got;
        };
        const marked = async (path: string, q?: never) => {
          const got = (await api.get(path, q)) as Panel;
          return path === 'manage' ? { ...got, academy: { ...got.academy, look: { color: '#1E3A66', motion: 'stars', logo: '171981738ec7021045a330cdba5752fa' } } } : got;
        };
        academy.use(what === 'logo-remove' ? { ...api, get: marked as never } : what === 'new' ? { ...api, get: empty as never } : what === 'only' || what === 'none' ? { ...api, get: fewer as never } : api, { ...base, choosing: what === 'again' ? 'role' : false, signUp: what.startsWith('join'), tab: what === 'students' ? 'students' : 'look', me: what === 'not-staff' ? { ...me, staff: [] } : me, form: what === 'join-wrong' ? { ...form, name: 'عبدالرحمن', guardian: '', guardianOk: false, mutun: [] } : { ...form, mutun: [...form.mutun] }, session: { token: 'demo', role, academyId: 'alnoor' } });
      }
      setReady(true);
    })();
  }, [what]);
  if (!ready) return null;
  const nav = { go: noop, back: noop, home: noop, openMushaf: noop, openBook: noop, openAzkar: noop };
  const who = view.at === 'home' ? whoIsIn(academy.get()) : null;
  return (
    <View style={{ flex: 1, paddingTop: insets.top, backgroundColor: tokens.bg, direction: rtl ? 'rtl' : 'ltr' }}>
      <AppBackground dark={tokens.mode === 'dark'} bg={tokens.bg} tone="gold" />
      <TopBar title={academyTitle(view, academy.get())} under={who ? <WhoBadge {...who} /> : undefined} extra={who ? <AcademyBell onPress={noop} /> : undefined} extraFits tokens={tokens} darkA11y={t.topBar.light} onToggleDark={noop} onBack={noop} backA11y={t.common.back} rtl={rtl} />
      <View style={{ flex: 1 }}>
        <AcademyScreen view={view} nav={nav} />
        <HeaderFade color={tokens.bg} />
      </View>
      {what === 'join-end' ? <ScrollTo id="join-message" /> : null}
      {(ACADEMY_PRESS[what] ?? []).length ? <PressEach ids={ACADEMY_PRESS[what]} /> : null}
      <TabBar
        items={[
          { key: 'home', label: t.tabs.home, icon: 'home', color: SECTION_COLORS.home },
          { key: 'azkar', label: t.tabs.azkar, icon: 'azkar', color: SECTION_COLORS.azkar },
          { key: 'quran', label: t.tabs.quran, icon: 'quran', color: SECTION_COLORS.quran },
          { key: 'misbaha', label: t.tabs.misbaha, icon: 'misbaha', color: SECTION_COLORS.misbaha },
          { key: 'clips', label: t.clips.title, icon: 'cloudSound', color: SECTION_COLORS.clips, count: page === 'home' || page === 'more' ? (uiLang === 'ar' ? '٣' : uiLang === 'ur' ? '۳' : '3') : undefined },
          { key: 'more', label: t.tabs.more, icon: 'more', color: SECTION_COLORS.more },
        ]}
        active="more"
        onChange={noop}
        tokens={tokens}
        rtl={rtl}
        bottomInset={insets.bottom}
      />
    </View>
  );
}

/** The real app shell with a manager in his academy: for looking at the tiles turning into their pages (needs useTestBuild true). */
function AppAcademy() {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    void (async () => {
      const api = demoAcademyApi(() => NOW, 0);
      await api.send('POST', 'login/start', { phone: '+201001234567' });
      academy.use(api, { ready: true, role: 'admin', me: await api.get<Me>('me'), session: { token: 'demo', role: 'admin', academyId: 'alnoor' } });
      setReady(true);
    })();
  }, []);
  return ready ? <AppShell onRequestLocation={async () => null} onPreviewAdhan={noop} onStopPreview={noop} /> : null;
}

/**
 * The real app shell on a real academies' server (?api=http://…), with the clock running: academy-cycle.mjs drives it
 * through an academy's whole life, a phone for each person (needs useTestBuild true).
 */
function AppLive() {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    academy.use(httpAcademyApi(new URLSearchParams(window.location.search).get('api')!));
    setReady(true);
  }, []);
  return ready ? <AppShell onRequestLocation={async () => null} onPreviewAdhan={noop} onStopPreview={noop} /> : null;
}

// The azkar while a recording comes from the internet (30 Dec).
if (page.startsWith('azkar-getting')) showZikrVoice({ getting: page === 'azkar-getting' ? 'one' : 'list', got: 0.42 });

function Page() {
  if (page.startsWith('academy-')) return <AcademyPage />;
  switch (page) {
    case 'azkar':
    case 'azkar-listen-all':
    case 'azkar-getting':
    case 'azkar-getting-all':
    case 'azkar-urgent':
    case 'azkar-done':
    case 'azkar-done-all':
    case 'azkar-browse':
    case 'azkar-seen':
    case 'azkar-opening':
    case 'azkar-evening':
    case 'azkar-notice':
    case 'azkar-proof':
    case 'azkar-baqara':
    case 'azkar-baqara-end':
    case 'azkar-short':
    case 'azkar-reset':
    case 'azkar-reset-e':
    case 'azkar-options':
    case 'azkar-options-end':
    case 'azkar-order':
    case 'azkar-order-new':
    case 'azkar-order-ask':
    case 'azkar-own-new':
    case 'azkar-own-found':
    case 'azkar-own-ready':
    case 'azkar-own-offline':
    case 'azkar-own-machine':
    case 'azkar-own-card':
    case 'azkar-own-row':
    case 'azkar-own-row-open':
    case 'azkar-focus':
    case 'azkar-focus-lantern':
    case 'azkar-focus-curtain':
    case 'azkar-focus-long':
    case 'azkar-focus-tab':
    case 'azkar-tour-lamp':
      return (
        <Frame tab="azkar" top={false}>
          {/* azkar-notice: «من غضبه وعقابه» (z25), with the line saying it is not a narrated morning dhikr. */}
          <AzkarScreen initialListenAll={page === 'azkar-listen-all'} initialKind={page === 'azkar-reset-e' || page === 'azkar-evening' ? 'e' : 'm'} initialEssential={page === 'azkar-done'} initialAt={page === 'azkar-evening' ? AZKAR.findIndex((z) => z.id === 'z10') : page === 'azkar-notice' ? AZKAR.findIndex((z) => z.id === 'z25') : page === 'azkar-proof' ? AZKAR.findIndex((z) => z.id === 'z16') : page.startsWith('azkar-baqara') || page === 'azkar-focus-long' ? AZKAR.findIndex((z) => z.id === 'z03') : page === 'azkar-short' ? AZKAR.findIndex((z) => z.id === 'z20') : page === 'azkar-own-card' ? AZKAR.length : undefined} />
          {page === 'azkar-browse' ? <Press id="browse-again" /> : null}
          {/* azkar-proof: «حسبي الله» (z16), its details open: the evidence from the Quran and al-Bukhari (20 Dec). */}
          {page === 'azkar-proof' ? <Press id="virtue-details" /> : null}
          {/* azkar-baqara-end: the line of the ticket pushed below a long text. */}
          {page === 'azkar-baqara-end' ? <ScrollTo id="virtue" /> : null}
          {/* azkar-reset(-e): the restart menu open, morning and evening (21 Dec). */}
          {page === 'azkar-reset' || page === 'azkar-reset-e' ? <Press id="reset" /> : null}
          {/* The page's own settings, their two tabs (25 Dec): the list, and the text size, reminders and vibrations. */}
          {page.startsWith('azkar-order') ? <Press id="azkar-settings" /> : null}
          {/* azkar-order-new: a count, a gem and a switch changed, not saved yet; -ask: leaving with them. */}
          {page === 'azkar-order-new' || page === 'azkar-order-ask' ? <><Press id="count-more-z02" /><Press id="count-gem-z03" /><Press id="count-power-z04" /></> : null}
          {page === 'azkar-order-ask' ? <Press id="counts-close" /> : null}
          {/* azkar-own-…: «ذكر جديد» empty, a dhikr found through its mistakes, taken, and with no internet. */}
          {page.startsWith('azkar-own-row') ? <Press id="azkar-settings" /> : page.startsWith('azkar-own') && page !== 'azkar-own-card' ? <><Press id="azkar-settings" /><Press id="counts-add" /></> : null}
          {page === 'azkar-own-row-open' ? <Press id="count-title-u1" /> : null}
          {page === 'azkar-own-found' || page === 'azkar-own-ready' ? <><Type id="new-typed" text="سبحانك الهم وبحمدك اشهد ان لا اله الا انت استغفرك واتوب اليك" after={500} /><Press id="new-vowels" after={1200} /></> : null}
          {page === 'azkar-own-ready' ? <Press id="new-found-yes" /> : null}
          {page === 'azkar-own-machine' ? <Vowelled /> : null}
          {page === 'azkar-own-offline' || page === 'azkar-own-machine' ? <><Type id="new-typed" text="اللهم ارحم والدي كما ربياني صغيرا" after={500} /><Press id="new-vowels" after={1200} /></> : null}
          {page === 'azkar-focus-tab' ? <><Press id="azkar-settings" /><Press id="azkar-settings-tab-focus" /></> : page.startsWith('azkar-focus') ? <Press id="focus-open" /> : null}
          {page === 'azkar-options' ? <><Press id="azkar-settings" /><Press id="azkar-settings-tab-options" /></> : null}
          {page === 'azkar-options-end' ? <><Press id="azkar-settings" /><Press id="azkar-settings-tab-options" /><ScrollTo id="vibrate-zikr" /></> : null}
        </Frame>
      );
    case 'misbaha':
    case 'misbaha-lock':
    case 'misbaha-list':
    case 'misbaha-beads':
    case 'misbaha-ticks':
    case 'misbaha-big':
    case 'misbaha-small':
    case 'misbaha-settings':
      return (
        <Frame tab="misbaha">
          <MisbahaScreen
            initialView={page === 'misbaha-list' ? 'list' : 'counter'}
            optionsOpen={page === 'misbaha-settings'}
            onOptionsChange={noop}
            load={async () => ({
              ...misbaha,
              ring: page === 'misbaha-beads' ? 'beads' : page === 'misbaha-ticks' ? 'ticks' : 'groups',
              counterSize: page === 'misbaha-big' ? 'large' : page === 'misbaha-small' ? 'small' : 'medium',
            })}
            save={asyncNoop}
          />
          {page === 'misbaha-lock' ? <PressN id="misbaha-lock" n={1} /> : null}
        </Frame>
      );
    case 'quick-empty':
    case 'quick-row':
    case 'quick-edit':
      return <Frame tab="home"><ScrollView contentContainerStyle={{ padding: 20 }}><QuickAccess onOpen={noop} initialEdit={page === 'quick-edit'} /></ScrollView></Frame>;
    case 'quick-pick':
    case 'quick-pick-quran':
    case 'quick-pick-books':
    case 'quick-pick-sections':
    case 'quick-pick-search':
      return (
        <Frame tab="home">
          <QuickSheet visible onClose={noop} initialKind={page === 'quick-pick-quran' ? 'quran' : page === 'quick-pick-books' ? 'books' : page === 'quick-pick-sections' ? 'sections' : 'azkar'} />
          {page === 'quick-pick-search' ? <Type id="quick-search" text="الك" /> : null}
        </Frame>
      );
    case 'home-quick':
      return <Frame tab="home"><HomeScreen weather={galleryWeather} onOpenWird={noop} onOpenQuran={noop} onOpenTalib={noop} onOpenAzkar={noop} onOpenSection={noop} onOpenQuick={noop} /><ScrollTo id="quick-access" /></Frame>;
    case 'beads-fan':
    case 'beads-fan-four':
    case 'beads-fan-pins':
      return (
        <Frame tab="home">
          <HomeScreen weather={galleryWeather} onOpenWird={noop} onOpenQuran={noop} onOpenTalib={noop} onOpenAzkar={noop} onOpenSection={noop} />
        </Frame>
      );
    case 'beads-pick':
    case 'beads-pick-pins':
      return <Frame tab="misbaha"><BeadsSheet visible onClose={noop} onPick={noop} /></Frame>;
    case 'sleep':
    case 'sleep-first':
    case 'sleep-suras':
    case 'sleep-done':
      return (
        <Frame tab="misbaha" top={false}>
          <SleepScreen
            onBack={noop}
            load={async (now) => ({ ...freshSleep(now), counts: SLEEP_AZKAR.map((z, i) => (page === 'sleep-done' || (page === 'sleep' && i < 5) ? z.count : 0)) })}
            save={asyncNoop}
          />
          {page === 'sleep-suras' ? <PressN id="sleep-counter" n={4} /> : null}
        </Frame>
      );
    case 'misbaha-suras':
    case 'misbaha-pinned':
      return (
        <Frame tab="misbaha">
          <MisbahaScreen load={async () => misbaha} save={asyncNoop} bring={page === 'misbaha-suras' ? { text: HISN[26].items[2].text, count: 3 } : { text: BEADS_AZKAR[0].text, count: BEADS_AZKAR[0].count }} />
        </Frame>
      );
    case 'home-stopped':
      // The phone force-stopped the app and an adhan fell then (8 Dec): the warning, Xiaomi steps.
      return (
        <Frame tab="home">
          <HomeScreen
            onOpenAzkar={noop}
            onOpenSettings={noop}
            stopProbe={{ stoppedAt: () => NOW.getTime() - 7 * 3600_000, ack: noop, keep: { maker: () => 'xiaomi', openAutostart: () => true, openBattery: () => true } }}
          />
        </Frame>
      );
    case 'home-prayer':
      // A prayer row tapped on the home page: its settings sheet.
      return (
        <Frame tab="home">
          <HomeScreen weather={galleryWeather} onOpenWird={noop} onOpenQuran={noop} onOpenTalib={noop} onOpenAzkar={noop} onOpenSettings={noop} onOpenCalendar={noop} onOpenSection={noop} />
          <PressN id="prayer-row-asr" n={1} />
        </Frame>
      );
    case 'stats':
    case 'stats-store':
    case 'stats-missed':
    case 'stats-qada':
    case 'stats-since':
    case 'stats-debt':
    case 'stats-quran':
    case 'stats-quran-mid':
    case 'stats-quran-end':
    case 'stats-tasbih':
      return (
        <Frame tab="stats">
          <StatsScreen misbaha={async () => beads} initialTab={page.startsWith('stats-quran') ? 'quran' : page === 'stats-tasbih' ? 'misbaha' : 'azkar'} quranLog={async () => galleryQuranLog} />
          {page === 'stats-missed' || page === 'stats-qada' ? <Press id="stat-missed-0" /> : null}
          {page === 'stats-qada' ? <Press id="missed-day-0" /> : null}
          {page === 'stats-since' ? <Press id="missed-since" /> : null}
          {page === 'stats-debt' ? <ScrollTo id="stat-missed" /> : null}
          {page === 'stats-quran-mid' ? <ScrollTo id="qstats-suras" /> : null}
          {page === 'stats-quran-end' ? <ScrollTo id="qstats-month" /> : null}
        </Frame>
      );
    case 'qibla':
      return (
        <Frame tab="qibla">
          <QiblaScreen heading={heading} tilt={tilt} onRequestLocation={async () => null} />
        </Frame>
      );
    case 'calendar':
    case 'calendar-greg':
    case 'calendar-day':
    case 'calendar-shift':
    case 'calendar-times':
      // calendar-day: folded on today's week with today's times; calendar-times: the monthly timetable.
      return (
        <Frame tab="calendar">
          <CalendarScreen openToday={page === 'calendar-day' || page === 'calendar-shift'} />
          {/* calendar-shift: a week on, so each time shows how far it is from today's. */}
          {page === 'calendar-shift' ? <PressN id="cal-next" n={1} /> : null}
          {page === 'calendar-greg' ? <Press id="calendar-lead-greg" /> : null}
          {page === 'calendar-times' ? <Press id="calendar-view-times" /> : null}
        </Frame>
      );
    case 'hisn':
      return <Frame tab="hisn"><HisnScreen onOpen={noop} /></Frame>;
    case 'hisn-search':
      return <Frame tab="hisn"><HisnScreen onOpen={noop} initialSearch="الكرب" /></Frame>;
    case 'hisn-chapter-suras':
      return <Frame tab="hisn" top={false}><HisnChapterScreen id={27} onOpen={noop} /><PressN id="hisn-count-2" n={1} /></Frame>;
    case 'hisn-chapter-ayat':
      return <Frame tab="hisn" top={false}><HisnChapterScreen id={41} onOpen={noop} /></Frame>;
    case 'hisn-chapter':
      return <Frame tab="hisn" top={false}><HisnChapterScreen id={36} onOpen={noop} /></Frame>;
    case 'kunuz':
      return (
        <Frame tab="kunuz">
          <KunuzScreen onOpen={noop} />
        </Frame>
      );
    case 'kunuz-search':
      return (
        <Frame tab="kunuz">
          <KunuzScreen onOpen={noop} initialQuery={'موسوعة'} />
        </Frame>
      );
    case 'kunuz-sites':
      return (
        <Frame tab="kunuz-sites">
          <KunuzSectionScreen id="aqeedah" />
        </Frame>
      );
    case 'riyadh':
    case 'riyadh-fav':
    case 'riyadh-notes':
    case 'riyadh-search':
      return (
        <Frame tab="riyadh" top={false}>
          <RiyadhScreen onOpen={noop} onBook={noop} onMenu={() => undefined} />
          {page === 'riyadh-fav' ? <Press id="riyadh-tab-fav" /> : page === 'riyadh-notes' ? <Press id="riyadh-tab-notes" /> : null}
          {page === 'riyadh-search' ? <Press id="riyadh-search-open" /> : null}
          {page === 'riyadh-search' ? <Type id="riyadh-search" text="الصبر" after={300} /> : null}
        </Frame>
      );
    case 'riyadh-book':
      return <Frame tab="riyadh"><RiyadhBookScreen book={2} onOpen={noop} /></Frame>;
    case 'riyadh-sickbook':
      return <Frame tab="riyadh"><RiyadhBookScreen book={7} onOpen={noop} /></Frame>;
    case 'splash':
      return <IntroSplash frozenAt={1} onDone={noop} />;
    case 'force-update':
      return <ForceUpdate onUpdate={noop} />;
    // «قيِّم درع المسلم» (Mohamed, 21 Dec, design ب).
    case 'review-prompt':
    case 'review-prompt-back':
      return <ReviewPrompt visible went={page === 'review-prompt-back'} onRate={noop} onRated={noop} onWrite={noop} onLater={noop} />;
    // The adhan screen: Fajr with the Haram (Mulla), Maghrib with Madinah (Surayhi), Dhuhr with
    // Cairo (Abdulbasit), Isha from the user's own file (a plain mosque, the sound already over).
    case 'adhan-screen':
    case 'adhan-screen-maghrib':
    case 'adhan-screen-dhuhr':
    case 'adhan-screen-isha':
      return <AdhanScreen prayer={ADHAN_PAGE.prayer} onClose={noop} sound={{ playing: async () => ADHAN_PAGE.playing, stop: asyncNoop }} />;
    case 'riyadh-drawer':
    case 'riyadh-drawer-search':
      return (
        <Frame tab="riyadh">
          <RiyadhChapterScreen page={93} onOpen={noop} />
          <RiyadhDrawer visible page={93} onClose={noop} onOpen={noop} />
          {page === 'riyadh-drawer-search' ? <Type id="drawer-search" text="الصبر" /> : null}
        </Frame>
      );
    case 'riyadh-chapter':
      return <Frame tab="riyadh"><RiyadhChapterScreen page={5} onOpen={noop} /></Frame>;
    case 'riyadh-chapter-at':
      return <Frame tab="riyadh"><RiyadhChapterScreen page={5} hadith={2} onOpen={noop} /></Frame>;
    case 'riyadh-chapter-2':
      return <Frame tab="riyadh"><RiyadhChapterScreen page={200} onOpen={noop} /></Frame>;
    case 'riyadh-intro':
      return <Frame tab="riyadh"><RiyadhChapterScreen page={2} onOpen={noop} /></Frame>;
    case 'riyadh-note':
      return (
        <Frame tab="riyadh">
          <RiyadhChapterScreen page={5} onOpen={noop} />
          <Press id="riyadh-note" />
        </Frame>
      );
    case 'hadith':
    case 'hadith-talib':
      return <Frame tab="hadith" top={false}><HadithScreen onOpenCategory={noop} onOpenHadith={noop} onOpenNawawi={noop} /></Frame>;
    case 'talib-setup':
    case 'talib-guide':
    case 'talib':
    case 'talib-stage':
    case 'talib-gate':
      return <Frame tab="home"><TalibScreen onStudy={noop} onReview={noop} onCert={noop} onSetup={noop} /></Frame>;
    case 'talib-end':
      return <Frame tab="home"><TalibScreen onStudy={noop} onReview={noop} onCert={noop} onSetup={noop} /><ScrollTo id="talib-virtue" /></Frame>;
    case 'talib-guide-2':
      return <Frame tab="home"><TalibScreen onStudy={noop} onReview={noop} onCert={noop} onSetup={noop} /><PressN id="talib-guide-next" n={2} /></Frame>;
    case 'talib-setup-kids':
      return <Frame tab="home"><TalibScreen onStudy={noop} onReview={noop} onCert={noop} onSetup={noop} /><Press id={`talib-tile-hadith-${talibKidsRoot}`} /></Frame>;
    case 'talib-setup-suras':
      return <Frame tab="home"><TalibScreen onStudy={noop} onReview={noop} onCert={noop} onSetup={noop} /><Press id="talib-source-quran-head" /><Press id="talib-tile-quran-30" /><Press id="talib-sura-78" /></Frame>;
    case 'talib-setup-quran':
      return <Frame tab="home"><TalibScreen onStudy={noop} onReview={noop} onCert={noop} onSetup={noop} /><Press id="talib-source-quran-head" /></Frame>;
    case 'talib-setup-riyadh':
      return <Frame tab="home"><TalibScreen onStudy={noop} onReview={noop} onCert={noop} onSetup={noop} /><Press id="talib-source-riyadh-head" /></Frame>;
    case 'talib-setup-settings':
      return <Frame tab="home"><TalibScreen onStudy={noop} onReview={noop} onCert={noop} onSetup={noop} /><Press id="talib-next-settings" /></Frame>;
    case 'talib-verse':
      return <Frame tab="home"><TalibStudy mode="new" onDone={noop} /></Frame>;
    case 'talib-verse-tafsir':
      return <Frame tab="home"><TalibStudy mode="new" onDone={noop} /><Press id="talib-verse-read" /></Frame>;
    case 'talib-verse-check':
      return <Frame tab="home"><TalibStudy mode="new" onDone={noop} /><Press id="talib-verse-read" /><Press id="talib-verse-understood" /><Press id="talib-meaning-0" /></Frame>;
    case 'talib-quiz':
      return <Frame tab="home"><TalibQuiz pick={1} onRoad={noop} /></Frame>;
    case 'talib-programs':
      return <Frame tab="home"><TalibPrograms onOpen={noop} onNew={noop} /></Frame>;
    case 'talib-programs-end':
      return <Frame tab="home"><TalibPrograms onOpen={noop} onNew={noop} /><Press id="talib-program-k1-end" /></Frame>;
    case 'talib-programs-trash':
    case 'talib-programs-trash-empty':
    case 'talib-programs-trash-full':
      return <Frame tab="home"><TalibPrograms onOpen={noop} onNew={noop} trashOpen onCloseTrash={noop} /></Frame>;
    case 'talib-cert-peek':
      return <Frame tab="home"><TalibScreen onStudy={noop} onReview={noop} onCert={noop} onSetup={noop} /><Press id="talib-gate" /></Frame>;
    case 'talib-programs-rename':
      return <Frame tab="home"><TalibPrograms onOpen={noop} onNew={noop} /><Press id="talib-program-main-rename" /></Frame>;
    case 'talib-programs-new':
      return <Frame tab="home"><TalibPrograms onOpen={noop} onNew={noop} /><Press id="talib-program-new" /></Frame>;
    case 'home-update':
      return (
        <Frame tab="home">
          <HomeScreen weather={galleryWeather} onOpenAzkar={noop} onOpenSection={noop} onOpenWird={noop} onOpenQuran={noop} onOpenTalib={noop} update={{ onUpdate: noop, onClose: noop }} />
        </Frame>
      );
    case 'home-talib':
    case 'home-talib-programs':
    case 'home-talib-bell':
      return (
        <Frame tab="home">
          <HomeScreen weather={galleryWeather} onOpenAzkar={noop} onOpenSection={noop} onOpenWird={noop} onOpenQuran={noop} onOpenTalib={noop} />
          {page === 'home-talib-programs' ? <ScrollTo id="home-sec-programs" /> : null}
          {/* The bell's panel open: the morning azkar and today's lesson (18 Dec, design ب). */}
          {page === 'home-talib-bell' ? <Press id="home-bell" /> : null}
        </Frame>
      );
    case 'talib-settings':
      return <Frame tab="hadith"><TalibSetup editing onDone={noop} /></Frame>;
    case 'talib-study':
      return <Frame tab="hadith"><TalibStudy mode="new" onDone={noop} /></Frame>;
    case 'talib-study-fill':
      return <Frame tab="hadith"><TalibStudy mode="new" onDone={noop} /><PressN id="talib-read" n={3} /></Frame>;
    case 'talib-review':
      return <Frame tab="hadith"><TalibStudy mode="review" ids={talib.items.slice(0, 1).map((i) => i.id)} onDone={noop} /><Press id="talib-read" /></Frame>;
    case 'talib-stage-review':
    case 'talib-stage-review-two':
      return <Frame tab="hadith"><TalibReview onTest={noop} /><PressN id={`talib-review-${talib.items[1]?.id}`} n={1} /></Frame>;
    case 'talib-test':
      return <Frame tab="hadith"><TalibTest onCert={noop} onDone={noop} /><Press id="talib-opt-1" /></Frame>;
    case 'talib-test-6':
    case 'talib-test-11':
    case 'talib-test-12':
    case 'talib-test-two-17':
    case 'talib-test-two-18':
      return <Frame tab="hadith"><TalibTest onCert={noop} onDone={noop} /><Answer n={Number(page.split('-').pop()) - 1} /></Frame>;
    case 'talib-test-result':
      return <Frame tab="hadith"><TalibTest onCert={noop} onDone={noop} /><Answer n={15} /></Frame>;
    case 'talib-cert':
      return <Frame tab="hadith"><TalibCert stage={1} /></Frame>;
    case 'talib-popup':
      return <Frame tab="home"><TalibPopup onStart={noop} /></Frame>;
    case 'nawawi':
    case 'nawawi-start':
      return <Frame tab="hadith"><NawawiScreen onOpenHadith={noop} /></Frame>;
    case 'nawawi-read':
      return <Frame tab="hadith"><HadithReaderScreen id={66511} list={[66511, 4563]} onOpen={noop} /></Frame>;
    case 'nawawi-read-rajab':
      // Ibn Rajab's 43: his own label and note, never an-Nawawi's.
      return <Frame tab="hadith"><HadithReaderScreen id={5887} list={[5887]} onOpen={noop} /></Frame>;
    case 'nawawi-read-other':
      // A hadith matched from another source: the note about its wording shows.
      return <Frame tab="hadith"><HadithReaderScreen id={4563} list={[66511, 4563]} onOpen={noop} /></Frame>;
    case 'hadith-cat':
      return <Frame tab="hadith"><HadithCategoryScreen id={268} onOpenCategory={noop} onOpenHadith={noop} /></Frame>;
    case 'hadith-read':
      return <Frame tab="hadith"><HadithReaderScreen id={2952} list={[2935, 2952]} onOpen={noop} /></Frame>;
    case 'hadith-store':
      // For the store's pictures: known to everyone, and translated in every language.
      return <Frame tab="hadith"><HadithReaderScreen id={4560} list={[4560]} onOpen={noop} /></Frame>;
    case 'hadith-read-tr':
      // Translated in all four other languages (2952 has no German one, so hadith-read shows the note there).
      return <Frame tab="hadith"><HadithReaderScreen id={6274} list={[6274]} onOpen={noop} /></Frame>;
    case 'more-search':
    case 'more-nomatch':
      return <Frame tab="home" more moreQuery={page === 'more-search' ? (uiLang === 'ar' ? 'ال' : uiLang === 'ur' ? 'ن' : 'a') : 'zzz'}><HomeScreen weather={galleryWeather} onOpenWird={noop} onOpenQuran={noop} onOpenTalib={noop} onOpenAzkar={noop} onOpenSection={noop} /></Frame>;
    case 'more':
      return <Frame tab="home" more><HomeScreen weather={galleryWeather} onOpenWird={noop} onOpenQuran={noop} onOpenTalib={noop} onOpenAzkar={noop} onOpenSection={noop} /></Frame>;
    case 'home-wird':
      return (
        <Frame tab="home">
          <HomeScreen weather={galleryWeather} onOpenTalib={noop} onOpenAzkar={noop} onOpenWird={noop} onOpenSection={noop} onOpenQuran={noop} />
          <ScrollTo id="home-wird" />
        </Frame>
      );
    case 'wird':
    case 'wird-missed':
    case 'wird-done':
      return <Frame tab="wird"><WirdScreen onRead={noop} onSetup={noop} onNotes={noop} onSources={noop} /></Frame>;
    case 'wird-setup':
    case 'wird-setup-amount':
      return (
        <Frame tab="wird">
          <WirdSetupScreen onStarted={noop} />
          {page === 'wird-setup-amount' ? <Press id="wird-mode-amount" /> : null}
        </Frame>
      );
    case 'quran':
    case 'quran-sheet':
    case 'quran-tafsir':
    case 'quran-listen':
    case 'quran-save':
    case 'quran-pick':
    case 'quran-options':
    case 'quran-options-number':
    case 'quran-options-number-fill':
    case 'quran-options-number-night':
    case 'quran-plain-number':
    case 'quran-plain':
    case 'quran-plain-sheet':
    case 'quran-plain-tafsir':
    case 'quran-tafsir-mokhtasar':
    case 'quran-tafsir-seraj':
    case 'quran-tafsir-empty':
    case 'quran-sarf':
    case 'quran-sarf-open':
    case 'quran-plain-listen':
    case 'quran-plain-pick':
    case 'quran-plain-options': {
      // Page 22 of the sample: the start of juz 2 (al-Baqara 142), in wird mode.
      const portion = todayOf(wirdPlan!, '2026-11-28').portion;
      return (
        <Frame tab="wird" top={false}>
          <MushafScreen page={22} portion={portion} onBack={noop} />
          {page === 'quran-sheet' || page === 'quran-tafsir' || page === 'quran-plain-sheet' || page === 'quran-plain-tafsir' ? <Press id="ayah-149" /> : null}
          {page === 'quran-tafsir' || page === 'quran-plain-tafsir' ? <Press id="menu-tafsir" /> : null}
          {/* The three tafsirs (17 Dec): المختصر and معاني الكلمات on 2:143, and an ayah without uncommon words (2:142). */}
          {page === 'quran-tafsir-mokhtasar' || page === 'quran-tafsir-seraj' || page === 'quran-sarf' || page === 'quran-sarf-open' ? <Press id="ayah-149" /> : null}
          {page === 'quran-tafsir-empty' ? <Press id="ayah-148" /> : null}
          {page === 'quran-tafsir-mokhtasar' || page === 'quran-tafsir-seraj' || page === 'quran-tafsir-empty' || page === 'quran-sarf' || page === 'quran-sarf-open' ? <Press id="menu-tafsir" /> : null}
          {/* «الصرف» (17 Dec): 2:143's words, and its fourth word opened. */}
          {page === 'quran-sarf' || page === 'quran-sarf-open' ? <Press id="ayah-tafsir-books-sarf" /> : null}
          {page === 'quran-sarf-open' ? <Press id="sarf-row-3" /> : null}
          {page === 'quran-tafsir-mokhtasar' ? <Press id="ayah-tafsir-books-mokhtasar" /> : null}
          {page === 'quran-tafsir-seraj' || page === 'quran-tafsir-empty' ? <Press id="ayah-tafsir-books-seraj" /> : null}
          {page === 'quran-listen' || page === 'quran-pick' || page === 'quran-plain-listen' || page === 'quran-plain-pick' ? <Press id="mushaf-listen" /> : null}
          {page === 'quran-pick' || page === 'quran-plain-pick' ? <Press id="scope-range" /> : null}
          {page === 'quran-save' ? <Press id="mushaf-listen" /> : null}
          {page === 'quran-save' ? <Press id="listen-save" /> : null}
          {page.startsWith('quran-options') || page === 'quran-plain-options' ? <Press id="mushaf-options" /> : null}
          {page.startsWith('quran-options-number') ? <ScrollTo id="number-one" /> : null}
          {page === 'quran-options-number-fill' ? <Press id="number-part-fill" /> : null}
        </Frame>
      );
    }
    case 'onboarding':
    case 'onboarding-location':
    case 'onboarding-quran':
    case 'onboarding-widget':
      // The first-launch tour over the real shell, moved to the card the page names.
      return (
        <>
          <AppShell onRequestLocation={async () => null} onPreviewAdhan={noop} onStopPreview={noop} />
          <PressN id="onboarding-next" n={page === 'onboarding' ? 0 : page === 'onboarding-location' ? 1 : page === 'onboarding-quran' ? 3 : 5} />
        </>
      );
    case 'winner':
    case 'winner-2':
    case 'winner-3':
    case 'winner-12':
      return <WinnerCup win={{ id: 'w', kind: 'result', student: 's1', staff: '', academy: 'a', academyName: '', who: 'عبدالرحمن محمد علي', ref: 'c1', title: 'مسابقة رمضان الكبرى', body: '', place: Number(page.slice(7)) || 1, total: 980, n: 0, day: '', at: 1, fresh: true }} onSee={noop} onClose={noop} />;
    case 'app-live':
      return <AppLive />;
    // The whole app as it runs, its heavy parts staged: what perf.py presses and times.
    case 'app-perf':
      return <AppShell onRequestLocation={async () => null} onPreviewAdhan={noop} onStopPreview={noop} />;
    case 'app-academy':
      return <AppAcademy />;
    case 'app-mushaf':
    case 'app-mushaf-full':
      // The real app shell (its insets, tab bar and routes), opened at the mushaf from the Quran tab.
      return (
        <>
          <AppShell onRequestLocation={async () => null} onPreviewAdhan={noop} onStopPreview={noop} />
          <Press id="tab-quran" />
          <Press id="quran-continue" />
          {page === 'app-mushaf-full' ? <Press id="mushaf-full" /> : null}
        </>
      );
    case 'quran-player':
      // The slim player as it shows while reciting (state built here: the gallery plays no sound).
      return (
        <Frame tab="quran" top={false}>
          <View style={{ flex: 1, justifyContent: 'flex-end', paddingBottom: 12 }}>
            <GalleryPlayer />
          </View>
        </Frame>
      );
    case 'riwaya-sheet':
    case 'riwaya-plain-sheet':
    case 'mushaf-warsh':
    case 'mushaf-warsh-1':
    case 'mushaf-warsh-note':
    case 'mushaf-find':
    case 'mushaf-find-suras':
    case 'mushaf-find-page':
      // «المصحف بروايات متعددة»: the sheet from the pill, and Warsh drawn in its own font.
      return (
        <Frame tab="quran" top={false}>
          <MushafScreen onBack={noop} onIndex={noop} />
          {page === 'riwaya-sheet' || page === 'riwaya-plain-sheet' ? <Press id="riwaya-chip" /> : null}
          {page === 'mushaf-warsh-note' || page.startsWith('mushaf-find') ? <Press id="mushaf-search" /> : null}
          {page === 'mushaf-find-suras' ? <Press id="mushaf-find-suras" /> : page === 'mushaf-find-page' ? <Press id="mushaf-find-page" /> : null}
          {page === 'mushaf-find-suras' ? <Type id="mushaf-search-input" text="ال" after={700} /> : page === 'mushaf-find-page' ? <Type id="mushaf-search-input" text="٦٠٠" after={700} /> : page === 'mushaf-find' ? <Type id="mushaf-search-input" text="الرحمن" after={700} /> : null}
        </Frame>
      );
    case 'tasmee-intro':
    case 'tasmee-download':
    case 'tasmee-choose':
    case 'tasmee-options':
    case 'tasmee-live':
    case 'tasmee-held':
    case 'tasmee-held-shown':
    case 'tasmee-note':
    case 'tasmee-summary':
    case 'tasmee-history':
    case 'tasmee-history-end':
    case 'tasmee-rec-ask':
    case 'tasmee-player':
    case 'tasmee-player-more':
    case 'tasmee-suras':
    case 'tasmee-details':
    case 'tasmee-detail-word':
    case 'tasmee-detail-word-end':
    case 'tasmee-tajweed-choose':
    case 'tasmee-tajweed-live':
    case 'tasmee-tajweed-note':
    case 'tasmee-tajweed-summary': {
      // With the tajweed colours on (19 Dec): the start sheet's line, the coloured page while reciting.
      const tp = page.replace('-tajweed', '');
      // «التسميع» (design أ, 17 Dec) on page 22: first use, what to recite, the page while reciting
      // (al-Baqara 142–143, the engine's events played by the gallery's stand-in), a note, the summary.
      return (
        <Frame tab="quran" top={false}>
          <MushafScreen page={22} onBack={noop} onIndex={noop} />
          <Press id="mushaf-tasmee" />
          {tp === 'tasmee-download' ? <Press id="tasmee-intro-next" /> : null}
          {tp === 'tasmee-download' ? <Press id="tasmee-mic-allow" /> : null}
          {tp === 'tasmee-download' ? <Press id="tasmee-download" /> : null}
          {/^tasmee-(history|player|suras|detail)/.test(tp) ? <Press id="tasmee-history-open" /> : null}
          {tp === 'tasmee-options' ? <Press id="tasmee-options-open" /> : null}
          {tp === 'tasmee-history-end' ? <ScrollTo id="tasmee-rec-settings" /> : null}
          {tp === 'tasmee-suras' ? <Press id="tasmee-suras-open" /> : null}
          {tp.startsWith('tasmee-detail') ? <Press id="tasmee-record-details-0" /> : null}
          {tp.startsWith('tasmee-detail-word') ? <Press id="tasmee-detail-word-148-3" /> : null}
          {tp === 'tasmee-detail-word-end' ? <ScrollTo id="tasmee-detail-back" /> : null}
          {/^tasmee-player/.test(tp) ? <Press id="tasmee-play-0" /> : null}
          {tp === 'tasmee-player-more' ? <Press id="tasmee-more" /> : null}
          {tp === 'tasmee-live' || tp.startsWith('tasmee-held') || tp === 'tasmee-note' || tp === 'tasmee-summary' || tp === 'tasmee-rec-ask' ? <Press id="tasmee-choice-page" /> : null}
          {tp === 'tasmee-live' || tp.startsWith('tasmee-held') || tp === 'tasmee-note' || tp === 'tasmee-summary' || tp === 'tasmee-rec-ask' ? <Press id="tasmee-begin" /> : null}
          {/* The stand-in's recitation leaves a word out (142:7): «tasmee-held» shows the page stopped there (19 Dec);
              the other pages carry on from it, to show the notes as before. */}
          {tp === 'tasmee-live' || tp === 'tasmee-note' || tp === 'tasmee-summary' ? <Press id="tasmee-held-go" /> : null}
          {tp === 'tasmee-held-shown' ? <Press id="tasmee-held-show" /> : null}
          {tp === 'tasmee-note' ? <Press id="tasmee-word-148-3" /> : null}
          {tp === 'tasmee-summary' ? <Press id="tasmee-finish" /> : null}
        </Frame>
      );
    }
    case 'tasmee-marks':
    case 'tasmee-marks-1':
      // The marks on words with descenders and tanween kasr, to look at at 320 (18 Dec): al-Mulk and al-Fatiha.
      return (
        <Frame tab="quran" top={false}>
          <MushafScreen page={page === 'tasmee-marks-1' ? 1 : 562} onBack={noop} onIndex={noop} />
          <Press id="mushaf-tasmee" />
          <Press id="tasmee-choice-page" />
          <Press id="tasmee-begin" />
          {page === 'tasmee-marks' ? <Press id="tasmee-held-go" /> : null}
        </Frame>
      );
    case 'mushaf-warsh-tasmee':
      return (
        <Frame tab="quran" top={false}>
          <MushafScreen onBack={noop} onIndex={noop} />
          <Press id="mushaf-tasmee" />
        </Frame>
      );
    case 'mushaf':
    case 'mushaf-full':
    case 'mushaf-night':
    case 'mushaf-scroll':
      return (
        <Frame tab="quran" top={false}>
          <MushafScreen page={page === 'mushaf' || page === 'mushaf-full' ? 1 : 603} onBack={noop} onIndex={noop} />
          {page === 'mushaf-full' ? <Press id="mushaf-full" /> : null}
        </Frame>
      );
    case 'mushaf-loading':
    case 'mushaf-night-mushaf-loading':
    case 'mushaf-plain-white':
    case 'mushaf-plain-green':
    case 'mushaf-plain-blue':
    case 'mushaf-white':
    case 'mushaf-plain':
    case 'mushaf-plain-full':
    case 'mushaf-plain-night':
    case 'mushaf-plain-scroll':
      // The plain look (no frame): an-Naba (page 582, its sura header), its next page by night.
      return (
        <Frame tab="quran" top={false}>
          <MushafScreen page={page === 'mushaf-plain-night' ? 583 : 582} onBack={noop} onIndex={noop} />
          {page === 'mushaf-plain-full' ? <Press id="mushaf-full" /> : null}
        </Frame>
      );
    case 'mushaf-tajweed':
    case 'mushaf-plain-tajweed':
    case 'mushaf-plain-tajweed-night':
    case 'mushaf-plain-tajweed-folded':
    case 'mushaf-plain-tajweed-ayah':
    case 'mushaf-plain-tajweed-full':
    case 'mushaf-plain-tajweed-word':
    case 'mushaf-plain-tajweed-word2':
    case 'mushaf-plain-tajweed-word-night':
    case 'mushaf-plain-tajweed-pair':
    case 'mushaf-plain-tajweed-pair-munfasil':
    case 'mushaf-plain-tajweed-pair-night':
    case 'mushaf-plain-tajweed-lazim':
      // «التجويد الملوّن» (design أ): an-Naba coloured with the key under the page, by night, folded, an ayah's rules, full screen;
      // «تجويد الكلمة» (design أ, 19 Dec): the sheet of «عَمَّ» held down, with the next word added, and by night.
      return (
        <Frame tab="quran" top={false}>
          <MushafScreen page={page === 'mushaf-tajweed' ? 1 : page.startsWith('mushaf-plain-tajweed-pair') ? 2 : page === 'mushaf-plain-tajweed-lazim' ? 42 : page === 'mushaf-plain-tajweed-night' || page === 'mushaf-plain-tajweed-word-night' ? 583 : 582} onBack={noop} onIndex={noop} />
          {page === 'mushaf-plain-tajweed-ayah' ? <Press id="ayah-5672" /> : null}
          {page === 'mushaf-plain-tajweed-full' ? <Press id="mushaf-full" /> : null}
          {page === 'mushaf-plain-tajweed-word' ? <GalleryWordSheet g={5672} at={1} count={1} page={582} dark={false} /> : null}
          {page === 'mushaf-plain-tajweed-word2' ? <GalleryWordSheet g={5672} at={0} count={2} page={582} dark={false} /> : null}
          {page === 'mushaf-plain-tajweed-word-night' ? <GalleryWordSheet g={5702} at={0} count={1} page={583} dark /> : null}
          {page === 'mushaf-plain-tajweed-pair' ? <GalleryWordSheet g={10} at={0} count={1} page={2} dark={false} pair="ikhfa" /> : null}
          {page === 'mushaf-plain-tajweed-pair-munfasil' ? <GalleryWordSheet g={10} at={0} count={1} page={2} dark={false} pair="madd_munfasil" /> : null}
          {page === 'mushaf-plain-tajweed-pair-night' ? <GalleryWordSheet g={10} at={0} count={1} page={2} dark pair="ikhfa" /> : null}
          {page === 'mushaf-plain-tajweed-lazim' ? <GalleryWordSheet g={259} at={0} count={1} page={42} dark={false} word="منهم" /> : null}
        </Frame>
      );
    case 'mushaf-plain-mulk':
    case 'mushaf-plain-mulk-full':
      // Surat al-Mulk (page 562) with the default look, no frame, full screen: the store images (17 Dec).
      return (
        <Frame tab="quran" top={false}>
          <MushafScreen page={562} onBack={noop} onIndex={noop} />
          {page === 'mushaf-plain-mulk-full' ? <Press id="mushaf-full" /> : null}
        </Frame>
      );
    case 'mushaf-p78':
    case 'mushaf-p79':
    case 'mushaf-plain-p78':
    case 'mushaf-plain-p79':
      // A page with long lines in this font (78) and one with short lines (79): the size each takes.
      return (
        <Frame tab="quran" top={false}>
          <MushafScreen page={page.endsWith('78') ? 78 : 79} onBack={noop} onIndex={noop} />
        </Frame>
      );
    case 'mushaf-plain-found':
    case 'mushaf-found':
      // Opened from «اختيار آية محددة»: al-Baqara 142 (page 22) marked.
      return (
        <Frame tab="quran" top={false}>
          <MushafScreen at={148} mark onBack={noop} onIndex={noop} />
        </Frame>
      );
    case 'quran-index':
    case 'quran-recs':
    case 'quran-juz':
    case 'quran-ayah-pick':
    case 'quran-ayah-find':
    case 'quran-history':
    case 'quran-find':
    case 'quran-find-suras':
    case 'quran-find-ayat':
    case 'quran-find-page':
      return (
        <Frame tab="quran" top={false}>
          <QuranScreen onOpen={noop} />
          {page.startsWith('quran-find') ? <Press id="quran-search-open" /> : null}
          {page === 'quran-find-ayat' ? <Press id="quran-find-ayat" /> : page === 'quran-find-page' ? <Press id="quran-find-page" /> : null}
          {page === 'quran-find-suras' ? <Type id="quran-search" text="ال" after={400} /> : page === 'quran-find-ayat' ? <Type id="quran-search" text="الرحمن" after={600} /> : page === 'quran-find-page' ? <Type id="quran-search" text="٥٠" after={600} /> : null}
          {page === 'quran-ayah-pick' || page === 'quran-ayah-find' ? <Press id="quran-sura-pick-2" /> : null}
          {page === 'quran-ayah-find' ? <Type id="ayah-pick-search" text="٢٥٥" after={300} /> : null}
          {page === 'quran-juz' ? <Press id="quran-tab-juz" /> : null}
          {page === 'quran-recs' ? <Press id="quran-tab-recs" /> : null}
          {page === 'quran-history' ? <Press id="quran-history" /> : null}
        </Frame>
      );
    case 'quran-notes':
      return <Frame tab="wird"><QuranNotesScreen onOpen={noop} /></Frame>;
    case 'sources':
      return <Frame tab="wird"><SourcesScreen /></Frame>;
    // «المكتبة الإسلامية» and «المتون» (29 Dec), with the library's files served on this machine (libraryStub.ts).
    case 'library':
    case 'library-offline':
      return <Frame tab="library"><LibraryScreen onAll={noop} onBook={noop} onPlace={noop} /></Frame>;
    case 'library-search':
    case 'library-search-none':
      return <Frame tab="library"><LibraryScreen onAll={noop} onBook={noop} onPlace={noop} /><Type id="library-search" text={page === 'library-search' ? 'الوضوء' : 'زقزقة'} after={900} /></Frame>;
    case 'library-all':
      return <Frame tab="library"><AllBooksScreen subject="t" onBook={noop} /></Frame>;
    case 'library-all-mine':
      return <Frame tab="library"><AllBooksScreen mine="here" onBook={noop} /></Frame>;
    case 'library-all-none':
      return <Frame tab="library"><AllBooksScreen subject="a" onBook={noop} /><Type id="all-search" text="زقزقة" after={900} /></Frame>;
    case 'library-book':
    case 'library-book-remove':
      return <Frame tab="library"><BookScreen id={2832683} onRead={noop} onBook={noop} onAll={noop} />{page === 'library-book-remove' ? <Press id="book-remove" /> : null}</Frame>;
    case 'library-notes':
    case 'library-marks':
      return <Frame tab="library"><BookScreen id={2832683} onRead={noop} onBook={noop} onAll={noop} /><ScrollTo id="book-marks" />{<Press id={page === 'library-notes' ? 'my-notes' : 'my-marks'} />}</Frame>;
    case 'library-book-at':
      return <Frame tab="library"><BookScreen id={2832683} onRead={noop} onBook={noop} onAll={noop} /><ScrollTo id="book-marks" /></Frame>;
    case 'library-book-langs':
      return <Frame tab="library"><BookScreen id={2842429} onRead={noop} onBook={noop} onAll={noop} /><Press id="book-start" /></Frame>;
    case 'library-book-new':
    case 'library-book-coming':
      return <Frame tab="library"><BookScreen id={2813040} onRead={noop} onBook={noop} onAll={noop} />{page === 'library-book-coming' ? <Press id="book-start" /> : null}</Frame>;
    case 'library-book-reserved':
      return <Frame tab="library"><BookScreen id={2834368} onRead={noop} onBook={noop} onAll={noop} /></Frame>;
    case 'library-book-volumes':
      return <Frame tab="library"><BookScreen id={2836217} onRead={noop} onBook={noop} onAll={noop} /></Frame>;
    case 'library-book-bare':
      return <Frame tab="library"><BookScreen id={2834053} onRead={noop} onBook={noop} onAll={noop} /></Frame>;
    // Before a book is brought (30 Dec): its introduction and index in words, in pictures of its pages, or its first pages.
    case 'library-before':
    case 'library-before-whole':
      return <Frame tab="library"><BookScreen id={411360} onRead={noop} onBook={noop} onAll={noop} />{page === 'library-before-whole' ? <PressEach ids={BEFORE_ALL} /> : null}</Frame>;
    case 'library-before-prints':
    case 'library-before-large':
      return <Frame tab="library"><BookScreen id={2832023} onRead={noop} onBook={noop} onAll={noop} />{page === 'library-before-large' ? <Press id="print-123" /> : null}</Frame>;
    case 'library-before-first':
      return <Frame tab="library"><BookScreen id={697614} onRead={noop} onBook={noop} onAll={noop} /></Frame>;
    case 'library-before-bio':
      return <Frame tab="library"><BookScreen id={335007} onRead={noop} onBook={noop} onAll={noop} /></Frame>;
    case 'library-comment':
    case 'library-comment-short':
    case 'library-comment-sent':
      return (
        <Frame tab="library">
          <BookScreen id={2813040} onRead={noop} onBook={noop} onAll={noop} />
          <Press id="book-comment" />
          {page === 'library-comment-sent' ? <Type id="comment-words" text="كتاب نافع جدًا، جزاكم الله خيرًا" after={500} /> : null}
          {page !== 'library-comment' ? <PressEach ids={COMMENT_SEND} /> : null}
        </Frame>
      );
    case 'library-read-source':
    case 'library-read-to':
      return <Whole><ReaderScreen id={2836019} at={12} onOpen={noop} onMissing={noop} onBack={noop} onIndex={noop} />{page === 'library-read-to' ? <Press id="reader-to" /> : null}</Whole>;
    case 'library-read-lost':
      return <Whole><ReaderScreen id={2836019} at={20} onOpen={noop} onMissing={noop} onBack={noop} onIndex={noop} /></Whole>;
    case 'library-read':
      return <Whole><ReaderScreen id={2832683} at={9} onOpen={noop} onMissing={noop} onBack={noop} onIndex={noop} /></Whole>;
    case 'library-read-new':
      return <Whole><ReaderScreen id={2832683} at={10} onOpen={noop} onMissing={noop} onBack={noop} onIndex={noop} /></Whole>;
    case 'library-read-tap':
      return <Whole><ReaderScreen id={2836958} at={12} onOpen={noop} onMissing={noop} onBack={noop} onIndex={noop} /><TapPage id="page-12" /></Whole>;
    case 'library-read-marked':
      return <Whole><ReaderScreen id={2832683} at={9} onOpen={noop} onMissing={noop} onBack={noop} onIndex={noop} /><TapPage id="para-1" /></Whole>;
    case 'library-drawer-marks':
      return <Whole><ReaderScreen id={2832683} at={9} onOpen={noop} onMissing={noop} onBack={noop} onIndex={noop} /><LibraryDrawer visible id={2832683} onClose={noop} onRead={noop} /><Press id="drawer-tab-marks" /></Whole>;
    case 'library-book-pages':
      return <Frame tab="library"><BookScreen id={2836958} onRead={noop} onBook={noop} onAll={noop} /></Frame>;
    case 'library-read-long':
      return <Whole><ReaderScreen id={2821335} at={3} onOpen={noop} onMissing={noop} onBack={noop} onIndex={noop} /></Whole>;
    case 'library-read-found':
      return <Whole><ReaderScreen id={2832683} at={4} block={6} onOpen={noop} onMissing={noop} onBack={noop} onIndex={noop} /></Whole>;
    case 'library-read-note':
      return <Whole><ReaderScreen id={2832683} at={9} onOpen={noop} onMissing={noop} onBack={noop} onIndex={noop} /><TapPage id="para-1" /><Press id="spot-note" /></Whole>;
    case 'library-read-verse':
      return <Whole><ReaderScreen id={286768} at={2} onOpen={noop} onMissing={noop} onBack={noop} onIndex={noop} /></Whole>;
    case 'library-read-pages':
    case 'library-read-zoom':
      return <Whole><ReaderScreen id={2836958} at={12} onOpen={noop} onMissing={noop} onBack={noop} onIndex={noop} />{page === 'library-read-zoom' ? <Press id="reader-larger" /> : null}</Whole>;
    case 'library-drawer':
      return <Whole><ReaderScreen id={2832683} at={9} onOpen={noop} onMissing={noop} onBack={noop} onIndex={noop} /><LibraryDrawer visible id={2832683} onClose={noop} onRead={noop} /></Whole>;
    case 'letters':
    case 'letters-many':
    case 'letters-second':
    case 'letters-empty':
    case 'letters-offline':
      return <Frame tab="letters"><Pressed ids={page === 'letters-second' ? ['letters-day-1'] : []}><LettersScreen onOpen={noop} onAll={noop} /></Pressed></Frame>;
    case 'letters-broken':
      return <Frame tab="letters"><LettersGuard onBack={noop}><MailFault /></LettersGuard></Frame>;
    case 'letters-all':
    case 'letters-ten':
    case 'letters-end':
    case 'letters-saved':
      return <Frame tab="letters"><Pressed ids={page === 'letters-saved' ? ['letters-mine-saved'] : page === 'letters-ten' ? ['letters-more'] : []}><AllLettersScreen onOpen={noop} /></Pressed></Frame>;
    case 'letter':
    case 'letter-end':
    case 'letter-words':
    case 'letter-large':
    case 'letter-video':
    case 'letter-share':
    case 'letter-share-text':
    case 'letter-share-1':
    case 'letter-share-2':
    case 'letter-share-3':
    case 'letter-share-4':
    case 'letter-share-5':
      return <Frame tab="letters" top={false}><Pressed ids={page === 'letter-words' ? ['letter-word-1'] : page === 'letter-large' ? ['letter-larger', 'letter-larger', 'letter-save'] : []}><LetterScreen id={40} onBack={noop} /></Pressed>{page === 'letter-end' || page === 'letter-words' ? <ScrollTo id="letter-share-end" /> : null}{page.startsWith('letter-share') ? <ShareLetter letter={LETTERS_DEMO.letters[0]} first={page === 'letter-share-text' ? undefined : Number(page.slice(13) || 0)} onClose={noop} /> : null}</Frame>;
    case 'clips':
    case 'clips-sheet':
    case 'clips-time':
    case 'clips-custom':
    case 'clips-ask':
    case 'clips-set':
    case 'clips-azkar':
    case 'clips-offline':
    case 'clips-playing':
    case 'clips-loading':
    case 'clips-failed':
    case 'clips-part':
    case 'clips-none':
    case 'clips-remove':
    case 'clips-menu':
    case 'clips-menu-fiqh':
    case 'clips-lib':
    case 'clips-item':
    case 'clips-marks':
      return <Frame tab="clips"><ClipsScreen at={CLIPS_AT[page]} menu={page.startsWith('clips-menu')} /><PressEach ids={CLIP_STEPS[page] ?? NO_STEPS} /></Frame>;
    case 'about':
      return <Frame tab="home"><AboutScreen onOpenHadith={noop} onSources={noop} /></Frame>;
    case 'settings':
    case 'settings-end':
    case 'settings-tools':
    case 'settings-azkar':
    case 'settings-widget':
    case 'settings-adhan':
    case 'settings-fajr':
    case 'settings-fajr-sheet':
    case 'settings-prayers':
    case 'settings-silence':
    case 'settings-next':
    case 'settings-sound':
    case 'settings-prealarm-clips':
    case 'settings-prealarm':
    case 'settings-prealarm-custom':
    case 'settings-prayer-adhan':
    case 'settings-iqama':
    case 'settings-iqama-sheet':
    case 'settings-iqama-other':
      return (
        <Frame tab="home">
          <SettingsScreen
            onRequestLocation={async () => null}
            onPreviewAdhan={asyncNoop}
            onStopPreview={asyncNoop}
            adhanCheck={{
              // Every problem at once, to check the card's layout in every language.
              run: async () => ({
                notifications: page !== 'settings-adhan',
                exact: page !== 'settings-adhan',
                channel: { id: 'adhan', ok: page !== 'settings-adhan' },
                battery: page !== 'settings-adhan',
                next: { at: new Date(2026, 10, 28, 14, 43), prayer: 'asr', scheduled: page !== 'settings-adhan' },
                allSilent: false,
              }),
              test: async () => true,
              open: noop,
              allowExact: async () => true,
            }}
            testTools={page === 'settings-tools' || page === 'settings-end' ? { reminder: asyncNoop, quiz: asyncNoop, nudge: asyncNoop } : undefined}
          />
          {page === 'settings-end' ? <ScrollTo id="privacy-policy" /> : null}
          {page === 'settings-azkar' ? <ScrollTo id="reminder-m" /> : null}
          {page === 'settings-widget' ? <ScrollTo id="widget-theme" /> : null}
          {page === 'settings-fajr' ? <ScrollTo id="fajr-adhans-line" /> : null}
          {page === 'settings-fajr-sheet' ? <><Press id="adhan-settings-fajr" /><ScrollTo id="prayer-adhan-fajr-line" /></> : null}
          {page === 'settings-adhan' ? <Press id="adhan-check-head" /> : null}
          {page === 'settings-adhan' ? <ScrollTo id="adhan-check" /> : null}
          {page === 'settings-tools' ? <ScrollTo id="test-tools" /> : null}
          {page === 'settings-prayers' ? <ScrollTo id="adhan-settings-fajr" /> : null}
          {page === 'settings-silence' ? <ScrollTo id="silence-on" /> : null}
          {page === 'settings-next' ? <ScrollTo id="next-prayer-note-on" /> : null}
          {page === 'settings-sound' ? <ScrollTo id="muezzin-mulla" /> : null}
          {page.startsWith('settings-prealarm') ? <Press id="pre-alarm-asr" /> : null}
          {page === 'settings-prealarm-custom' ? <Press id="pre-alarm-minutes-custom" /> : null}
          {page === 'settings-prealarm-clips' ? <Press id="pre-alarm-sound-suggested" /> : null}
          {/* «الإقامة» (27 Dec): the rows, a prayer with a step, and one with a number he wrote (Friday's line too). */}
          {page === 'settings-iqama' ? <ScrollTo id="adhan-settings-fajr" /> : null}
          {page === 'settings-iqama-sheet' ? <Press id="adhan-settings-dhuhr" /> : null}
          {page === 'settings-iqama-other' ? <Press id="adhan-settings-isha" /> : null}
          {page === 'settings-prayer-adhan' ? <Press id="adhan-settings-maghrib" /> : null}
        </Frame>
      );
    case 'places':
      return (
        <Frame tab="home">
          <SettingsScreen onRequestLocation={async () => null} onPreviewAdhan={asyncNoop} onStopPreview={asyncNoop} />
          <Press id="choose-place" />
        </Frame>
      );
    case 'misbaha-edit':
      return (
        <Frame tab="misbaha">
          <MisbahaScreen initialView="list" load={async () => misbaha} save={asyncNoop} />
          <Press id="misbaha-edit-t2" />
        </Frame>
      );
    case 'methods':
      return (
        <Frame tab="home">
          <SettingsScreen onRequestLocation={async () => null} onPreviewAdhan={asyncNoop} onStopPreview={asyncNoop} />
          <Press id="method" />
        </Frame>
      );
    case 'counts':
    case 'counts-preview':
      return (
        <>
          <CountsEditor visible onClose={noop} />
          {page === 'counts-preview' ? <Press id="count-title-z09" /> : null}
        </>
      );
    case 'home-quran':
    case 'home-books':
    case 'home-now':
    case 'home-iqama':
    case 'home-times':
    case 'home-tasmee':
      // The home tiles (design أ, 15 Dec): the Quran group, and the books with the prayer times under them.
      return (
        <Frame tab="home">
          <HomeScreen weather={galleryWeather} onOpenTalib={noop} onOpenAzkar={noop} onOpenSection={noop} onOpenWird={noop} onOpenQuran={noop} />
          {page === 'home-tasmee' || page === 'home-iqama' ? null : <ScrollTo id={page === 'home-quran' ? 'home-sec-quran' : page === 'home-now' ? 'home-sec-now' : page === 'home-times' ? 'home-sec-times' : 'home-sec-books'} />}
        </Frame>
      );
    case 'hadith-loading':
      return <Frame tab="hadith"><LoadingMark icon="hadith" color="#2563EB" /></Frame>;
    // «الإعلانات والزينة» (Mohamed, 1 Jan): the celebration stopped in the middle of its fireworks.
    case 'celebration':
      (window as { __sky?: number }).__sky = Number(new URLSearchParams(window.location.search).get('sky')) || 2.75;
      return (
        <View style={{ flex: 1 }}>
          <Frame tab="home"><HomeScreen weather={galleryWeather} onOpenTalib={noop} onOpenAzkar={noop} onOpenSection={noop} onOpenWird={noop} onOpenQuran={noop} /></Frame>
          <Celebration decor={DEFAULT_NOTICES.decor} label="" onDone={noop} />
        </View>
      );
    case 'home-words':
    case 'home-words-glow':
    case 'home-stage':
    case 'home-stage-line':
      return <Frame tab="home"><HomeScreen weather={galleryWeather} onOpenTalib={noop} onOpenAzkar={noop} onOpenSection={noop} onOpenWird={noop} onOpenQuran={noop} /></Frame>;
    case 'home-loading':
      // The home page's heavy sections while they come in (20 Dec): the shield placeholder in their place.
      return (
        <Frame tab="home">
          <View style={{ padding: 20, gap: 16 }}>
            <Loading height={176} testID="home-loading-cards" />
            <Loading height={260} testID="home-loading-now" />
            <Loading height={230} testID="home-loading-quran" />
          </View>
        </Frame>
      );
    // The walk as it runs, in the whole app (tour.mjs goes through it).
    case 'tour':
      return <><AppShell onRequestLocation={async () => null} onPreviewAdhan={noop} onStopPreview={noop} /></>;
    default:
      if (page.startsWith('letters-scene-')) return <Frame tab="letters"><LettersScreen onOpen={noop} onAll={noop} /></Frame>;
      return <Frame tab="home"><HomeScreen weather={galleryWeather} onOpenTalib={noop} onOpenAzkar={noop} onOpenSection={noop} onOpenWird={noop} onOpenQuran={noop} /></Frame>;
  }
}


/**
 * The phone's own bars, as an Android phone with three-button navigation draws them: the status
 * bar on top and the navigation bar at the bottom. Screens get them as safe-area insets, exactly
 * like on the device, and the audit fails anything of the app's drawn under them.
 */
const SYSTEM_BARS = { top: 28, bottom: 48, left: 0, right: 0 };
function SystemBars() {
  // Fixed and on top of everything, sheets included, like the phone's own bars.
  const bar = { position: 'fixed' as 'absolute', left: 0, right: 0, zIndex: 100000, backgroundColor: 'rgba(60,60,60,0.55)', pointerEvents: 'none' as const };
  return (
    <>
      <View testID="system-status-bar" style={[bar, { top: 0, height: SYSTEM_BARS.top }]} />
      <View testID="system-nav-bar" style={[bar, { bottom: 0, height: SYSTEM_BARS.bottom }]} />
    </>
  );
}

function Root() {
  const [a] = useAmiri({ Amiri_400Regular, Amiri_700Bold });
  const [p] = usePlex({ IBMPlexSansArabic_400Regular, IBMPlexSansArabic_500Medium, IBMPlexSansArabic_600SemiBold, IBMPlexSansArabic_700Bold });
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const [m] = useAmiri({ KFGQPCHafs: require('../../assets/fonts/KFGQPC-Hafs-V30.ttf'), 'KFGQPC-warsh': require('../quran/riwayat/warsh/KFGQPC Warsh V30.ttf') });
  const [n] = useAmiri({ NotoNastaliqUrdu_400Regular });
  if (!a || !p || !m || !n) return null;
  // On an iPhone simulator (scripts/ios/gallery.js) the insets are the phone's own.
  if (Platform.OS !== 'web') {
    return (
      <SafeAreaProvider initialMetrics={initialWindowMetrics}>
        <AppProvider services={services} clock={() => (page === 'app-live' ? new Date() : NOW)}>
          <Page />
        </AppProvider>
      </SafeAreaProvider>
    );
  }
  return (
    // The insets are given directly (a provider would measure the browser's, which are zero).
    <SafeAreaFrameContext.Provider value={{ x: 0, y: 0, width: window.innerWidth, height: window.innerHeight }}>
      <SafeAreaInsetsContext.Provider value={SYSTEM_BARS}>
        <AppProvider services={services} clock={() => (page === 'app-live' ? new Date() : NOW)}>
          <Page />
        </AppProvider>
        <SystemBars />
      </SafeAreaInsetsContext.Provider>
    </SafeAreaFrameContext.Provider>
  );
}
// The gallery shoots complete pages (src/ui/deferred.tsx), except «home-loading», which shows the placeholders.
// «بريد درع المسلم»: the articles as the site gives them.
if (page.startsWith('home-stage')) {
  // «الإعلان المتحرك»: he comes in, or has come and the line is up.
  globalThis.localStorage?.setItem('decor.v1', JSON.stringify({ ...DEFAULT_NOTICES, stage: { on: true, who: 'all', source: 'letter', bell: true, mail: true, spread: true, line: true, walk: 'usual', pace: 'usual', times: 'daily', when: 'always' } }));
  globalThis.localStorage?.setItem('decor.staged', page === 'home-stage-line' ? `${dateKey(NOW)}|l:${LETTERS_DEMO.letters[0]!.id}` : '');
  void decorStore.refresh();
}
if (page.startsWith('letter') || page === 'home' || page.startsWith('home-stage')) {
  const real = globalThis.fetch;
  if (page === 'letters-saved' || page === 'letter-large') globalThis.localStorage?.setItem('letters.v1', JSON.stringify({ saved: LETTERS_DEMO.letters.slice(1, 3) }));
  globalThis.fetch = (async (u: string, o?: RequestInit) => {
    if (!String(u).includes('/api/letters')) return real(u, o);
    if (page === 'letters-offline') throw new Error('off');
    if (page === 'letters-ten' && String(u).includes('before')) return new Promise(() => undefined);
    if (o?.method === 'POST') return new Response(JSON.stringify(String(u).endsWith('/word') ? { words: [21, 36, 9, 4] } : { opens: 1285, avg: 104 }));
    return new Response(JSON.stringify(page === 'letters-empty' ? { letters: [], more: false, coming: [] } : { ...LETTERS_DEMO, more: page !== 'letters-end' }));
  }) as typeof fetch;
  void lettersStore.refresh(true, '');
}
// «مختارات صوتية»: a list as the site gives it, for the pages that show it.
if (page.startsWith('clips') || page === 'settings-prealarm-clips') {
  const list = [
    { id: 'yusuf', name: 'سورة يوسف، من أولها', about: 'محمد صديق المنشاوي', secs: 2300, likes: 128, type: 'audio/mpeg', group: 'minshawi', wave: '3568abdeeffffedca975324689bcdeffffedcb986423579acdeffffeedba8653' },
    { id: 'eid1', name: 'تكبيرات العيد', about: 'تكبير جماعي من الحرم المكي، يصلح منبّهًا لصباح يوم العيد', secs: 42, likes: 1204, type: 'audio/mpeg', group: 'takbir' },
    { id: 'ibt', name: 'مولاي إني ببابك', about: 'ابتهال', secs: 4351, likes: 0, type: 'audio/mpeg', group: 'ibtihal', wave: '3568abdeeffffedca975324689bcdeffffedcb986423579acdeffffeedba8653' },
    { id: 'jamanahum', name: 'فكيف إذا جمعناهم', about: 'تلاوة من سورة آل عمران، الآيتان ٢٥ و٢٦', secs: 68, likes: 36, type: 'audio/mpeg', group: 'quran', wave: ALERT_SOUNDS[0].wave },
  ];
  const groups = [{ id: 'minshawi', name: 'منشاويات', lib: 'q' }, { id: 'quran', name: 'مقاطع قرآنية', lib: 'q' }, { id: 'ibtihal', name: 'ابتهالات', lib: 'i' }, { id: 'takbir', name: 'تكبيرات', lib: 'q' }];
  const now = { playing: 'playing', loading: 'loading', failed: 'failed' } as const;
  const how = now[page.slice(6) as keyof typeof now];
  if (how) showClip({ state: how, at: how === 'loading' ? 0 : 874, length: 2300, track: { id: 'yusuf', source: '', title: list[0].name, artist: '', secs: 2300 } });
  // One he stopped in the middle of.
  globalThis.localStorage?.setItem('clips.places.v1', JSON.stringify({ [list[2].id]: 1740 }));
  globalThis.localStorage?.setItem('clips.liked.v1', JSON.stringify({ reader: 'a1b2c3d4e5f6a7b8', mine: ['ibt'] }));
  globalThis.localStorage?.setItem('clips.list.v1', JSON.stringify(page === 'clips-none' ? [] : { groups, clips: list }));
  const real = globalThis.fetch;
  void clipMarks.add({ at: 754, clip: { ...list[0], type: 'audio/mpeg' }, color: '#0F5A43' });
  void clipMarks.add({ at: 2110, clip: { ...list[0], type: 'audio/mpeg' }, color: '#0F5A43' });
  globalThis.fetch = (async (u: string, o?: RequestInit) => (String(u).endsWith('/v1/clips') ? (page === 'clips-offline' ? Promise.reject(new Error('off')) : new Response(JSON.stringify(page === 'clips-none' ? { clips: [] } : { groups, clips: list }))) : String(u).includes('/muslim-shield/audio/') ? (page === 'clips-offline' || page === 'clips-none' ? Promise.reject(new Error('off')) : new Response(JSON.stringify(AUDIO_DEMO[String(u).split('/audio/')[1]!.replace('.json', '') as keyof typeof AUDIO_DEMO] ?? null))) : real(u, o))) as typeof fetch;
}
(globalThis as { __NO_DEFER__?: boolean }).__NO_DEFER__ = page !== 'app-perf';
registerRootComponent(Root);
