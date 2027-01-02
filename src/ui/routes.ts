/**
 * The app's pages and the pure rules about them: which tab a page belongs to, its title, the
 * page it goes back to, whether it draws its own header, and how a notification target or a
 * deep link maps to a page. AppShell holds the state; everything here is testable on its own.
 */
import { CLIPS_HOME, type ClipsAt } from '../domain/audioLib';
import { AUDIO_LIB_TEXT } from '../i18n/audioLib';
import type { Portion } from '../domain/wird';
import type { PrayerId, SessionKind, Settings } from '../domain/types';
import type { Strings } from '../i18n/strings';
import type { KunuzId } from '../data/kunuz';
import type { AcademyView } from './academy/views';
import type { Subject } from '../domain/library';
import { LETTERS_TEXT } from '../i18n/letters';
import { LIBRARY_TEXT } from '../i18n/library';
import { QUICK_TEXT } from '../i18n/quick';
import { targetOf, type Quick } from '../domain/quick';
import { SURAS } from '../data/quranMeta';
import { programReminded } from '../domain/talib';
import { SUNNAH_HADITH, type SunnahKey } from '../domain/sunnah';

/**
 * The bottom bar. Calendar and stats open from «المزيد» (Mohamed, 29 Nov); the
 * qibla moved there too when «الأحاديث» joined the bar beside حصن المسلم (30 Nov).
 */
export type TabKey = 'home' | 'azkar' | 'misbaha' | 'clips' | 'quran' | 'more';
export type Route =
  | { name: 'home' }
  | { name: 'azkar'; kind: SessionKind; essential?: boolean; at?: number }
  | { name: 'misbaha' }
  /** «أذكار النوم», from the misbaha's button or «وصول سريع». */
  | { name: 'sleep' }
  | { name: 'hisn' }
  | { name: 'hisnChapter'; id: number }
  | { name: 'hadith' }
  | { name: 'riyadh' }
  | { name: 'riyadhBook'; book: number }
  | { name: 'riyadhChapter'; page: number; hadith?: number; y?: number }
  | { name: 'hadithCat'; id: number; back: Route }
  | { name: 'nawawi'; back: Route }
  | { name: 'talib'; back: Route }
  | { name: 'talibSetup'; back: Route }
  | { name: 'talibPrograms'; back: Route }
  | { name: 'talibStudy'; mode: 'new' | 'review'; ids?: readonly number[]; back: Route }
  | { name: 'talibTest'; back: Route }
  | { name: 'talibReview'; back: Route }
  | { name: 'talibCert'; stage: number; back: Route }
  | { name: 'talibQuiz'; pick: number; back: Route }
  | { name: 'hadithRead'; id: number; list: readonly number[]; back: Route }
  | { name: 'stats' }
  | { name: 'qibla' }
  | { name: 'calendar'; lead?: 'hijri' | 'greg' }
  | { name: 'wird' }
  | { name: 'wirdSetup' }
  | { name: 'quran' }
  | { name: 'mushaf'; page?: number; at?: number; mark?: boolean; portion?: Portion; recite?: { id: string; fromStart?: boolean }; listen?: boolean; tasmee?: number; back: Route }
  | { name: 'quranNotes' }
  | { name: 'sources'; back: Route }
  | { name: 'kunuz' }
  | { name: 'kunuzSection'; id: KunuzId | 'saved' }
  | { name: 'library' }
  | { name: 'libraryAll'; subject?: Subject; by?: string; mine?: 'here' | 'saved'; back: Route }
  | { name: 'libraryBook'; id: number; back: Route }
  | { name: 'libraryRead'; id: number; at: number; block?: number; y?: number; n?: number; back: Route }
  | { name: 'academy'; view: AcademyView; back: Route }
  | { name: 'about' }
  | { name: 'clips'; show?: number; at?: ClipsAt }
  /** «بريد درع المسلم»: its cards, everything before, and an article. */
  | { name: 'letters' }
  | { name: 'lettersAll' }
  | { name: 'letter'; id: number; back: Route }
  | { name: 'settings'; back?: Route };

/** Surat al-Kahf, opened by the Friday reminder. */
export const KAHF = 18;

/** The pages of «طالب العلم», each with the page to go back to. */
export const isTalib = (r: Route): r is Extract<Route, { name: 'talib' | 'talibSetup' | 'talibStudy' | 'talibTest' | 'talibReview' | 'talibCert' | 'talibQuiz' | 'talibPrograms' }> =>
  r.name === 'talib' || r.name === 'talibSetup' || r.name === 'talibStudy' || r.name === 'talibTest' || r.name === 'talibReview' || r.name === 'talibCert' || r.name === 'talibQuiz' || r.name === 'talibPrograms';

