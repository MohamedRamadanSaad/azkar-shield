import { StyleSheet } from 'react-native';
import { memoryQuran } from '../src/services/quranText';
import { render } from '@testing-library/react-native';
import type { ReactElement } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AZKAR } from '../src/data/azkar';
import { EMPTY_PROGRESS } from '../src/domain/progress';
import { DEFAULT_SETTINGS } from '../src/domain/settings';
import type { Snapshot } from '../src/domain/snapshot';
import type { ProgressState, SessionKey, Settings } from '../src/domain/types';
import { AppProvider, type AppServices } from '../src/state/AppState';
import type { StatsData } from '../src/domain/stats';
import { memoryStatsStore } from '../src/services/statsDb';

/** 19 Nov 2026, Riyadh. Fajr 4:51, Dhuhr 11:39, Asr 14:44, Maghrib 17:05, Isha 18:35. */
export const at = (h: number, m = 0, day = 19) => new Date(2026, 10, day, h, m);

/**
 * Since 5 Dec the stored default hides the azkar that حصن المسلم does not list
 * (DEFAULT_HIDDEN). The screen tests were written against the full list of 32,
 * so the test app starts with those 32 shown unless a test passes settings: the
 * opening line added on 20 Dec (z00, read first) is switched off here, and its own
 * tests (OpeningZikr.test) show it.
 */
// The tour has been seen, unless a test asks for it: it would come up over whatever a test is looking at.
export const ALL_SHOWN: Settings = { ...DEFAULT_SETTINGS, hidden: ['z00'], onboarded: true, tourSeen: true, tourLamp: true };

export function fullBucket(): number[] {
  return AZKAR.map((z) => z.repeat);
}

export function progressWith(buckets: Record<SessionKey, number[]>): ProgressState {
  return { buckets };
}

export interface RenderOptions {
  now?: Date | (() => Date);
  settings?: Settings;
  progress?: ProgressState;
  tickMs?: number;
  stats?: Partial<StatsData>;
  /** Widget redraw delay; 0 by default so tests see it at once. */
  widgetDelayMs?: number;
}

export function makeServices(opts: RenderOptions = {}) {
  const services = {
    loadProgress: jest.fn(async () => opts.progress ?? EMPTY_PROGRESS),
    saveProgress: jest.fn(async (_state: ProgressState) => undefined),
    loadSettings: jest.fn(async () => opts.settings ?? ALL_SHOWN),
    saveSettings: jest.fn(async (_settings: Settings) => undefined),
    reschedule: jest.fn(async (_settings: Settings, _now: Date) => undefined),
    dismissNudges: jest.fn((_until: number) => undefined),
    // A few real pages of the King Fahd Complex text and التفسير الميسر (scripts/quran/sample.json).
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    quran: memoryQuran(require('../scripts/quran/sample.json')),
    updateWidgets: jest.fn(async (_snapshot: Snapshot) => undefined),
    stats: memoryStatsStore(opts.stats),
  } satisfies AppServices;
  return services;
}

export async function renderWithApp(ui: ReactElement, opts: RenderOptions = {}) {
  const services = makeServices(opts);
  const nowOpt = opts.now ?? at(13, 0);
  const clock = typeof nowOpt === 'function' ? nowOpt : () => nowOpt;
  const utils = await render(
    <SafeAreaProvider initialMetrics={{ frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } }}>
      <AppProvider services={services} clock={clock} tickMs={opts.tickMs ?? 60000} widgetDelayMs={opts.widgetDelayMs ?? 0} statsDelayMs={800}>
        {ui}
      </AppProvider>
    </SafeAreaProvider>,
  );
  return { ...utils, services };
}

/**
 * The tint behind a mushaf word: the word's box holds it as an absolute layer the width of the word
 * (MushafPage, 18 Dec), so the tint of one word never lies over the marks of the word before.
 */
export function wordTint(word: { parent: unknown } | null | undefined): string | undefined {
  const box = word?.parent as { children?: unknown[] } | null | undefined;
  for (const child of box?.children ?? []) {
    if (typeof child !== 'object' || child === null) continue;
    const style = StyleSheet.flatten((child as { props?: { style?: unknown } }).props?.style as never) as { position?: string; backgroundColor?: string } | undefined;
    if (style?.position === 'absolute' && style.backgroundColor) return style.backgroundColor;
  }
  return undefined;
}
