// «تسجيلات التسميع» (design أ, Mohamed 18 Dec): kept in the app's folder, deleted after the days
// chosen, exported to Download › درع المسلم (or shared on older phones), the words lit by time.
const mockFiles = new Map<string, string>();
// expo-file-system on Android lets the app create only in its files and cache folders (here file:///doc);
// elsewhere (the no-backup folder) a folder or a file that is not there yet reads as no permission.
const mayCreate = (uri: string) => uri.startsWith('file:///doc/');
jest.mock('expo-file-system', () => {
  class Node {
    uri: string;
    constructor(...parts: (string | { uri: string })[]) {
      this.uri = parts.map((p) => (typeof p === 'string' ? p : p.uri)).join('/');
    }
    get name() {
      return this.uri.split('/').pop() ?? '';
    }
  }
  class File extends Node {
    get exists() {
      return mockFiles.has(this.uri);
    }
    get size() {
      return (mockFiles.get(this.uri) ?? '').length;
    }
    write(s: string) {
      if (!mockFiles.has(this.uri) && !mayCreate(this.uri)) throw new Error("Missing 'WRITE' permission");
      mockFiles.set(this.uri, s);
    }
    textSync() {
      return mockFiles.get(this.uri) ?? '';
    }
    delete() {
      mockFiles.delete(this.uri);
    }
  }
  class Directory extends Node {
    get exists() {
      return [...mockFiles.keys()].some((k) => k.startsWith(`${this.uri}/`));
    }
    create() {
      if (!mayCreate(`${this.uri}/`)) throw new Error("Missing 'WRITE' permission");
    }
    delete() {
      for (const k of [...mockFiles.keys()]) if (k.startsWith(`${this.uri}/`)) mockFiles.delete(k);
    }
    list() {
      return [...mockFiles.keys()].filter((k) => k.startsWith(`${this.uri}/`)).map((k) => new File(k));
    }
  }
  return { File, Directory, Paths: { document: new Directory('file:///doc') } };
});
const mockMic = { begun: [] as string[], ms: 0, exported: null as string | null, nb: 'file:///nb' as string | null };
jest.mock('../../modules/tasmee-mic', () => ({
  noBackupDir: () => mockMic.nb,
  beginRecordingFile: (uri: string) => {
    mockMic.begun.push(uri);
    // The native side makes the folder, the WAV (here a stand-in of a few bytes past the header) and
    // an empty timeline beside it.
    mockFiles.set(uri, 'x'.repeat(100));
    mockFiles.set(uri.replace(/\.wav$/, '.json'), '[]');
    return true;
  },
  endRecordingFile: () => mockMic.ms,
  exportToDownloads: jest.fn(async () => mockMic.exported),
}));

import * as Sharing from 'expo-sharing';
import { exportToDownloads } from '../../modules/tasmee-mic';
import type { TasmeeRecord } from '../../src/domain/tasmee';
import {
  EXPORT_FOLDER,
  expiredIds,
  exportRecording,
  finishRecording,
  hasRecording,
  lastRecording,
  newRecordingId,
  purgeRecordings,
  readTimeline,
  removeAllRecordings,
  startRecording,
  timeOfAyah,
  usedSpace,
  wordAtTime,
} from '../../src/services/tasmeeRecordings';

beforeEach(() => {
  mockFiles.clear();
  mockMic.begun = [];
  mockMic.ms = 0;
  mockMic.exported = null;
  mockMic.nb = 'file:///nb';
});

const DAY = 24 * 3600 * 1000;

