/**
 * The pages of the tab bar that stay ready (Mohamed, 23 Dec: «لسه مشكلة التهنيجة موجودة»).
 *
 * Until now every tap on a tab threw the page away and built the other one from nothing: the home
 * page came in as three pieces over some 120 ms, with a frozen screen before them. Now home, the
 * misbaha, Hisn al-Muslim and the Quran index are built once and kept: leaving one hides it
 * (React's <Activity>: its timers, listeners and motions stop with it), and coming back only shows
 * it, where it was left. The ones not opened yet are prepared one by one while the phone is idle.
 *
 * A hidden page does not follow every change either: it catches up once things are quiet
 * (HeldApp), so counting azkar or turning pages of the mushaf costs nothing here.
 */
import { Activity, memo, useEffect, useMemo, useRef, useState, type Dispatch, type SetStateAction } from 'react';
import type { Quick } from '../../domain/quick';
import type { SessionKind } from '../../domain/types';
import { openUpdate } from '../../services/appUpdate';
import { HeldApp, useApp } from '../../state/AppState';
import type { ExactAlarmControl } from '../components/ExactAlarmWarning';
import { deferral } from '../deferred';
import { loadPage } from '../mushaf/MushafView';
import { ScreenFade, type PageMove } from '../motion';
import type { Route } from '../routes';
import { HisnScreen } from '../screens/HisnScreen';
import { HomeScreen, type QuickSection } from '../screens/HomeScreen';
import { MisbahaScreen } from '../screens/MisbahaScreen';
import { QuranScreen } from '../screens/QuranScreen';

export const KEPT_TABS = ['home', 'quran', 'hisn', 'misbaha'] as const;
export type KeptTab = (typeof KEPT_TABS)[number];
export const isKept = (name: string): name is KeptTab => (KEPT_TABS as readonly string[]).includes(name);

/** When the first page not opened yet is prepared, and the time between one and the next. */
export const WARM_AFTER_MS = 1500;
export const WARM_EVERY_MS = 500;

/** What the kept pages open, wired to the shell. The object they get never changes, so a shell redraw stops at them. */
export interface TabActions {
  go: (r: Route) => void;
  openAzkar: (kind: SessionKind, essential?: boolean, at?: number) => void;
  openTalib: () => void;
  openQuick: (q: Quick) => void;
  markSeen: (key: 'wird' | 'riyadh') => void;
}

/** The same functions for the shell's whole life, each calling the shell's latest. */
function useStableActions(latest: TabActions): TabActions {
  const ref = useRef(latest);
  ref.current = latest;
  return useMemo(
    () => ({
      go: (r) => ref.current.go(r),
      openAzkar: (kind, essential, at) => ref.current.openAzkar(kind, essential, at),
      openTalib: () => ref.current.openTalib(),
      openQuick: (q) => ref.current.openQuick(q),
      markSeen: (key) => ref.current.markSeen(key),
    }),
    [],
  );
}

const HomeTab = memo(function HomeTab({ actions: a, showUpdate, storeBuild, exactAlarms }: { actions: TabActions; showUpdate: boolean; storeBuild: number; exactAlarms?: ExactAlarmControl }) {
  const { updateSettings } = useApp();
  return (
    <HomeScreen
      onOpenAzkar={a.openAzkar}
      onOpenWird={() => a.go({ name: 'wird' })}
      onOpenCalendar={(lead) => a.go({ name: 'calendar', lead })}
      onOpenSettings={() => a.go({ name: 'settings', back: { name: 'home' } })}
      onOpenSection={(key: QuickSection) => {
        if (key === 'riyadh') a.markSeen('riyadh');
        a.go(key === 'nawawi' ? { name: 'nawawi', back: { name: 'home' } } : { name: key });
      }}
      onOpenQuran={({ page, listen, tasmee }) => a.go({ name: 'mushaf', page, listen, tasmee, back: { name: 'home' } })}
      // One programme not started yet: straight in (guide, then sources); otherwise «برامجي».
      onOpenTalib={a.openTalib}
      onOpenQuick={a.openQuick}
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
  );
});

const QuranTab = memo(function QuranTab({ actions: a }: { actions: TabActions }) {
  return <QuranScreen onOpen={(target) => a.go({ name: 'mushaf', ...target, back: { name: 'quran' } })} />;
});

const HisnTab = memo(function HisnTab({ actions: a }: { actions: TabActions }) {
  return <HisnScreen onOpen={(id) => a.go({ name: 'hisnChapter', id })} />;
});

const MisbahaTab = memo(MisbahaScreen);

interface Props extends TabActions {
  route: Route;
  move: PageMove;
  rtl: boolean;
  showUpdate: boolean;
  storeBuild: number;
  exactAlarms?: ExactAlarmControl;
  misbahaOptions: boolean;
  setMisbahaOptions: Dispatch<SetStateAction<boolean>>;
  /** The dhikr just chosen for the misbaha. */
  bring: { readonly text: string; readonly count: number } | null;
}

export function KeptTabs({ route, move, rtl, showUpdate, storeBuild, exactAlarms, misbahaOptions, setMisbahaOptions, bring, ...shell }: Props) {
  const actions = useStableActions(shell);
  const at = isKept(route.name) ? route.name : null;
  // Off in tests, like the deferred parts: there the page left is gone at once (its own test turns it on).
  const [keep] = useState(() => deferral.on);
  const [built, setBuilt] = useState<readonly KeptTab[]>(() => (at ? [at] : []));
  if (at && keep && !built.includes(at)) setBuilt([...built, at]);

  // The pages not opened yet, one at a time once the app has settled.
  const left = KEPT_TABS.length - built.length;
  const first = useRef(true);
  useEffect(() => {
    if (!keep || !left) return undefined;
    const id = setTimeout(() => {
      first.current = false;
      setBuilt((b) => {
        const next = KEPT_TABS.find((k) => !b.includes(k));
        return next ? [...b, next] : b;
      });
    }, first.current ? WARM_AFTER_MS : WARM_EVERY_MS);
    return () => clearTimeout(id);
  }, [keep, left]);

  // Then the page of the mushaf he stopped at (27 Dec: opening a sura showed it loading): the Quran's database is
  // opened, and copied after an update, before he asks for it, and that page is ready in memory.
  const { quran, settings } = useApp();
  const lastPage = settings.quran.page;
  useEffect(() => {
    if (!keep || left) return undefined;
    const id = setTimeout(() => void loadPage(quran, lastPage).catch(() => undefined), WARM_EVERY_MS);
    return () => clearTimeout(id);
  }, [keep, left, quran, lastPage]);

  const page = (name: KeptTab) => {
    switch (name) {
      case 'home':
        return <HomeTab actions={actions} showUpdate={showUpdate} storeBuild={storeBuild} exactAlarms={exactAlarms} />;
      case 'quran':
        return <QuranTab actions={actions} />;
      case 'hisn':
        return <HisnTab actions={actions} />;
      case 'misbaha':
        return <MisbahaTab optionsOpen={misbahaOptions} onOptionsChange={setMisbahaOptions} bring={bring} />;
    }
  };
  const shown = keep ? KEPT_TABS.filter((k) => k === at || built.includes(k)) : at ? [at] : [];
  return (
    <>
      {shown.map((name, turn) => (
        <HeldApp key={name} active={name === at} turn={turn}>
          <Activity mode={name === at ? 'visible' : 'hidden'}>
            <ScreenFade testID={name === at ? 'screen-fade' : undefined} move={move} rtl={rtl}>
              {page(name)}
            </ScreenFade>
          </Activity>
        </HeldApp>
      ))}
    </>
  );
}
