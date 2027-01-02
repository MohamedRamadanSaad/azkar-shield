/**
 * The page for the current route, but the tab pages that stay built (KeptTabs): AppShell's screen switch, with what each page opens wired to the
 * shell's navigation. The shell keeps the header, the tab bar, the sheets and the page transition.
 */
import type { Dispatch, ReactNode, SetStateAction } from 'react';
import { riyadhPage, riyadhReady } from '../../data/riyadhLoad';
import type { DeviceLocation, Lang, MuezzinId, SessionKind } from '../../domain/types';
import { describe } from '../../domain/wird';
import { dateKey } from '../../domain/sessions';
import type { HeadingSource } from '../../services/heading';
import type { TiltSource } from '../../services/tilt';
import { useApp } from '../../state/AppState';
import type { Route } from '../routes';
import { HADITH_ROUTES, isRiyadh, isTalib } from '../routes';
import { BookScreen } from '../library/BookScreen';
import { LibraryDrawer } from '../library/LibraryDrawer';
import { AllBooksScreen, LibraryScreen } from '../library/LibraryScreens';
import { ReaderScreen } from '../library/ReaderScreen';
import { SECTION_COLORS } from '../components/ColorTile';
import type { IconName } from '../components/Icon';
import { hadithData, hadithReady } from '../hadithData';
import { Heavy, useLoaded } from '../heavy';
import { RiyadhDrawer } from '../components/RiyadhDrawer';
import { AzkarScreen } from '../screens/AzkarScreen';
import { CalendarScreen } from '../screens/CalendarScreen';
import { HadithCategoryScreen } from '../screens/HadithCategoryScreen';
import { NawawiScreen } from '../screens/NawawiScreen';
import { TalibCert, TalibPopup, TalibQuiz, TalibReview, TalibScreen, TalibSetup, TalibStudy, TalibTest } from '../screens/TalibScreen';
import { TalibPrograms } from '../screens/TalibPrograms';
import { HadithReaderScreen } from '../screens/HadithReaderScreen';
import { HadithScreen } from '../screens/HadithScreen';
import { AcademyScreen } from '../academy/AcademyScreen';
import { KunuzScreen, KunuzSectionScreen } from '../screens/KunuzScreen';
import { HisnChapterScreen } from '../screens/HisnChapterScreen';
import { QiblaScreen } from '../screens/QiblaScreen';
import { QuranNotesScreen } from '../screens/QuranNotesScreen';
import { MushafScreen } from '../screens/MushafScreen';
import { SourcesScreen } from '../screens/SourcesScreen';
import { AboutScreen } from '../screens/AboutScreen';
import { RiyadhChapterScreen } from '../screens/RiyadhChapterScreen';
import { RiyadhBookScreen, RiyadhScreen } from '../screens/RiyadhScreen';
import { WirdScreen } from '../screens/WirdScreen';
import { WirdSetupScreen } from '../screens/WirdSetupScreen';
import { ClipsScreen } from '../screens/ClipsScreen';
import { LetterScreen } from '../letters/LetterScreen';
import { LettersGuard } from '../letters/LettersGuard';
import { AllLettersScreen, LettersScreen } from '../letters/LettersScreens';
import { SettingsScreen, type ExactAlarmControl } from '../screens/SettingsScreen';
import { SleepScreen } from '../screens/SleepScreen';
import { StatsScreen } from '../screens/StatsScreen';

export interface RouteViewProps {
  route: Route;
  /** Opens a page and closes «المزيد». */
  go: (r: Route) => void;
  /** Opens a page, keeping «المزيد» as it is. */
  setRoute: (r: Route) => void;
  /** Leaves a finished page (a lesson, a test, a quiz) without keeping it for the back button. */
  finishTo: (r: Route) => void;
  /** One step back, as the phone's back button. */
  goBackOne: () => void;
  /** The academies' first page, with nothing of the finished flow behind it. */
  academyHome: () => void;
  openAzkar: (kind: SessionKind, essential?: boolean, at?: number) => void;
  /** The adhan screen is up: the Talib popup waits. */
  adhanShown: boolean;
  /** The open book's index from the side: رياض الصالحين's, or a book's of the library. */
  riyadhMenu: boolean;
  setRiyadhMenu: (open: boolean) => void;
  /** «المهملات» of «برامجي», opened from the bin at the top. */
  talibTrash: boolean;
  setTalibTrash: Dispatch<SetStateAction<boolean>>;
  setFullScreen: (full: boolean) => void;
  onRequestLocation: () => Promise<DeviceLocation | null>;
  onPreviewAdhan: (id: MuezzinId, name: string, onEnd: () => void) => void;
  onStopPreview: () => void;
  exactAlarms?: ExactAlarmControl;
  heading?: HeadingSource;
  tilt?: TiltSource;
}