describe('«تسجيلات التسميع»', () => {
  it('keeps the recording and its timeline in the app’s own folder', () => {
    const id = newRecordingId(1_700_000_000_000);
    expect(startRecording(id)).toBe(true);
    expect(mockMic.begun[0]).toBe(`file:///nb/tasmee-rec/${id}.wav`);
    mockMic.ms = 61000;
    expect(finishRecording(id, [[0, 5, 0], [900, 5, 1]])).toBe(61000);
    expect(hasRecording(id)).toBe(true);
    expect(readTimeline(id)).toEqual([
      [0, 5, 0],
      [900, 5, 1],
    ]);
    expect(usedSpace()).toEqual({ count: 1, bytes: 100 });
  });

  // Mohamed, 19 Dec (1.2.8, 183): «مسجلش التسميع الي سمعته مش لاقي اي مقطع صوت». The folder was made through
  // expo-file-system, which refuses to create in the no-backup folder, so no recording ever started.
  it('starts a recording in the no-backup folder, which expo-file-system will not create in', () => {
    expect(mockFiles.size).toBe(0);
    expect(startRecording('t183')).toBe(true);
    expect(lastRecording()).toEqual({ started: true, ms: null, error: null });
    mockMic.ms = 4000;
    finishRecording('t183', [[0, 1, 0]]);
    expect(readTimeline('t183')).toEqual([[0, 1, 0]]);
    expect(lastRecording().ms).toBe(4000);
  });

  it('keeps them out of Android’s cloud backup: the no-backup folder, the documents only where it is absent', () => {
    startRecording('nb1');
    expect(mockMic.begun[0]).toBe('file:///nb/tasmee-rec/nb1.wav');
    mockMic.nb = null;
    startRecording('doc1');
    expect(mockMic.begun[1]).toBe('file:///doc/tasmee-rec/doc1.wav');
  });

  it('keeps nothing when nothing was recorded', () => {
    startRecording('t1');
    mockMic.ms = 0;
    expect(finishRecording('t1', [])).toBe(0);
    expect(hasRecording('t1')).toBe(false);
  });

  it('deletes recordings past the days chosen, never with «حتى أحذفه»', () => {
    const h: TasmeeRecord[] = [
      { at: 0, from: 0, to: 6, memo: 0, pron: 0, id: 'old', rec: true },
      { at: 20 * DAY, from: 0, to: 6, memo: 0, pron: 0, id: 'new', rec: true },
      { at: 0, from: 0, to: 6, memo: 0, pron: 0 },
    ];
    expect(expiredIds(h, 7, 31 * DAY)).toEqual(['old', 'new']);
    expect(expiredIds(h, 30, 31 * DAY)).toEqual(['old']);
    expect(expiredIds(h, 0, 999 * DAY)).toEqual([]);
    for (const id of ['old', 'new']) {
      startRecording(id);
      mockMic.ms = 1000;
      finishRecording(id, []);
    }
    expect(purgeRecordings(h, 30, 31 * DAY)).toEqual(['old']);
    expect(hasRecording('old')).toBe(false);
    expect(hasRecording('new')).toBe(true);
    removeAllRecordings();
    expect(usedSpace().count).toBe(0);
  });

  // Islamic review, 18 Dec: «يُحذف بعد المدة» must always hold, also once a record has left the
  // 30-item history (its file had no record left to expire it).
  it('deletes every recording no record keeps, but not one being made now', () => {
    for (const id of ['kept', 'orphan', 'live']) {
      startRecording(id);
      mockMic.ms = 1000;
      finishRecording(id, [[0, 1, 0]]);
    }
    const h: TasmeeRecord[] = [
      { at: 10 * DAY, from: 0, to: 6, memo: 0, pron: 0, id: 'kept', rec: true },
      { at: 10 * DAY, from: 0, to: 6, memo: 0, pron: 0, id: 'deleted', rec: false },
    ];
    expect(purgeRecordings(h, 30, 11 * DAY, 'live').sort()).toEqual(['orphan']);
    expect(hasRecording('kept')).toBe(true);
    expect(readTimeline('kept')).toEqual([[0, 1, 0]]);
    expect(hasRecording('live')).toBe(true);
    expect(hasRecording('orphan')).toBe(false);
    expect([...mockFiles.keys()].some((k) => k.includes('orphan'))).toBe(false);
    // Without `except`, nothing in the history keeps «live»: it goes too.
    expect(purgeRecordings(h, 30, 11 * DAY)).toEqual(['live']);
    expect(usedSpace().count).toBe(1);
  });

  it('exports to Download › درع المسلم, or opens the share sheet on older phones', async () => {
    startRecording('t2');
    mockMic.ms = 1000;
    finishRecording('t2', []);
    mockMic.exported = 'content://media/external/audio/media/9';
    expect(await exportRecording('t2', 'التسميع الفاتحة 1-7')).toBe('saved');
    expect(exportToDownloads).toHaveBeenLastCalledWith('file:///nb/tasmee-rec/t2.wav', 'التسميع الفاتحة 1-7.wav', EXPORT_FOLDER);
    expect(EXPORT_FOLDER).toBe('درع المسلم');
    mockMic.exported = null;
    expect(await exportRecording('t2', 'x')).toBe('shared');
    expect(Sharing.shareAsync).toHaveBeenCalledWith('file:///nb/tasmee-rec/t2.wav', { mimeType: 'audio/wav' });
    expect(await exportRecording('missing', 'x')).toBe('failed');
  });

  it('lights the word the engine was on at each moment, and finds where an ayah starts', () => {
    const tl = [
      [500, 5, 0],
      [1200, 5, 1],
      [2000, 6, 0],
    ] as const;
    expect(wordAtTime(tl, 0)).toBeNull();
    expect(wordAtTime(tl, 500)).toEqual({ g: 5, w: 0 });
    expect(wordAtTime(tl, 1999)).toEqual({ g: 5, w: 1 });
    expect(wordAtTime(tl, 9000)).toEqual({ g: 6, w: 0 });
    expect(timeOfAyah(tl, 6)).toBe(2000);
    expect(timeOfAyah(tl, 7)).toBeNull();
  });
});
