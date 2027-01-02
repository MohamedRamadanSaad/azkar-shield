/** The number on «صوتيات إسلامية» in «المزيد»: the clips that are new to him, until they are before him in the page. */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { clipNews } from '../../src/services/clipNews';
import { newClips, savedClips } from '../../src/services/clips';

jest.mock('../../src/services/clips', () => ({ newClips: jest.fn(), savedClips: jest.fn() }));
const fresh = newClips as jest.Mock;
const shelf = (...ids: string[]) => ({ groups: [], clips: ids.map((id) => ({ id })) });
const clips = (...ids: string[]) => shelf(...ids).clips as never;
beforeEach(async () => {
  clipNews.reset();
  await AsyncStorage.clear();
  (savedClips as jest.Mock).mockResolvedValue(null);
});

it('counts what he has not had before him, and remembers it', async () => {
  const told = jest.fn();
  clipNews.subscribe(told);
  fresh.mockResolvedValue(shelf('a', 'b'));
  await clipNews.refresh();
  expect([clipNews.get(), told.mock.calls.length]).toEqual([2, 1]);
  // Not asked for again at once.
  await clipNews.refresh();
  expect(fresh).toHaveBeenCalledTimes(1);
  await clipNews.saw(clips('a', 'b'));
  expect(clipNews.get()).toBe(0);
  // The next opening: a third has come.
  clipNews.reset();
  fresh.mockResolvedValue(shelf('c', 'a', 'b'));
  await clipNews.refresh();
  expect(clipNews.get()).toBe(1);
});
it('without internet the last list stands, and it asks again', async () => {
  (savedClips as jest.Mock).mockResolvedValue(shelf('a'));
  fresh.mockReset().mockRejectedValueOnce(new Error('offline')).mockResolvedValue(shelf('a', 'b'));
  await clipNews.refresh();
  expect(clipNews.get()).toBe(1);
  await clipNews.refresh();
  expect(clipNews.get()).toBe(2);
});
it('what was kept and cannot be read counts as nothing seen', async () => {
  await AsyncStorage.setItem('clips.seen.v1', '{');
  fresh.mockReset().mockResolvedValue(shelf('a'));
  await clipNews.refresh();
  expect(clipNews.get()).toBe(1);
});
