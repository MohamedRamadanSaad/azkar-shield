/**
 * The opening screen (design ب, Mohamed 11 Dec): the du‘a word for word from the Hadith
 * Encyclopedia, a short show that ends by itself, a tap that ends it, and no show when the
 * app was opened from a notification or a link.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { IntroSplash, SPLASH_DUA, SPLASH_DUA_HADITH } from '../../src/ui/components/IntroSplash';
import { DEFAULT_SETTINGS } from '../../src/domain/settings';
import { at, renderWithApp } from '../helpers';

describe('IntroSplash', () => {
  it('quotes the du‘a exactly as hadith 3518 of the Hadith Encyclopedia has it', () => {
    const data = readFileSync(join(__dirname, '../../src/data/hadeethenc.ts'), 'utf8');
    const at3518 = data.indexOf(`"id":${SPLASH_DUA_HADITH},`);
    expect(at3518).toBeGreaterThan(0);
    const record = data.slice(at3518, data.indexOf('"id":', at3518 + 10));
    expect(record).toContain(SPLASH_DUA);
    expect(record).toContain('"grade":"صحيح"');
  });

  it('shows the name, the line and the du‘a with its source, and ends by itself', async () => {
    const onDone = jest.fn();
    const onShown = jest.fn();
    await renderWithApp(<IntroSplash onDone={onDone} onShown={onShown} />, { now: at(13) });
    expect(screen.getByText('درع المسلم')).toBeTruthy();
    expect(screen.getByText('أذكارك حصنك اليومي بإذن الله')).toBeTruthy();
    expect(screen.getByTestId('intro-splash-arabic-dua').props.children.join('')).toBe(`«${SPLASH_DUA}»`);
    expect(screen.getByText('من وصية النبي ﷺ لمعاذ رضي الله عنه دبر كل صلاة، رواه أبو داود والنسائي وأحمد، وهو صحيح')).toBeTruthy();
    fireEvent(screen.getByTestId('intro-splash'), 'layout', { nativeEvent: { layout: { width: 360, height: 640 } } });
    expect(onShown).toHaveBeenCalled();
    await waitFor(() => expect(onDone).toHaveBeenCalledTimes(1), { timeout: 4000 });
  });

  it('ends on a tap', async () => {
    const onDone = jest.fn();
    await renderWithApp(<IntroSplash onDone={onDone} />, { now: at(13) });
    await act(async () => {
      fireEvent.press(screen.getByTestId('intro-splash-skip'));
    });
    await waitFor(() => expect(onDone).toHaveBeenCalledTimes(1), { timeout: 800 });
  });

  it('steps aside at once when the app was opened from a notification or a link', async () => {
    const onDone = jest.fn();
    await renderWithApp(<IntroSplash skip={Promise.resolve(true)} onDone={onDone} />, { now: at(13) });
    await waitFor(() => expect(onDone).toHaveBeenCalledTimes(1), { timeout: 800 });
  });

  it('gives the meaning under the du‘a in other languages', async () => {
    await renderWithApp(<IntroSplash onDone={jest.fn()} />, { now: at(13), settings: { ...DEFAULT_SETTINGS, language: 'en' } });
    expect(screen.getByText('O Allah, help me remember You, thank You, and excellently worship You')).toBeTruthy();
    expect(screen.getByTestId('intro-splash-arabic-dua')).toBeTruthy();
  });
});
