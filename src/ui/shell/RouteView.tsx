/**
 * The page for the current route: AppShell's screen switch, with what each page opens wired to the
 * shell's navigation. The shell keeps the header, the tab bar, the sheets and the page transition.
 */
import type { Dispatch, SetStateAction } from 'react';
import type { DeviceLocation, MuezzinId, SessionKind } from '../../domain/types';
import { describe } from '../../domain/wird';
import { dateKey } from '../../domain/sessions';
import type { HeadingSource } from '../../services/heading';
import type { TiltSource } from '../../services/tilt';
import { openUpdate } from '../../services/appUpdate';
import { useApp } from '../../state/AppState';
import type { Route } from '../routes';
import { isRiyadh } from '../routes';
import { RiyadhDrawer } from '../components/RiyadhDrawer';
import { AzkarScreen } from '../screens/AzkarScreen';
import { CalendarScreen } from '../screens/CalendarScreen';
import { HadithCategoryScreen } from '../screens/HadithCategoryScreen';
import { NawawiScreen } from '../screens/NawawiScreen';
import { TalibCert, TalibFree, TalibPopup, TalibQuiz, TalibScreen, TalibSetup, TalibStudy, TalibTest } from '../screens/TalibScreen';
import { TalibPrograms } from '../screens/TalibPrograms';
import { HadithReaderScreen } from '../screens/HadithReaderScreen';
import { HadithScreen } from '../screens/HadithScreen';
import { AcademyScreen } from '../academy/AcademyScreen';
import { KunuzScreen, KunuzSectionScreen } from '../screens/KunuzScreen';
import { HisnChapterScreen } from '../screens/HisnChapterScreen';
import { HisnScreen } from '../screens/HisnScreen';
import { HomeScreen } from '../screens/HomeScreen';
import { QiblaScreen } from '../screens/QiblaScreen';
import { QuranNotesScreen } from '../screens/QuranNotesScreen';
import { MushafScreen } from '../screens/MushafScreen';
import { QuranScreen } from '../screens/QuranScreen';
import { SourcesScreen } from '../screens/SourcesScreen';
import { AboutScreen } from '../screens/AboutScreen';
import { RiyadhChapterScreen } from '../screens/RiyadhChapterScreen';
import { RiyadhBookScreen, RiyadhScreen } from '../screens/RiyadhScreen';
import { WirdScreen } from '../screens/WirdScreen';
import { WirdSetupScreen } from '../screens/WirdSetupScreen';
import { SettingsScreen, type ExactAlarmControl } from '../screens/SettingsScreen';
import { MisbahaScreen } from '../screens/MisbahaScreen';
import { StatsScreen } from '../screens/StatsScreen';

export interface RouteViewProps {
  route: Route;
  /** Opens a page and closes «المزيد». */
  go: (r: Route) => void;
  /** Opens a page, keeping «المزيد» as it is. */
  setRoute: (r: Route) => void;
  /** Leaves a finished page (a lesson, a test, a quiz) without keeping it for the back button. */
  finishTo: (r: Route) => void;
  /** The academies' first page, with nothing of the finished flow behind it. */
  academyHome: () => void;
  openAzkar: (kind: SessionKind, essential?: boolean, at?: number) => void;
  openTalib: () => void;
  showUpdate: boolean;
  storeBuild: number;
  /** The adhan screen is up: the Talib popup waits. */
  adhanShown: boolean;
  riyadhMenu: boolean;
  setRiyadhMenu: (open: boolean) => void;
  misbahaOptions: boolean;
  setMisbahaOptions: Dispatch<SetStateAction<boolean>>;
  /** «المهملات» of «برامجي», opened from the bin at the top. */
  talibTrash: boolean;
  setTalibTrash: Dispatch<SetStateAction<boolean>>;
  setFullScreen: (full: boolean) => void;
  /** «جديد» seen: the badge goes. */
  markSeen: (key: 'wird' | 'riyadh') => void;
  onRequestLocation: () => Promise<DeviceLocation | null>;
  onPreviewAdhan: (id: MuezzinId) => void;
  onStopPreview: () => void;
  exactAlarms?: ExactAlarmControl;
  heading?: HeadingSource;
  tilt?: TiltSource;
}

