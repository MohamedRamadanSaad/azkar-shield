/** Local persistence. Everything stays on the device. */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { AZKAR } from '../data/azkar';
import { EMPTY_PROGRESS, sanitizeProgress } from '../domain/progress';
import { DEFAULT_MISBAHA, sanitizeMisbaha, type MisbahaState } from '../domain/misbaha';
import { sleepOf, type SleepProgress } from '../domain/sleepAzkar';
import { mergeSettings } from '../domain/settings';
import type { ProgressState, Settings } from '../domain/types';
import { asItIsNow } from './iphonePaths';

export const STORAGE_KEYS = {
  progress: 'azkar.progress.v1',
  settings: 'azkar.settings.v1',
  misbaha: 'misbaha.v1',
  sleep: 'sleep.v1',
} as const;

async function readJson(key: string): Promise<unknown> {
  try {
    const raw = await AsyncStorage.getItem(key);
    return raw ? JSON.parse(asItIsNow(raw)) : undefined;
  } catch {
    return undefined;
  }
}

export async function loadProgress(): Promise<ProgressState> {
  const raw = await readJson(STORAGE_KEYS.progress);
  return raw === undefined ? EMPTY_PROGRESS : sanitizeProgress(raw, AZKAR);
}

export async function saveProgress(state: ProgressState): Promise<void> {
  await AsyncStorage.setItem(STORAGE_KEYS.progress, JSON.stringify(state));
}

export async function loadSettings(): Promise<Settings> {
  return mergeSettings(await readJson(STORAGE_KEYS.settings));
}

export async function saveSettings(settings: Settings): Promise<void> {
  await AsyncStorage.setItem(STORAGE_KEYS.settings, JSON.stringify(settings));
}

export async function loadMisbaha(): Promise<MisbahaState> {
  const raw = await readJson(STORAGE_KEYS.misbaha);
  return raw === undefined ? DEFAULT_MISBAHA : sanitizeMisbaha(raw);
}

export async function saveMisbaha(state: MisbahaState): Promise<void> {
  await AsyncStorage.setItem(STORAGE_KEYS.misbaha, JSON.stringify(state));
}

/** «أذكار النوم»: what was said this night. */
export async function loadSleep(now: Date): Promise<SleepProgress> {
  return sleepOf(await readJson(STORAGE_KEYS.sleep), now);
}

export async function saveSleep(p: SleepProgress): Promise<void> {
  await AsyncStorage.setItem(STORAGE_KEYS.sleep, JSON.stringify(p));
}
