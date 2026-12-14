import { fireEvent, screen } from '@testing-library/react-native';
import { tintYears } from '../../src/ui/components/HijriYear';
import { renderWithApp } from '../helpers';
import { HomeScreen } from '../../src/ui/screens/HomeScreen';
import { CalendarScreen } from '../../src/ui/screens/CalendarScreen';
import { HIJRI_YEAR } from '../../src/ui/theme';

const green = HIJRI_YEAR.light;
const spans = (node: unknown) => (Array.isArray(node) ? node : [node]).filter((n) => typeof n === 'object' && n) as { props: { testID: string; children: string } }[];

describe('every year in the same green (Mohamed, 14 Dec)', () => {
  it('tints the Hijri and the Gregorian year alike, in every language', () => {
    expect(spans(tintYears('رجب ١٤٤٨ هـ', 'ar', green)).map((s) => [s.props.testID, s.props.children])).toEqual([['hijri-year', '١٤٤٨ هـ']]);
    expect(spans(tintYears('ديسمبر ٢٠٢٦ م', 'ar', green)).map((s) => [s.props.testID, s.props.children])).toEqual([['greg-year', '٢٠٢٦ م']]);
    expect(spans(tintYears('جمادى الآخرة – رجب ١٤٤٨ هـ، ديسمبر ٢٠٢٦ م', 'ar', green))).toHaveLength(2);
    expect(spans(tintYears('December 2026 AD', 'en', green))[0].props.children).toBe('2026 AD');
    // A two-word era mark keeps its words together (no break inside «n. Chr.» or «n. H.»).
    expect(spans(tintYears('14 Dezember 2026 n. Chr.', 'de', green))[0].props.children).toBe('2026 n.\u00A0Chr.');
  });

  it('never takes a time for a year: «٥:٠٣ م» or «١٠ م» stay plain', () => {
    expect(tintYears('المغرب ٥:٠٣ م', 'ar', green)).toBe('المغرب ٥:٠٣ م');
    expect(tintYears('بعد ١٠ م', 'ar', green)).toBe('بعد ١٠ م');
    expect(tintYears('١٤٤٨ هجري', 'ar', green)).toBe('١٤٤٨ هجري');
  });

  it('shows the Gregorian year green on the home page and in the calendar title', async () => {
    await renderWithApp(<HomeScreen onOpenAzkar={jest.fn()} />);
    expect(screen.getAllByTestId('greg-year')[0].props.style).toEqual({ color: green });
  });

  it('the Gregorian calendar title has its year green like the Hijri one', async () => {
    await renderWithApp(<CalendarScreen />);
    await fireEvent.press(await screen.findByTestId('calendar-lead-greg'));
    expect(screen.getAllByTestId('greg-year')[0].props.style).toEqual({ color: green });
    expect(screen.getAllByTestId('hijri-year')[0].props.style).toEqual({ color: green });
  });
});