/** The pages of large data, and what each reads: its mark shows first, so a tap answers at once (Mohamed, 27 Dec). */
export function heavyOf(route: Route, lang: Lang): { icon: IconName; color: string; ready: () => boolean; load: () => void } | null {
  const hadith = { ready: () => hadithReady(lang), load: () => void hadithData(lang) };
  if (HADITH_ROUTES.includes(route.name)) return { icon: 'hadith', color: SECTION_COLORS.hadith, ...hadith };
  if (isTalib(route) && route.name !== 'talibPrograms') return { icon: 'teacher', color: SECTION_COLORS.talib, ...hadith };
  if (route.name === 'riyadhChapter') {
    const text = lang === 'ar' || lang === 'ur' ? 'ar' : 'en';
    return {
      icon: 'riyadh',
      color: SECTION_COLORS.riyadh,
      ready: () => riyadhReady('ar') && riyadhReady(text) && (lang !== 'ur' || hadithReady(lang)),
      load: () => {
        riyadhPage(route.page, 'ar');
        riyadhPage(route.page, text);
        if (lang === 'ur') hadithData(lang);
      },
    };
  }
  return null;
}

/** Shown once its data is read, after the home page has settled. */
function Later({ ready, load, children }: { ready: () => boolean; load: () => void; children: ReactNode }) {
  return useLoaded(ready, load, 2500, true) ? <>{children}</> : null;
}

export function RouteView(props: RouteViewProps) {
  const lang = useApp().settings.language;
  const heavy = heavyOf(props.route, lang);
  return heavy ? <Heavy {...heavy}><Pages {...props} /></Heavy> : <Pages {...props} />;
}

