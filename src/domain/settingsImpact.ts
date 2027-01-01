/**
 * Which changes of the settings touch the alarms or the home-screen widgets. Opening a page of the
 * mushaf, a chapter or a hadith writes where he stopped, and every such write planned all the
 * alerts of two months again and redrew the widgets: the next tap, or back, waited for it
 * (Mohamed, 28 Dec: «بطيء في الفتح… ولما أضغط باك بيتأخر»).
 */
import type { Settings } from './types';

/**
 * Read only by the app's own pages. A key belongs here when neither the plan of the alerts nor the
 * snapshot reads it (__tests__/domain/settingsImpact.test.ts watches both); when in doubt, leave it out.
 */
export const READING_ONLY: ReadonlySet<keyof Settings> = new Set<keyof Settings>([
  'quran', 'quranNotes', 'quranMarks',
  'hisnLast', 'hisnFavorites', 'hadithLast', 'hadithFavorites', 'riyadh', 'library', 'kunuzSaved', 'nawawiMemo', 'quick', 'beadsPins',
  'fontSize', 'tapAnywhere', 'focusMode', 'countDirection', 'azkarSettingsSeen',
  'averagesSince', 'missedSince', 'updateDismissed',
  'backgroundTone', 'decor', 'appearance', 'themeId',
]);

/** Whether the alerts and the widgets must be made again. The same settings handed over anew ask for it («جدوِل من جديد»). */
export function needsReplan(prev: Settings, next: Settings): boolean {
  const keys = [...new Set([...Object.keys(prev), ...Object.keys(next)])] as (keyof Settings)[];
  const changed = keys.filter((k) => prev[k] !== next[k]);
  return changed.length === 0 || changed.some((k) => !READING_ONLY.has(k));
}