/** رياض الصالحين: its list, a book and a chapter. */
export const RIYADH_ROUTES: readonly Route['name'][] = ['riyadh', 'riyadhBook', 'riyadhChapter'];
export const isRiyadh = (r: Route): boolean => RIYADH_ROUTES.includes(r.name);

/** «المكتبة الإسلامية» with everything opened from it. */
export const LIBRARY_ROUTES: readonly Route['name'][] = ['library', 'libraryAll', 'libraryBook', 'libraryRead'];
export const isLibrary = (r: Route): boolean => LIBRARY_ROUTES.includes(r.name);

/** ورد الختمة: its page, its setup and the reading notes; the mushaf read from the plan counts too. */
export const WIRD_ROUTES: readonly Route['name'][] = ['wird', 'wirdSetup', 'quranNotes'];

/** The hadith encyclopedia and its pages. */
export const HADITH_ROUTES: readonly Route['name'][] = ['hadith', 'hadithCat', 'nawawi', 'hadithRead'];

/**
 * The page a page goes back to when nothing is behind it in the history (opened from a link or a
 * widget), and the header's back arrow: a chapter to its list, a sub-page to the page it came from.
 * `bookOf` gives the Riyadh book of a chapter's page.
 */
export function parentOf(route: Route, bookOf: (page: number) => number): Route | undefined {
  switch (route.name) {
    case 'settings':
    case 'hadithCat':
    case 'nawawi':
    case 'hadithRead':
    case 'mushaf':
    case 'sources':
    case 'talib':
    case 'talibSetup':
    case 'talibPrograms':
    case 'talibStudy':
    case 'talibTest':
    case 'talibReview':
    case 'talibCert':
    case 'talibQuiz':
    case 'academy':
    case 'libraryAll':
    case 'libraryBook':
    case 'libraryRead':
    case 'letter':
      return route.back;
    case 'letters':
      return { name: 'home' };
    case 'lettersAll':
      return { name: 'letters' };
    case 'hisnChapter':
      return { name: 'hisn' };
    case 'clips':
      // An item of many parts to its list; «علاماتي» to the first library.
      return route.at?.item ? { name: 'clips', at: { lib: route.at.lib, ...(route.at.tag ? { tag: route.at.tag } : {}) } } : route.at?.lib === 'marks' ? { name: 'clips', at: CLIPS_HOME } : undefined;
    case 'riyadhChapter':
      return { name: 'riyadhBook', book: bookOf(route.page) };
    case 'riyadhBook':
      return { name: 'riyadh' };
    case 'wirdSetup':
    case 'quranNotes':
      return { name: 'wird' };
    case 'kunuzSection':
      return { name: 'kunuz' };
    default:
      return undefined;
  }
}

/** The tab a page lights up. */
export function tabOf(r: Route): TabKey {
  switch (r.name) {
    case 'sleep':
      return 'misbaha';
    case 'quran':
      return 'quran';
    case 'mushaf':
      // Read from the wird plan, the mushaf belongs to «ورد الختمة» in «المزيد».
      return r.portion ? 'more' : 'quran';
    // «طالب العلم» lives on the home page now (Mohamed, 16 Dec: «البرامج»).
    case 'talib':
    case 'talibSetup':
    case 'talibStudy':
    case 'talibTest':
    case 'talibReview':
    case 'talibCert':
    case 'talibQuiz':
    case 'talibPrograms':
    case 'letters':
    case 'lettersAll':
    case 'letter':
      return 'home';
    case 'settings':
    // In «القراءة» of «المزيد» since 2 Jan 2027, its place in the bar given to the sounds (Mohamed).
    case 'hisn':
    case 'hisnChapter':
    case 'hadith':
    case 'hadithCat':
    case 'nawawi':
    case 'hadithRead':
    case 'riyadh':
    case 'riyadhBook':
    case 'riyadhChapter':
    case 'calendar':
    case 'stats':
    case 'qibla':
    case 'wird':
    case 'wirdSetup':
    case 'quranNotes':
    case 'sources':
    case 'kunuz':
    case 'kunuzSection':
    case 'library':
    case 'libraryAll':
    case 'libraryBook':
    case 'libraryRead':
    case 'academy':
    case 'about':
      return 'more';
    default:
      return r.name;
  }
}