function Pages(props: RouteViewProps) {
  const { route, go, setRoute, finishTo, goBackOne, academyHome, openAzkar, adhanShown, riyadhMenu, setRiyadhMenu, talibTrash, setTalibTrash, setFullScreen, onRequestLocation, onPreviewAdhan, onStopPreview, exactAlarms, heading, tilt } = props;
  const { settings, now } = useApp();
  const lang = settings.language;
  return (
    <>
      {route.name === 'azkar' && (
        <AzkarScreen
          key={`${route.kind}-${route.essential ? 'e' : 'a'}-${route.at ?? ''}`}
          initialKind={route.kind}
          initialEssential={route.essential}
          initialAt={route.at}
        />
      )}
      {route.name === 'sleep' && <SleepScreen onBack={goBackOne} />}
      {route.name === 'hisnChapter' && <HisnChapterScreen key={route.id} id={route.id} onOpen={(id) => go({ name: 'hisnChapter', id })} />}
      {route.name === 'riyadh' && <RiyadhScreen onOpen={(page, hadith, y) => go({ name: 'riyadhChapter', page, hadith, y })} onBook={(book) => go({ name: 'riyadhBook', book })} onMenu={() => setRiyadhMenu(true)} />}
      {route.name === 'home' && settings.talib.on && settings.talib.popupDay !== dateKey(now) && !adhanShown ? (
        <Later ready={() => hadithReady(lang)} load={() => void hadithData(lang)}>
          <TalibPopup onStart={(mode) => go({ name: 'talibStudy', mode, back: { name: 'talib', back: { name: 'home' } } })} />
        </Later>
      ) : null}
      <RiyadhDrawer
        visible={riyadhMenu && isRiyadh(route)}
        onClose={() => setRiyadhMenu(false)}
        page={route.name === 'riyadhChapter' ? route.page : undefined}
        book={route.name === 'riyadhBook' ? route.book : undefined}
        onOpen={(page) => go({ name: 'riyadhChapter', page })}
      />
      {route.name === 'riyadhBook' && <RiyadhBookScreen book={route.book} onOpen={(page) => go({ name: 'riyadhChapter', page })} />}
      {route.name === 'riyadhChapter' && <RiyadhChapterScreen key={route.page} page={route.page} hadith={route.hadith} y={route.y} onOpen={(page) => go({ name: 'riyadhChapter', page })} />}
      {route.name === 'library' && (
        <LibraryScreen
          onAll={(ask) => go({ name: 'libraryAll', ...ask, back: route })}
          onBook={(id) => go({ name: 'libraryBook', id, back: route })}
          onPlace={(id, at, block) => go({ name: 'libraryRead', id, at, block, back: { name: 'libraryBook', id, back: route } })}
        />
      )}
      {route.name === 'libraryAll' && (
        <AllBooksScreen key={`${route.subject ?? ''}${route.by ?? ''}${route.mine ?? ''}`} subject={route.subject} by={route.by} mine={route.mine} onBook={(id) => go({ name: 'libraryBook', id, back: route })} />
      )}
      {route.name === 'libraryBook' && (
        <BookScreen
          key={route.id}
          id={route.id}
          onRead={(at, block, y) => go({ name: 'libraryRead', id: route.id, at, block, y, back: route })}
          onBook={(id) => go({ name: 'libraryBook', id, back: route })}
          onAll={(ask) => go({ name: 'libraryAll', ...ask, back: route })}
        />
      )}
      {route.name === 'libraryRead' && (
        <ReaderScreen
          key={`${route.id}-${route.at}-${route.block ?? ''}-${route.y ?? ''}-${route.n ?? ''}`}
          id={route.id}
          at={route.at}
          block={route.block}
          y={route.y}
          // From chapter to chapter is one page to the back button: it leaves the reading, not to the chapter before.
          onOpen={(at) => finishTo({ name: 'libraryRead', id: route.id, at, back: route.back })}
          onBack={goBackOne}
          onIndex={() => setRiyadhMenu(true)}
          onMissing={() => finishTo(route.back)}
        />
      )}
      {route.name === 'libraryRead' ? (
        <LibraryDrawer visible={riyadhMenu} onClose={() => setRiyadhMenu(false)} id={route.id} onRead={(at, block, y) => finishTo({ name: 'libraryRead', id: route.id, at, block, y, n: Date.now(), back: route.back })} />
      ) : null}
      {route.name === 'academy' && (
        <AcademyScreen
          view={route.view}
          nav={{
            go: (view) => go({ name: 'academy', view, back: route }),
            back: () => setRoute(route.back),
            home: academyHome,
            openMushaf: (g) => go({ name: 'mushaf', at: g, mark: true, back: route }),
            openBook: (id, at) => go({ name: 'libraryRead', id, at, back: route }),
            openAzkar: (kind) => openAzkar(kind),
          }}
        />
      )}
      {route.name === 'kunuz' && <KunuzScreen onOpen={(id) => go({ name: 'kunuzSection', id })} />}
      {route.name === 'kunuzSection' && <KunuzSectionScreen key={route.id} id={route.id} />}
      {route.name === 'hadith' && (
        <HadithScreen
          onOpenCategory={(id) => go({ name: 'hadithCat', id, back: route })}
          onOpenHadith={(id, list) => go({ name: 'hadithRead', id, list, back: route })}
          onOpenNawawi={() => go({ name: 'nawawi', back: route })}
        />
      )}
      {route.name === 'talib' && (
        <TalibScreen
          onStudy={(mode, ids) => go({ name: 'talibStudy', mode, ids, back: route })}
          onReview={() => go({ name: 'talibReview', back: route })}
          onCert={(stage) => go({ name: 'talibCert', stage, back: route })}
          onSetup={() => go({ name: 'talibSetup', back: route })}
        />
      )}
      {route.name === 'talibSetup' && <TalibSetup editing onDone={() => finishTo(route.back)} />}
      {route.name === 'talibPrograms' && (
        <TalibPrograms
          onOpen={() => go({ name: 'talib', back: route })}
          onNew={() => go({ name: 'talib', back: route })}
          trashOpen={talibTrash}
          onCloseTrash={() => setTalibTrash(false)}
        />
      )}
      {route.name === 'talibStudy' && <TalibStudy mode={route.mode} ids={route.ids} onDone={() => finishTo(route.back)} />}
      {route.name === 'talibTest' && <TalibTest onCert={(stage) => finishTo({ name: 'talibCert', stage, back: route.back })} onDone={() => finishTo(route.back)} />}
      {/* The test's own way back is the programme's page: its review is behind it. */}
      {route.name === 'talibReview' && <TalibReview onTest={() => setRoute({ name: 'talibTest', back: route.back })} />}
      {route.name === 'talibCert' && <TalibCert stage={route.stage} />}
      {route.name === 'talibQuiz' && <TalibQuiz pick={route.pick} onRoad={() => finishTo({ name: 'talib', back: { name: 'home' } })} />}
      {route.name === 'nawawi' && <NawawiScreen onOpenHadith={(id, list) => go({ name: 'hadithRead', id, list, back: route })} />}
      {route.name === 'hadithCat' && (
        <HadithCategoryScreen
          key={route.id}
          id={route.id}
          onOpenCategory={(id) => go({ name: 'hadithCat', id, back: route })}
          onOpenHadith={(id, list) => go({ name: 'hadithRead', id, list, back: route })}
        />
      )}
      {route.name === 'hadithRead' && (
        // Previous and next replace the page, so back still returns to the list.
        <HadithReaderScreen id={route.id} list={route.list} onOpen={(id, list) => setRoute({ name: 'hadithRead', id, list, back: route.back })} />
      )}
      {route.name === 'stats' && <StatsScreen />}
      {route.name === 'qibla' && <QiblaScreen heading={heading} tilt={tilt} onRequestLocation={onRequestLocation} />}
      {route.name === 'calendar' && <CalendarScreen key={route.lead ?? 'tab'} initialLead={route.lead} openToday={!!route.lead} />}
      {route.name === 'wird' && (
        <WirdScreen
          onRead={(portion, at) => {
            const plan = settings.wird.plan;
            if (!plan || !portion) return;
            go({ name: 'mushaf', portion, at: at ?? describe(plan.startAyah, portion).ayahs[0], back: { name: 'wird' } });
          }}
          onSetup={() => go({ name: 'wirdSetup' })}
          onNotes={() => go({ name: 'quranNotes' })}
          onSources={() => go({ name: 'sources', back: { name: 'wird' } })}
        />
      )}
      {route.name === 'wirdSetup' && <WirdSetupScreen onStarted={() => setRoute({ name: 'wird' })} />}
      {route.name === 'mushaf' && (
        <MushafScreen
          key={`${route.page ?? ''}-${route.at ?? ''}-${route.recite?.id ?? ''}-${route.listen ? 'l' : ''}-${route.tasmee ?? ''}`}
          page={route.page}
          at={route.at}
          mark={route.mark}
          portion={route.portion}
          recite={route.recite}
          listen={route.listen}
          tasmee={route.tasmee}
          onFull={setFullScreen}
          onBack={() => setRoute(route.back)}
          onIndex={route.portion ? undefined : () => setRoute({ name: 'quran' })}
        />
      )}
      {route.name === 'quranNotes' && <QuranNotesScreen onOpen={(at) => go({ name: 'mushaf', at, back: { name: 'quranNotes' } })} />}
      {route.name === 'sources' && <SourcesScreen />}
      {route.name === 'about' && (
        <AboutScreen
          onOpenHadith={(id) => go({ name: 'hadithRead', id, list: [id], back: { name: 'about' } })}
          onSources={() => go({ name: 'sources', back: { name: 'about' } })}
        />
      )}
      {route.name === 'clips' && <ClipsScreen show={route.show} at={route.at} menu={riyadhMenu} onMenuClose={() => setRiyadhMenu(false)} onTag={(at) => finishTo({ name: 'clips', at })} onItem={(at) => go({ name: 'clips', at })} onShow={(at) => finishTo({ name: 'clips', show: Date.now(), at: at ?? route.at })} />}
      {/* The mail is kept apart: a fault in one of its pages stays in that page (Mohamed, 31 Dec). */}
      {route.name === 'letters' && (
        <LettersGuard key="letters" onBack={goBackOne}>
          <LettersScreen onOpen={(id) => go({ name: 'letter', id, back: route })} onAll={() => go({ name: 'lettersAll' })} />
        </LettersGuard>
      )}
      {route.name === 'lettersAll' && (
        <LettersGuard key="lettersAll" onBack={goBackOne}>
          <AllLettersScreen onOpen={(id) => go({ name: 'letter', id, back: route })} />
        </LettersGuard>
      )}
      {route.name === 'letter' && (
        <LettersGuard key={`letter-${route.id}`} onBack={goBackOne}>
          <LetterScreen key={route.id} id={route.id} onBack={goBackOne} />
        </LettersGuard>
      )}
      {route.name === 'settings' && (
        <SettingsScreen onRequestLocation={onRequestLocation} onPreviewAdhan={onPreviewAdhan} onStopPreview={onStopPreview} exactAlarms={exactAlarms} />
      )}
    </>
  );
}
