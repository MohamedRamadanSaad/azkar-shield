/** The list of «مختارات صوتية» and its files: what comes from the site is checked, kept, and brought once. */
import AsyncStorage from '@react-native-async-storage/async-storage';

const mockDisk = new Map<string, number>();
const mockDownload = jest.fn();
jest.mock('expo-file-system', () => {
  class File {
    uri: string;
    constructor(dir: { uri: string }, name: string) {
      this.uri = `${dir.uri}/${name}`;
    }
    get exists() {
      return mockDisk.has(this.uri);
    }
    get size() {
      return mockDisk.get(this.uri) ?? 0;
    }
    delete() {
      mockDisk.delete(this.uri);
    }
    async move(to: File) {
      mockDisk.set(to.uri, this.size);
      mockDisk.delete(this.uri);
      this.uri = to.uri;
    }
    static downloadFileAsync = async (url: string, to: File) => {
      mockDownload(url);
      mockDisk.set(to.uri, 9);
    };
  }
  class Directory {
    uri: string;
    exists = true;
    constructor(at: string, name: string) {
      this.uri = `${at}/${name}`;
    }
  }
  return { File, Directory, Paths: { document: 'file:///doc' } };
});
import { clipFile, clipUrl, dropClip, newClips, savedClips } from '../../src/services/clips';

const eid = { id: 'eid1', name: 'تكبيرات العيد', about: '', secs: 42, type: 'audio/mp4' };
const answer = (body: unknown, ok = true) => {
  globalThis.fetch = jest.fn(async () => ({ ok, json: async () => body })) as unknown as typeof fetch;
};

it('keeps the list for the next opening, without what it cannot use', async () => {
  await AsyncStorage.clear();
  expect(await savedClips()).toBeNull();
  const parts = [{ id: 'eid', name: 'تكبيرات', lib: 'q' }];
  const list = { groups: parts, clips: [{ ...eid, group: 'eid' }], hearts: {} };
  answer({ groups: [...parts, { id: 'none', name: 'فارغ' }], clips: [{ ...eid, group: 'eid' }, { id: '../x', name: 'x' }, { id: 'y', name: '' }, null] });
  expect(await newClips()).toEqual(list);
  expect(await savedClips()).toEqual(list);
  answer({}, false);
  await expect(newClips()).rejects.toThrow();
  answer({ error: 'server' });
  await expect(newClips()).rejects.toThrow();
  expect(await savedClips()).toEqual(list);
});

it('brings a clip once, under its name only when it is whole', async () => {
  const [a, b] = await Promise.all([clipFile(eid), clipFile(eid)]);
  expect([a, b, await clipFile(eid)]).toEqual(Array(3).fill('file:///doc/clips/eid1.m4a'));
  expect(mockDownload.mock.calls).toEqual([['https://sabil-elmomneen.org/academies/v1/clips/eid1']]);
  expect([...mockDisk.keys()]).toEqual(['file:///doc/clips/eid1.m4a']);
  // Once the site keeps it in the store, it is brought from there.
  const url = 'https://audio.sabil-elmomneen.org/clips/eid1-abc.m4a';
  expect(clipUrl({ ...eid, url })).toBe(url);
  dropClip(eid);
  expect([...mockDisk.keys()]).toEqual([]);
});
