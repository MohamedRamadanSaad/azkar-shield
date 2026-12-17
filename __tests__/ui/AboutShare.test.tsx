/**
 * «المزيد»: share the app, and «عن التطبيق» (Mohamed, 8 Dec): no developer's name,
 * made for the reward of Allah, a request for a dua in absence with the hadith of Muslim.
 */
import { act, fireEvent, screen } from '@testing-library/react-native';
import { Linking, Share } from 'react-native';
import { AppShell } from '../../src/ui/AppShell';
import { DUA_HADITH, PLAY_URL } from '../../src/ui/screens/AboutScreen';
import { HADITHS } from '../../src/data/hadeethenc';
import { at, renderWithApp } from '../helpers';

const press = async (id: string) => {
  await act(async () => {
    fireEvent.press(screen.getByTestId(id));
  });
};
const shell = () => <AppShell onRequestLocation={jest.fn()} onPreviewAdhan={jest.fn()} onStopPreview={jest.fn()} />;

describe('share and about', () => {
  let share: jest.SpyInstance;
  beforeEach(() => {
    share = jest.spyOn(Share, 'share').mockResolvedValue({ action: 'sharedAction' } as never);
  });
  afterEach(() => share.mockRestore());

  it('shares the app from «المزيد» with its store link, and closes the panel', async () => {
    await renderWithApp(shell(), { now: at(13) });
    await press('tab-more');
    expect(screen.getByTestId('more-share')).toBeTruthy();
    await press('more-share');
    expect(share).toHaveBeenCalledTimes(1);
    expect(share.mock.calls[0][0].message).toContain(PLAY_URL);
    expect(share.mock.calls[0][0].message).toContain('درع المسلم');
    expect(screen.queryByTestId('more-sheet')).toBeNull();
  });

  it('opens «عن التطبيق»: the intention, the request for a dua and the hadith, with no name', async () => {
    await renderWithApp(shell(), { now: at(13) });
    await press('tab-more');
    await press('more-about');
    expect(screen.getByText('عن التطبيق')).toBeTruthy();
    expect(screen.getByTestId('about-intention').props.children).toContain('وجه الله');
    expect(screen.getByTestId('about-ask').props.children).toContain('بظهر الغيب');
    expect(screen.getByTestId('about-hadith-arabic').props.children).toBe(DUA_HADITH);
    // No personal name anywhere on the page.
    expect(JSON.stringify(screen.toJSON())).not.toMatch(/محمد رمضان|Ramadan/);
  });

  it('quotes the hadith word for word from the Hadith Encyclopedia, and opens it there', async () => {
    const h = HADITHS.find((x) => x.id === 3219);
    expect(h).toBeTruthy();
    expect(h!.text).toContain(DUA_HADITH);
    await renderWithApp(shell(), { now: at(13) });
    await press('tab-more');
    await press('more-about');
    await press('about-hadith-open');
    const text = await screen.findByTestId('hadith-arabic-text', {}, { timeout: 4000 });
    expect(screen.getByTestId('hadith-reader')).toBeTruthy();
    expect(text).toBeTruthy();
    expect(screen.getAllByText(/بِظَهْرِ الْغَيْبِ/).length).toBeGreaterThan(0);
  });

  it('shares, rates and links from the about page', async () => {
    const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined as never);
    await renderWithApp(shell(), { now: at(13) });
    await press('tab-more');
    await press('more-about');
    await press('about-share');
    expect(share).toHaveBeenCalledTimes(1);
    await press('about-rate');
    expect(open).toHaveBeenLastCalledWith(PLAY_URL);
    // The Facebook page sits under the website (Mohamed, 17 Dec).
    await press('about-facebook');
    expect(open).toHaveBeenLastCalledWith('https://www.facebook.com/share/1CvLGZcuZm/');
    await press('about-sources');
    expect(screen.getByTestId('sources-screen')).toBeTruthy();
    open.mockRestore();
  });
});
