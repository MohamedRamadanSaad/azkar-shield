import { DEFAULT_SETTINGS } from '../../src/domain/settings';
import { STRINGS } from '../../src/i18n/strings';
import { SURAS } from '../../src/data/quranMeta';
import { hasOwnHeader, isRiyadh, isTalib, isTalibTarget, KAHF, openForTarget, openTalibTarget, parentOf, parseDeepLink, tabOf, titleOf, type Route, type TabKey } from '../../src/ui/routes';

const home: Route = { name: 'home' };
const bookOf = (page: number) => page * 10;
const t = STRINGS.ar;

/** One of every page, with what each rule should give for it. */
const PAGES: { route: Route; tab: TabKey; parent?: Route; own: boolean }[] = [
  { route: home, tab: 'home', own: false },
  { route: { name: 'azkar', kind: 'm' }, tab: 'azkar', own: true },
  { route: { name: 'misbaha' }, tab: 'misbaha', own: false },
  { route: { name: 'hisn' }, tab: 'hisn', own: true },
  { route: { name: 'hisnChapter', id: 3 }, tab: 'hisn', parent: { name: 'hisn' }, own: true },
  { route: { name: 'hadith' }, tab: 'more', own: true },
  { route: { name: 'riyadh' }, tab: 'more', own: true },
  { route: { name: 'riyadhBook', book: 2 }, tab: 'more', parent: { name: 'riyadh' }, own: false },
  { route: { name: 'riyadhChapter', page: 7 }, tab: 'more', parent: { name: 'riyadhBook', book: 70 }, own: false },
  { route: { name: 'hadithCat', id: 1, back: { name: 'hadith' } }, tab: 'more', parent: { name: 'hadith' }, own: false },
  { route: { name: 'nawawi', back: home }, tab: 'more', parent: home, own: false },
  { route: { name: 'talib', back: home }, tab: 'home', parent: home, own: false },
  { route: { name: 'talibSetup', back: home }, tab: 'home', parent: home, own: false },
  { route: { name: 'talibPrograms', back: home }, tab: 'home', parent: home, own: false },
  { route: { name: 'talibStudy', mode: 'new', back: home }, tab: 'home', parent: home, own: false },
  { route: { name: 'talibTest', back: home }, tab: 'home', parent: home, own: false },
  { route: { name: 'talibCert', stage: 1, back: home }, tab: 'home', parent: home, own: false },
  { route: { name: 'talibQuiz', pick: 2, back: home }, tab: 'home', parent: home, own: false },
  { route: { name: 'hadithRead', id: 5, list: [5], back: { name: 'hadith' } }, tab: 'more', parent: { name: 'hadith' }, own: false },
  { route: { name: 'stats' }, tab: 'more', own: false },
  { route: { name: 'qibla' }, tab: 'more', own: false },
  { route: { name: 'calendar' }, tab: 'more', own: true },
  { route: { name: 'wird' }, tab: 'more', own: false },
  { route: { name: 'wirdSetup' }, tab: 'more', parent: { name: 'wird' }, own: false },
  { route: { name: 'quran' }, tab: 'quran', own: true },
  { route: { name: 'mushaf', page: 3, back: { name: 'quran' } }, tab: 'quran', parent: { name: 'quran' }, own: true },
  { route: { name: 'quranNotes' }, tab: 'more', parent: { name: 'wird' }, own: false },
  { route: { name: 'sources', back: { name: 'about' } }, tab: 'more', parent: { name: 'about' }, own: false },
  { route: { name: 'about' }, tab: 'more', own: false },
  { route: { name: 'settings' }, tab: 'more', own: false },
  { route: { name: 'settings', back: home }, tab: 'more', parent: home, own: false },
];