export function RouteView(props: RouteViewProps) {
  const { route, go, setRoute, finishTo, academyHome, openAzkar, openTalib, showUpdate, storeBuild, adhanShown, riyadhMenu, setRiyadhMenu, misbahaOptions, setMisbahaOptions, talibTrash, setTalibTrash, setFullScreen, markSeen, onRequestLocation, onPreviewAdhan, onStopPreview, exactAlarms, heading, tilt } = props;
  const { settings, updateSettings, now } = useApp();
  return (
    <>
      {route.name === 'home' && (
        <HomeScreen
          onOpenAzkar={openAzkar}
          onOpenWird={() => go({ name: 'wird' })}
          onOpenCalendar={(lead) => go({ name: 'calendar', lead })}
          onOpenSettings={() => go({ name: 'settings', back: { name: 'home' } })}
          onOpenSection={(key) => {
            if (key === 'riyadh') markSeen('riyadh');
            go(key === 'nawawi' ? { name: 'nawawi', back: { name: 'home' } } : { name: key });
          }}
          onOpenQuran={({ page, listen, tasmee }) => go({ name: 'mushaf', page, listen, tasmee, back: { name: 'home' } })}
          // One programme not started yet: straight in (guide, then sources); otherwise «برامجي».
          onOpenTalib={openTalib}
          update={
            showUpdate
              ? {
                  onUpdate: () => {
                    openUpdate().catch(() => undefined);
                  },
                  onClose: () => updateSettings((x) => ({ ...x, updateDismissed: storeBuild })),
                }
              : undefined
          }
          exactAlarms={exactAlarms}
        />
      )}
      {route.name === 'azkar' && (
        <AzkarScreen
          key={`${route.kind}-${route.essential ? 'e' : 'a'}-${route.at ?? ''}`}
          initialKind={route.kind}
          initialEssential={route.essential}
          initialAt={route.at}
        />
      )}
      {route.name === 'misbaha' && <MisbahaScreen optionsOpen={misbahaOptions} onOptionsChange={setMisbahaOptions} />}
      {route.name === 'hisn' && <HisnScreen onOpen={(id) => go({ name: 'hisnChapter', id })} />}
      {route.name === 'hisnChapter' && <HisnChapterScreen key={route.id} id={route.id} onOpen={(id) => go({ name: 'hisnChapter', id })} />}
      {route.name === 'riyadh' && <RiyadhScreen onOpen={(page, hadith) => go({ name: 'riyadhChapter', page, hadith })} onBook={(book) => go({ name: 'riyadhBook', book })} onMenu={() => setRiyadhMenu(true)} />}
      {route.name === 'home' && settings.talib.on && settings.talib.popupDay !== dateKey(now) && !adhanShown ? (
        <TalibPopup onStart={(mode) => go({ name: 'talibStudy', mode, back: { name: 'talib', back: { name: 'home' } } })} />
      ) : null}
      <RiyadhDrawer
        visible={riyadhMenu && isRiyadh(route)}
        onClose={() => setRiyadhMenu(false)}
        page={route.name === 'riyadhChapter' ? route.page : undefined}
        book={route.name === 'riyadhBook' ? route.book : undefined}
        onOpen={(page) => go({ name: 'riyadhChapter', page })}
      />
      {route.name === 'riyadhBook' && <RiyadhBookScreen book={route.book} onOpen={(page) => go({ name: 'riyadhChapter', page })} />}
      {route.name === 'riyadhChapter' && <RiyadhChapterScreen key={route.page} page={route.page} hadith={route.hadith} onOpen={(page) => go({ name: 'riyadhChapter', page })} />}
      {route.name === 'academy' && (
        <AcademyScreen
          view={route.view}
          nav={{
            go: (view) => go({ name: 'academy', view, back: route }),
            back: () => setRoute(route.back),
            home: academyHome,
            openMushaf: (g) => go({ name: 'mushaf', at: g, mark: true, back: route }),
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
          onTest={() => go({ name: 'talibTest', back: route })}
          onFree={() => go({ name: 'talibFree', back: route })}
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
      {route.name === 'talibFree' && <TalibFree onStart={(ids) => go({ name: 'talibFreeTest', ids, back: route })} />}
      {route.name === 'talibFreeTest' && <TalibTest ids={route.ids} onCert={() => undefined} onDone={() => finishTo(route.back)} />}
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
      {route.name === 'quran' && <QuranScreen onOpen={(target) => go({ name: 'mushaf', ...target, back: { name: 'quran' } })} />}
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
      {route.name === 'settings' && (
        <SettingsScreen onRequestLocation={onRequestLocation} onPreviewAdhan={onPreviewAdhan} onStopPreview={onStopPreview} exactAlarms={exactAlarms} />
      )}
    </>
  );
}
