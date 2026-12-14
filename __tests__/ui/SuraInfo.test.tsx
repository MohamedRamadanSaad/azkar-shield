import { render, screen } from '@testing-library/react-native';
import { SURAS } from '../../src/data/quranMeta';
import { MUSHAF_DAY, PlainSuraHeader, SuraHeader } from '../../src/ui/mushaf/mushafArt';
import { suraInfo } from '../../src/ui/mushaf/MushafPage';

describe('sura header: ayahs on one side, Makki or Madani on the other (Mohamed, 14 Dec)', () => {
  it('reads the count and the place from the sura list', () => {
    expect(suraInfo(14)).toEqual({ ayas: 'آياتها ٥٢', place: 'مكية' });
    expect(suraInfo(13)).toEqual({ ayas: 'آياتها ٤٣', place: 'مدنية' });
    expect(suraInfo(2)).toEqual({ ayas: 'آياتها ٢٨٦', place: 'مدنية' });
    expect(suraInfo(114)).toEqual({ ayas: 'آياتها ٦', place: 'مكية' });
    expect(suraInfo(0)).toBeUndefined();
    expect(suraInfo(115)).toBeUndefined();
  });

  it('has every sura, with 6236 ayahs in all, 86 Makki and 28 Madani', () => {
    expect(SURAS).toHaveLength(114);
    expect(SURAS.reduce((n, s) => n + s.ayas, 0)).toBe(6236);
    expect(SURAS.filter((s) => s.place === 'makki')).toHaveLength(86);
    expect(SURAS.filter((s) => s.place === 'madani')).toHaveLength(28);
  });

  it('shows both sides in the green and the plain headers', async () => {
    for (const Header of [SuraHeader, PlainSuraHeader]) {
      const r = await render(<Header text="سُورَةُ إِبۡرَاهِيمَ" c={MUSHAF_DAY} height={40} info={suraInfo(14)} />);
      expect(screen.getByTestId('sura-info-ayas').props.children).toBe('آياتها ٥٢');
      expect(screen.getByTestId('sura-info-place').props.children).toBe('مكية');
      r.unmount();
    }
  });
});