describe('routes: the rules for every page', () => {
  it.each(PAGES.map((p) => [p.route.name, p] as const))('%s: its tab, its parent and its header', (_name, p) => {
    expect(tabOf(p.route)).toBe(p.tab);
    expect(parentOf(p.route, bookOf)).toEqual(p.parent);
    expect(hasOwnHeader(p.route)).toBe(p.own);
    expect(typeof titleOf(p.route, t, DEFAULT_SETTINGS)).toBe('string');
    expect(titleOf(p.route, t, DEFAULT_SETTINGS).length).toBeGreaterThan(0);
  });
  it('lights «المزيد» for the mushaf read from the wird plan', () => {
    expect(tabOf({ name: 'mushaf', portion: { kind: 'juz', count: 1 } as never, back: { name: 'wird' } })).toBe('more');
  });
  it('titles: the programme name for its pages, the wird setup by whether a plan exists', () => {
    const s = { ...DEFAULT_SETTINGS, talib: { ...DEFAULT_SETTINGS.talib, title: 'برنامجي' } };
    expect(titleOf({ name: 'talibStudy', mode: 'new', back: home }, t, s)).toBe('برنامجي');
    expect(titleOf({ name: 'talibPrograms', back: home }, t, s)).toBe(t.talib.myPrograms);
    expect(titleOf({ name: 'wirdSetup' }, t, DEFAULT_SETTINGS)).toBe(DEFAULT_SETTINGS.wird.plan ? t.wird.settings : t.wird.setup.title);
    expect(titleOf(home, t, DEFAULT_SETTINGS)).toBe(t.appName);
    expect(titleOf({ name: 'qibla' }, t, DEFAULT_SETTINGS)).toBe(t.tabs.qibla);
  });
  it('groups', () => {
    expect(isTalib({ name: 'talibQuiz', pick: 1, back: home })).toBe(true);
    expect(isTalib({ name: 'hadith' })).toBe(false);
    expect(isRiyadh({ name: 'riyadhChapter', page: 1 })).toBe(true);
    expect(isRiyadh({ name: 'hadith' })).toBe(false);
  });
});

describe('notification targets and links', () => {
  it('maps each notification target', () => {
    expect(openForTarget('adhan:maghrib')).toEqual({ adhan: 'maghrib' });
    expect(openForTarget('wird')).toEqual({ route: { name: 'wird' } });
    expect(openForTarget('kahf')).toEqual({ route: { name: 'mushaf', at: SURAS[KAHF - 1].start, back: { name: 'quran' } } });
    // The programme's own notifications open the programme they are about (openTalibTarget).
    expect(isTalibTarget('talib') && isTalibTarget('talibquiz:4')).toBe(true);
    const on = { ...DEFAULT_SETTINGS, talib: { ...DEFAULT_SETTINGS.talib, on: true } };
    expect(openTalibTarget('talib', on, '2026-12-26')).toEqual({ id: 'main', route: { name: 'talib', back: home } });
    expect(openTalibTarget('talib', DEFAULT_SETTINGS, '2026-12-26')).toEqual({ route: home });
    expect(openForTarget('e')).toEqual({ route: { name: 'azkar', kind: 'e', essential: false } });
  });
  it('reads the app links', () => {
    expect(parseDeepLink('muslimshield://wird')).toEqual({ wird: true, adhan: null });
    expect(parseDeepLink('muslimshield://adhan/isha')).toEqual({ wird: false, adhan: 'isha' });
    expect(parseDeepLink('muslimshield://adhan/noon')).toEqual({ wird: false, adhan: null });
    expect(parseDeepLink(null)).toEqual({ wird: false, adhan: null });
    // The hadith and alerts widgets (29 Dec).
    expect(parseDeepLink('muslimshield://talib')).toEqual({ wird: false, adhan: null, talib: 'talib' });
    expect(parseDeepLink('muslimshield://talib/p2')).toEqual({ wird: false, adhan: null, talib: 'talib:p2' });
    expect(parseDeepLink('muslimshield://talib/<x>')).toEqual({ wird: false, adhan: null });
    expect(parseDeepLink('https://example.com')).toEqual({ wird: false, adhan: null });
  });
});