/** The title in the shared header. */
export function titleOf(route: Route, t: Strings, settings: Settings): string {
  switch (route.name) {
    case 'settings':
      return t.settings.title;
    case 'library':
    case 'libraryAll':
    case 'libraryBook':
    case 'libraryRead':
      return LIBRARY_TEXT[settings.language].title;
    case 'home':
      return t.appName;
    case 'azkar':
      return t.tabs.azkar;
    case 'sleep':
      return QUICK_TEXT[settings.language].sleep;
    case 'hisnChapter':
      return t.tabs.hisn;
    case 'hadithCat':
    case 'nawawi':
      return t.tabs.hadith;
    case 'talibSetup':
      return t.talib.settings;
    case 'talibTest':
      return t.talib.testTitle(t.talib.stage(settings.talib.certs.length + 1));
    case 'talibPrograms':
      return t.talib.myPrograms;
    case 'talib':
    case 'talibStudy':
    case 'talibReview':
    case 'talibCert':
    case 'talibQuiz':
      return settings.talib.title || t.talib.title;
    case 'hadithRead':
      return t.hadith.hadith;
    case 'wird':
      return t.wird.title;
    case 'quran':
    case 'mushaf':
      return t.quran.title;
    case 'wirdSetup':
      return settings.wird.plan ? t.wird.settings : t.wird.setup.title;
    case 'quranNotes':
      return t.wird.list.title;
    case 'sources':
      return t.sources.title;
    case 'about':
      return t.about.title;
    case 'clips':
      return AUDIO_LIB_TEXT[settings.language].libs[(route.at ?? CLIPS_HOME).lib];
    case 'letters':
    case 'lettersAll':
    case 'letter':
      return LETTERS_TEXT[settings.language][route.name === 'lettersAll' ? 'all' : 'title'];
    case 'academy':
      // The page's own title changes with who is signed in: AppShell asks academyTitle.
      return t.academy;
    case 'kunuz':
      return t.kunuz.title;
    case 'kunuzSection':
      return route.id === 'saved' ? t.kunuz.saved : t.kunuz.sections[route.id];
    case 'riyadh':
    case 'riyadhBook':
    case 'riyadhChapter':
      return t.riyadh.title;
    default:
      return t.tabs[route.name];
  }
}

/** The reader, a Hisn chapter and the calendar (its views in the title row) draw their own header. */
export const hasOwnHeader = (r: Route): boolean =>
  r.name === 'azkar' || r.name === 'sleep' || r.name === 'hadith' || r.name === 'hisn' || r.name === 'hisnChapter' || r.name === 'mushaf' || r.name === 'calendar' || r.name === 'quran' || r.name === 'riyadh' || r.name === 'libraryRead' || r.name === 'letter';

/** A tapped notification: the adhan screen for a prayer, or a page. */
export type TargetOpen = { readonly adhan: PrayerId } | { readonly route: Route };

/** What a tapped notification's target opens (the tapping azkar reminder is decided by the caller). */
export function openForTarget(target: string): TargetOpen {
  if (target.startsWith('adhan:')) return { adhan: target.slice(6) as PrayerId };
  // «طالب العلم» depends on which programme waits: the shell asks openTalibTarget.
  if (isTalibTarget(target)) return { route: { name: 'talibPrograms', back: { name: 'home' } } };
  // An article of the mail, announced at its time.
  if (target.startsWith('letter:')) return { route: { name: 'letter', id: Number(target.slice(7)), back: { name: 'letters' } } };
  if (target === 'wird') return { route: { name: 'wird' } };
  if (target === 'kahf') return { route: { name: 'mushaf', at: SURAS[KAHF - 1].start, back: { name: 'quran' } } };
  // The cup waits on the home page itself.
  if (target === 'cup') return { route: { name: 'home' } };
  if (target === 'academy') return { route: { name: 'academy', view: { at: 'home' }, back: { name: 'home' } } };
  // The regular sunnah: its hadith in the encyclopedia; the Friday line has none, so the adhan screen's prayer list (home).
  if (target.startsWith('rawatib:')) {
    const id = SUNNAH_HADITH[target.slice(8) as SunnahKey];
    return { route: id ? { name: 'hadithRead', id: Number(id), list: [Number(id)], back: { name: 'home' } } : { name: 'home' } };
  }
  return { route: { name: 'azkar', kind: target as SessionKind, essential: false } };
}

/** Something that reached him from an academy: which of «الإشعارات» it is. */
export const alertTarget = (target: string): string | null => (target.startsWith('academyalert:') ? target.slice(13) : null);

