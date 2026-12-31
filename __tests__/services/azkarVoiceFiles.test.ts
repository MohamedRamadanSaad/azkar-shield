/** The azkar's recordings come once from the site, whole, and stay on the phone. */
import { VOICE_BYTES } from '../../src/data/azkarVoice';

const mockDisk = new Map<string, number>();
const mockDownload = jest.fn();
let mockSize: (name: string) => number;
jest.mock('expo-file-system', () => {
  const uriOf = (parts: (string | { uri: string })[]) => parts.map((p) => (typeof p === 'string' ? p : p.uri)).join('/');
  class File {
    uri: string;
    constructor(...parts: (string | { uri: string })[]) {
      this.uri = uriOf(parts);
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
    }
    static downloadFileAsync = async (url: string, to: File, o: { onProgress: (x: { bytesWritten: number }) => void }) => {
      mockDownload(url);
      const size = mockSize(url.split('/').pop()!.replace('.mp3', ''));
      o.onProgress({ bytesWritten: size / 2 });
      await Promise.resolve();
      mockDisk.set(to.uri, size);
    };
  }
  class Directory {
    uri: string;
    exists = true;
    constructor(...parts: (string | { uri: string })[]) {
      this.uri = uriOf(parts);
    }
  }
  return { File, Directory, Paths: { document: 'file:///doc' } };
});
import { bringVoices, voiceHere, voicesToCome } from '../../src/services/azkarVoiceFiles';

beforeEach(() => {
  mockDownload.mockClear();
  mockSize = (n) => VOICE_BYTES[n];
});

it('brings each once, tells how much came, and keeps it', async () => {
  const told: number[] = [];
  await bringVoices(['z00', 'z30', 'z30', 'z31', 'z19'], (x) => told.push(x));
  expect(mockDownload.mock.calls.map(([u]) => u).sort()).toEqual(['z00', 'z19', 'z30', 'z31'].map((n) => `https://sabil-elmomneen.org/apps/muslim-shield/voice/2/${n}.mp3`));
  expect(told.at(-1)).toBeCloseTo(1);
  expect([...told].sort((a, b) => a - b)).toEqual(told);
  expect(voiceHere('z30')).toBe('file:///doc/azkar-voice/2/z30.mp3');
  await bringVoices(['z30', 'z31'], () => undefined);
  expect(mockDownload).toHaveBeenCalledTimes(4);
});

it('two that ask for the same at once share one download', async () => {
  await Promise.all([bringVoices(['z28'], () => undefined), bringVoices(['z28'], () => undefined)]);
  expect(mockDownload).toHaveBeenCalledTimes(1);
});

it('a cut one, or a page of the site in its place, is not kept, and the rest do not begin', async () => {
  mockSize = () => 1383;
  await expect(bringVoices(['z01', 'z02', 'z03', 'z07', 'z08'], () => undefined)).rejects.toThrow();
  expect(mockDownload.mock.calls.length).toBeLessThanOrEqual(3);
  expect(voicesToCome(['z01', 'z02', 'z03'])).toEqual(['z01', 'z02', 'z03']);
  expect([...mockDisk.keys()].some((k) => k.endsWith('.part'))).toBe(false);
});

it('stops beginning others once it is no longer wanted', async () => {
  let wanted = true;
  await bringVoices(['z10', 'z11', 'z12', 'z13', 'z14'], () => (wanted = false), () => wanted);
  expect(mockDownload.mock.calls.length).toBeLessThanOrEqual(3);
});
