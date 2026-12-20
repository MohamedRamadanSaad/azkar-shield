import { goBack, MAX_HISTORY, navigate, replaceWith, type Nav } from '../../src/ui/navHistory';

type R = { name: string; id?: number };
const home: R = { name: 'home' };
const start: Nav<R> = { route: home, history: [] };

describe('the phone back button trail', () => {
  it('returns step by step to where each page was opened from, then leaves from home', () => {
    let n = navigate(start, { name: 'hadith' });
    n = navigate(n, { name: 'hadithCat', id: 268 });
    n = navigate(n, { name: 'hadithRead', id: 6274 });
    n = goBack(n, home)!;
    expect(n.route).toEqual({ name: 'hadithCat', id: 268 });
    n = goBack(n, home)!;
    expect(n.route).toEqual({ name: 'hadith' });
    n = goBack(n, home)!;
    expect(n.route).toEqual(home);
    expect(goBack(n, home)).toBeNull();
  });
  it('treats the header arrow (going to the page just left) as back, so the trail never loops', () => {
    let n = navigate(start, { name: 'hisn' });
    n = navigate(n, { name: 'hisnChapter', id: 3 });
    n = navigate(n, { name: 'hisn' });
    expect(n.history).toEqual([home]);
    expect(goBack(n, home)!.route).toEqual(home);
  });
  it('does not keep a finished lesson for back (Mohamed, 20 Dec: back after today\'s hadith showed an empty page)', () => {
    // Home's popup opens the lesson; when it ends, the program page replaces it.
    let n = navigate(start, { name: 'talibStudy' });
    n = replaceWith(n, { name: 'talib' });
    expect(n).toEqual({ route: { name: 'talib' }, history: [home] });
    expect(goBack(n, home)!.route).toEqual(home);
    // Opened from the program page, the lesson ends back on it, with nothing doubled.
    let m = navigate(start, { name: 'talib' });
    m = navigate(m, { name: 'talibStudy' });
    m = replaceWith(m, { name: 'talib' });
    expect(m).toEqual({ route: { name: 'talib' }, history: [home] });
  });
  it('ignores a move to the page already shown', () => {
    const n = navigate(start, { name: 'azkar' });
    expect(navigate(n, { name: 'azkar' })).toBe(n);
  });
  it('goes to the parent, then home, when a page was opened with nothing behind it', () => {
    const chapter: Nav<R> = { route: { name: 'hisnChapter', id: 3 }, history: [] };
    expect(goBack(chapter, home, { name: 'hisn' })).toEqual({ route: { name: 'hisn' }, history: [] });
    expect(goBack({ route: { name: 'wird' }, history: [] }, home)).toEqual({ route: home, history: [] });
  });
  it(`keeps at most ${MAX_HISTORY} pages`, () => {
    let n = start;
    for (let i = 0; i < MAX_HISTORY + 10; i++) n = navigate(n, { name: 'page', id: i });
    expect(n.history).toHaveLength(MAX_HISTORY);
    expect(n.history[MAX_HISTORY - 1]).toEqual({ name: 'page', id: MAX_HISTORY + 8 });
  });
});
