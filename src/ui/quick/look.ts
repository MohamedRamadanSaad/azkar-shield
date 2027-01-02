/** What a shortcut is called, and the icon and colour it has everywhere else in the app. */
import { HISN } from '../../data/hisn';
import { hisnTitle } from '../../data/hisnI18n';
import type { Settings } from '../../domain/types';
import { plainName, targetOf, type Quick, type QuickSectionId } from '../../domain/quick';
import { SLEEP_AZKAR } from '../../domain/sleepAzkar';
import type { Fmt } from '../../i18n/format';
import { LIBRARY_TEXT } from '../../i18n/library';
import { QUICK_TEXT } from '../../i18n/quick';
import type { Strings } from '../../i18n/strings';
import type { Lang } from '../../domain/types';
import { SECTION_COLORS } from '../components/ColorTile';
import type { IconName } from '../components/Icon';
import { suraName } from '../quranUi';

export const SLEEP_COLOR = '#5B3FB5';
const SECTIONS: Readonly<Record<QuickSectionId, readonly [IconName, string]>> = {
  morning: ['sun', '#B86A05'], evening: ['moon', '#33407F'], misbaha: ['misbaha', '#7443E0'], wird: ['quran', '#15803D'], riyadh: ['riyadh', '#4D7C0F'], hadith: ['hadith', SECTION_COLORS.hadith],
  nawawi: ['scroll', SECTION_COLORS.hadith], library: ['books', '#6A4BC4'], talib: ['book', SECTION_COLORS.talib], academy: ['school', SECTION_COLORS.academy], calendar: ['calendar', '#DC2626'], qibla: ['qibla', '#0F766E'],
  stats: ['stats', '#4F46E5'], clips: ['cloudSound', SECTION_COLORS.clips], kunuz: ['world', SECTION_COLORS.kunuz],
};

export interface QuickLook {
  readonly title: string;
  readonly sub: string;
  readonly icon: IconName;
  readonly color: string;
}

export function quickLook(q: Quick, { t, f, lang }: { t: Strings; f: Fmt; lang: Lang }, library: Settings['library']): QuickLook | null {
  const w = QUICK_TEXT[lang];
  const to = targetOf(q.k);
  switch (to?.at) {
    case 'sleep':
      return { title: w.sleep, sub: w.sleepSub(f.num(SLEEP_AZKAR.length)), icon: 'moon', color: SLEEP_COLOR };
    case 'hisn':
      return { title: plainName(hisnTitle(HISN[to.id - 1], lang)), sub: w.chapter(f.num(to.id)), icon: 'hisn', color: '#0773AD' };
    case 'last':
      return { title: w.last, sub: w.lastSub, icon: 'bookmark', color: SECTION_COLORS.quran };
    case 'sura':
      return { title: w.sura(suraName(to.n, lang)), sub: w.suraSub, icon: 'quran', color: SECTION_COLORS.quran };
    case 'book':
      return { title: q.t ?? w.kinds.books, sub: LIBRARY_TEXT[lang].title, icon: 'book', color: '#6A4BC4' };
    case 'place': {
      const mark = library.marks[to.id]?.find((m) => m.id === to.mark);
      return { title: q.t ?? w.mark, sub: mark?.note || mark?.w || w.mark, icon: 'bookmark', color: '#6A4BC4' };
    }
    case 'section': {
      const names: Readonly<Record<QuickSectionId, string>> = {
        morning: t.azkarTitle.m, evening: t.azkarTitle.e, misbaha: t.tabs.misbaha, wird: t.wird.title, riyadh: t.riyadh.title, hadith: t.tabs.hadith, nawawi: t.nawawi.title, library: LIBRARY_TEXT[lang].title,
        talib: t.talib.title, academy: t.academy, calendar: t.tabs.calendar, qibla: t.tabs.qibla, stats: t.tabs.stats, clips: t.clips.title, kunuz: t.kunuz.title,
      };
      return { title: names[to.id], sub: w.section, icon: SECTIONS[to.id][0], color: SECTIONS[to.id][1] };
    }
    default:
      return null;
  }
}
