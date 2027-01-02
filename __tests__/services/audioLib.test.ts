import { cleanIndex, cleanItems, cleanParts, indexPath, itemClip, partClips } from '../../src/domain/audioLib';
import { audioIndex } from '../../src/services/audioLib';

const mockFiles: Record<string, string> = {};
jest.mock('expo-file-system', () => ({
  Paths: { cache: 'cache' },
  Directory: class {
    exists = true;
  },
  File: class {
    path: string;
    constructor(...at: string[]) {
      this.path = String(at[1]);
    }
    get exists() {
      return this.path in mockFiles;
    }
    async text() {
      return mockFiles[this.path];
    }
    write(v: string) {
      mockFiles[this.path] = v;
    }
  },
}));

const index = [{ id: 'q', n: 1, tags: [] }];
const ask = jest.fn();
beforeEach(() => {
  globalThis.fetch = ask as unknown as typeof fetch;
  ask.mockReset().mockImplementation(async () => ({ ok: true, json: async () => index }));
});
afterEach(() => jest.useRealTimers());

it('asks for the index once a day, and without internet what was kept stands', async () => {
  jest.useFakeTimers({ now: new Date(2027, 0, 2) });
  expect(await audioIndex('ar', cleanIndex)).toEqual(index);
  expect(await audioIndex('ar', cleanIndex)).toEqual(index);
  expect(ask.mock.calls.map((c) => c[0])).toEqual(['https://sabil-elmomneen.org/apps/muslim-shield/audio/ar.json']);
  jest.setSystemTime(new Date(2027, 0, 5));
  ask.mockRejectedValue(new Error('offline'));
  expect(await audioIndex('ar', cleanIndex)).toEqual(index);
  expect(ask).toHaveBeenCalledTimes(2);
  await expect(audioIndex('ar/q', cleanItems)).rejects.toThrow('offline');
});

it('takes nothing that is not the index', async () => {
  ask.mockResolvedValue({ ok: true, json: async () => ({ login: 'hotel' }) });
  await expect(audioIndex('en', cleanIndex)).rejects.toThrow('index');
  expect([cleanIndex([{ id: 'zz', tags: [] }]), cleanItems('x'), cleanParts({ p: [1] })]).toEqual([[], null, null]);
});

it('hears a sound from their own server, each part by its number', () => {
  expect(itemClip({ id: 5, t: 'شروط الصلاة', a: 'الشيخ', g: [], s: 60, u: 'ar/s.mp3' })).toEqual({ id: 'ih5', name: 'شروط الصلاة', about: 'الشيخ', secs: 60, type: 'audio/mpeg', url: 'https://d1.islamhouse.com/data/ar/s.mp3' });
  expect(partClips(7, 'سلسلة', [['أ', 1, 'a.mp3'], ['ب', 2, 'b.MP4']]).map((c) => [c.id, c.type])).toEqual([['ih7x1', 'audio/mpeg'], ['ih7x2', 'audio/mp4']]);
  expect([indexPath('ur'), indexPath('ur', { lib: 'f' }), indexPath('ur', { lib: 'f', item: 9 })]).toEqual(['ur', 'ur/f', 'ur/p/9']);
});
