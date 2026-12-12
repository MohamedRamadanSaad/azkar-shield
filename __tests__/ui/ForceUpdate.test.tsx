import { fireEvent, screen } from '@testing-library/react-native';
import { DEFAULT_SETTINGS } from '../../src/domain/settings';
import { ForceUpdate } from '../../src/ui/components/ForceUpdate';
import { renderWithApp } from '../helpers';

describe('ForceUpdate', () => {
  it('asks for the update in formal Arabic and opens it', async () => {
    const onUpdate = jest.fn();
    await renderWithApp(<ForceUpdate onUpdate={onUpdate} />);
    expect(screen.getByText('يلزم تحديث التطبيق')).toBeTruthy();
    fireEvent.press(screen.getByTestId('force-update-button'));
    expect(onUpdate).toHaveBeenCalledTimes(1);
  });

  it('shows the message of update.json in the reader’s language', async () => {
    await renderWithApp(<ForceUpdate messages={{ en: 'Fixes the Fajr adhan.' }} onUpdate={jest.fn()} />, {
      settings: { ...DEFAULT_SETTINGS, language: 'en' },
    });
    expect(screen.getByTestId('force-update-message').props.children).toBe('Fixes the Fajr adhan.');
  });
});
