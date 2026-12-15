import { shortTitle } from '../../src/ui/screens/HadithScreen';

describe('the hadith «continue» line', () => {
  it('keeps a short title whole', () => {
    expect(shortTitle('إنما الأعمال بالنيات')).toBe('إنما الأعمال بالنيات');
  });
  it('cuts a long title after a whole word, without a trailing comma, and marks it', () => {
    const t = 'تعاهدوا هذا القرآن، فوالذي نفس محمد بيده لهو أشد تفلتا من الإبل في عقلها';
    const s = shortTitle(t);
    expect(s.length).toBeLessThanOrEqual(46);
    expect(s.endsWith('…')).toBe(true);
    expect(t.startsWith(s.slice(0, -1))).toBe(true);
    expect(t.charAt(s.length - 1)).toBe(' ');
    expect(shortTitle('Keep on reciting this Qur\'an, for by the One in Whose Hand my soul is')).toBe('Keep on reciting this Qur\'an, for by the One…');
  });
});
