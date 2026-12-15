/** The home page says when the adhan screen cannot come up by itself (Mohamed, 15 Dec). */
import { fireEvent, screen } from '@testing-library/react-native';
import { DEFAULT_SETTINGS } from '../../src/domain/settings';
import { FullScreenWarning } from '../../src/ui/components/FullScreenWarning';
import { renderWithApp } from '../helpers';

const probe = (granted: boolean) => ({ canFullScreen: jest.fn(() => granted), openFullScreenSettings: jest.fn(() => true) });

describe('full-screen warning', () => {
  it('asks for full-screen notifications while «إظهار شاشة الأذان» is on and Android refuses them', async () => {
    const p = probe(false);
    await renderWithApp(<FullScreenWarning probe={p} />, { settings: { ...DEFAULT_SETTINGS, adhanScreen: true } });
    expect(screen.getByText('اسمح للتطبيق بالظهور فوق شاشة القفل ليعمل هذا')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('full-screen-warning-allow'));
    expect(p.openFullScreenSettings).toHaveBeenCalled();
  });

  it('says nothing once allowed, or when the adhan screen is off', async () => {
    const view = await renderWithApp(<FullScreenWarning probe={probe(true)} />, { settings: { ...DEFAULT_SETTINGS, adhanScreen: true } });
    expect(screen.queryByTestId('full-screen-warning')).toBeNull();
    await view.unmount();
    await renderWithApp(<FullScreenWarning probe={probe(false)} />, { settings: { ...DEFAULT_SETTINGS, adhanScreen: false } });
    expect(screen.queryByTestId('full-screen-warning')).toBeNull();
  });
});
