import { act, fireEvent, render } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';
import { lighter, SECTION_COLORS, sectionColor, tintOf } from '../../src/ui/components/ColorTile';
import { TabBar } from '../../src/ui/components/TabBar';
import { THEMES } from '../../src/ui/themes';
import { tokensFor } from '../../src/ui/theme';

const LIGHT = tokensFor(THEMES[0].id, 'light');
const DARK = tokensFor(THEMES[0].id, 'dark');

// Design A: a section's line icon is drawn in that section's colour everywhere,
// and the selected tab sits on a light pill of the same colour.
describe('section icon colours (design A)', () => {
  it('sectionColor gives the section colour and falls back for utility icons', () => {
    expect(sectionColor('settings', '#000')).toBe(SECTION_COLORS.settings);
    expect(sectionColor('moon', '#000')).toBe(SECTION_COLORS.moon);
    expect(sectionColor('search', '#123456')).toBe('#123456');
  });

  it('tintOf is a light wash in light mode and a translucent one in dark mode', () => {
    expect(tintOf('#16A34A', false)).toBe(lighter('#16A34A', 0.84));
    expect(tintOf('#16A34A', true)).toBe('#16A34A40');
  });

  const items = [
    { key: 'home' as const, icon: 'home' as const, label: 'الرئيسية' },
    { key: 'azkar' as const, icon: 'azkar' as const, label: 'الأذكار' },
  ];

  it.each([
    ['light', LIGHT, lighter(SECTION_COLORS.azkar, 0.84)],
    ['dark', DARK, `${SECTION_COLORS.azkar}40`],
  ])('the selected tab pill takes its section tint (%s)', async (_n, tokens, bg) => {
    const r = await render(<TabBar items={items} active="azkar" onChange={jest.fn()} tokens={tokens} rtl bottomInset={0} />);
    await act(async () => {
      fireEvent(r.getByTestId('tab-bar'), 'layout', { nativeEvent: { layout: { width: 360, height: 60 } } });
    });
    expect(StyleSheet.flatten(r.getByTestId('tab-pill').props.style).backgroundColor).toBe(bg);
  });
  it('a long label («Citadelle») gets the whole tab width and shrinks only to fit, never cut', async () => {
    const r = await render(<TabBar items={[...items, { key: 'hisn' as const, icon: 'hisn' as const, label: 'Citadelle' }]} active="home" onChange={jest.fn()} tokens={LIGHT} rtl={false} bottomInset={0} />);
    const label = r.getByText('Citadelle');
    const style = StyleSheet.flatten(label.props.style);
    expect(style.paddingHorizontal).toBeLessThanOrEqual(1);
    expect(style.alignSelf).toBe('stretch');
    expect(label.props.adjustsFontSizeToFit).toBe(true);
    expect(label.props.numberOfLines).toBe(1);
  });
});