/** Whether a tapped notification is the programme's (its lesson, or the question after the prayer). */
export const isTalibTarget = (target: string) => target === 'talib' || target.startsWith('talib:') || target.startsWith('talibquiz:');

/**
 * The programme's notification: the programme it is about opens, whichever was open before. A new
 * one left unfinished at its sources used to open instead, on its «ماذا تتعلم؟» (Mohamed, 26 Dec).
 */
export function openTalibTarget(target: string, settings: Settings, today: string): { readonly route: Route; readonly id?: string } {
  const home: Route = { name: 'home' };
  const quiz = target.startsWith('talibquiz:');
  const [, one, two] = target.split(':');
  const about = programReminded(settings.talib, settings.talibPrograms, today, quiz, quiz ? two : one);
  if (about.open === 'home') return { route: home };
  if (about.open === 'list') return { route: { name: 'talibPrograms', back: home } };
  return { id: about.id, route: quiz ? { name: 'talibQuiz', pick: Number(one), back: home } : { name: 'talib', back: home } };
}

/** The app's links: the wird widget's muslimshield://wird and the adhan alarm's muslimshield://adhan/<prayer>. */
export function parseDeepLink(url: string | null | undefined): { readonly wird: boolean; readonly adhan: PrayerId | null; readonly azkar?: SessionKind; readonly circle?: string; readonly cup?: true; readonly talib?: string; readonly clips?: true } {
  if (!url) return { wird: false, adhan: null };
  const adhan = /^muslimshield:\/\/adhan\/(fajr|dhuhr|asr|maghrib|isha)/.exec(url);
  // The prayer widgets' shield and azkar lines (20 Dec): muslimshield://azkar/m or /e.
  const azkar = /^muslimshield:\/\/azkar\/(m|e)\b/.exec(url);
  // The hadith and alerts widgets (29 Dec): muslimshield://talib/<programme>, or without one.
  const talib = /^muslimshield:\/\/talib(?:\/([a-z0-9]{1,16}))?$/.exec(url);
  // An academy's invitation, from its page on the site (sabil-elmomneen.org/join/<code>).
  const circle = /^muslimshield:\/\/circle\/([A-Za-z0-9]{6})\b/.exec(url);
  return { wird: /^muslimshield:\/\/wird/.test(url), adhan: adhan ? (adhan[1] as PrayerId) : null, ...(azkar ? { azkar: azkar[1] as SessionKind } : {}), ...(circle ? { circle: circle[1].toUpperCase() } : {}), ...(/^muslimshield:\/\/cup\b/.test(url) ? { cup: true as const } : {}), ...(talib ? { talib: talib[1] ? `talib:${talib[1]}` : 'talib' } : {}), ...(/^muslimshield:\/\/clips\b/.test(url) ? { clips: true as const } : {}) };
}

/** What a shortcut of «وصول سريع» opens; a book that is on the phone opens where he stopped in it. */
export function quickRoute(q: Quick, settings: Settings): Route | null {
  const home: Route = { name: 'home' };
  const to = targetOf(q.k);
  switch (to?.at) {
    case 'sleep':
      return { name: 'sleep' };
    case 'hisn':
      return { name: 'hisnChapter', id: to.id };
    case 'last':
      return { name: 'mushaf', page: settings.quran.page, back: home };
    case 'sura':
      return { name: 'mushaf', at: SURAS[to.n - 1].start, back: home };
    case 'book':
    case 'place': {
      const { kept, at, pos, marks } = settings.library;
      const book: Route = { name: 'libraryBook', id: to.id, back: home };
      if (kept[to.id] === undefined) return book;
      const mark = to.at === 'place' ? marks[to.id]?.find((m) => m.id === to.mark) : undefined;
      if (mark) return { name: 'libraryRead', id: to.id, at: mark.at, block: mark.b, y: mark.y, back: book };
      return at[to.id] === undefined ? book : { name: 'libraryRead', id: to.id, at: at[to.id], block: pos[to.id], back: book };
    }
    case 'section':
      switch (to.id) {
        case 'morning':
        case 'evening':
          return { name: 'azkar', kind: to.id === 'morning' ? 'm' : 'e' };
        case 'nawawi':
          return { name: 'nawawi', back: home };
        case 'academy':
          return { name: 'academy', view: { at: 'home' }, back: home };
        case 'talib':
          return { name: 'talibPrograms', back: home };
        default:
          return { name: to.id };
      }
    default:
      return null;
  }
}
