import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';
import { AppShell } from '../../src/ui/AppShell';
import { TabBar, type TabItem } from '../../src/ui/components/TabBar';
import { tokensFor } from '../../src/ui/theme';
import { THEMES } from '../../src/ui/themes';
import { at, renderWithApp } from '../helpers';

it('stands the tabs in Mohamed’s order, by their full names (26 Dec)', async () => {
  await renderWithApp(<AppShell onRequestLocation={jest.fn()} onPreviewAdhan={jest.fn()} onStopPreview={jest.fn()} />, { now: at(16, 0) });
  expect(screen.getAllByRole('tab').map((x) => x.props.accessibilityLabel)).toEqual(['الرئيسية', 'الأذكار', 'القرآن الكريم', 'المسبحة', 'سحابة درع المسلم الصوتية', 'المزيد']);
  expect(screen.getByTestId('tab-quran')).toHaveTextContent('القرآن الكريم');
  expect(screen.getByTestId('tab-clips')).toHaveTextContent('سحابة درع المسلم');
});

it.each([true, false])('puts the pill in the middle of the chosen tab, whatever its width (rtl %s)', async (rtl) => {
  const items: TabItem<'home' | 'quran' | 'more'>[] = [{ key: 'home', label: 'أ', icon: 'home' }, { key: 'quran', label: 'ب', icon: 'quran' }, { key: 'more', label: 'ج', icon: 'more' }];
  const r = await render(<TabBar items={items} active="quran" onChange={jest.fn()} tokens={tokensFor(THEMES[0].id, 'light')} rtl={rtl} bottomInset={0} />);
  const lay = (id: string, x: number, width: number) => act(async () => void fireEvent(r.getByTestId(id), 'layout', { nativeEvent: { layout: { x, y: 0, width, height: 52 } } }));
  await lay('tab-bar', 0, 300);
  // From the start: 80, 140, 80. On a right-to-left bar the first is at the right.
  await lay('tab-home', rtl ? 220 : 0, 80);
  await lay('tab-quran', 80, 140);
  await lay('tab-more', rtl ? 0 : 220, 80);
  const style = StyleSheet.flatten(r.getByTestId('tab-pill').props.style);
  const move = style.transform[0].translateX;
  expect(typeof move === 'number' ? move : move.__getValue()).toBe((rtl ? -1 : 1) * (80 + (140 - 56) / 2));
});
