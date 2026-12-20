/**
 * The screens gallery's stand-in for services/tasmeeRecordings (the files and MediaStore are
 * native): one recording, «g1», kept for the player and history pages, with a timeline that
 * walks al-Baqara 142–143 on page 22.
 */
import type { TasmeeRecord } from '../../src/domain/tasmee';
import type { TimelineStep } from '../../src/domain/tasmeeTimeline';

export type { TimelineStep } from '../../src/domain/tasmeeTimeline';
export { timeOfAyah, wordAtTime } from '../../src/domain/tasmeeTimeline';
export const EXPORT_FOLDER = 'درع المسلم';

const kept = new Set(['g1']);
export const audioFile = (id: string) => ({ uri: `gallery://${id}.wav`, exists: kept.has(id) });
export const newRecordingId = (now: number) => `t${now}`;
export const startRecording = () => true;
export const finishRecording = (id: string) => (kept.add(id), 95000);
export const hasRecording = (id: string) => kept.has(id);
export const readTimeline = (): TimelineStep[] => [
  [0, 148, 0],
  [800, 148, 1],
  [1600, 148, 2],
  [2400, 148, 3],
  [3200, 148, 4],
  [4000, 149, 0],
];
export const removeRecording = (id: string) => void kept.delete(id);
export const removeAllRecordings = () => kept.clear();
export const usedSpace = () => ({ count: kept.size, bytes: kept.size * 3_040_000 });
export const expiredIds = (_h: readonly TasmeeRecord[]) => [] as string[];
export const purgeRecordings = (_h: readonly TasmeeRecord[]) => [] as string[];
export const exportRecording = async () => 'saved' as const;
export const shareRecording = async () => 'shared' as const;
export const hasDiag = (id: string) => kept.has(id);
export const saveDiag = () => true;
export const shareDiag = async () => 'shared' as const;
export const lastCompression = () => null;
export const compress = async () => true;
