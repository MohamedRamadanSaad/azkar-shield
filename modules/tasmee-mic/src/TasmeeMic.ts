/**
 * «التسميع»: the phone's microphone as 16 kHz PCM for the on-device recitation engine. Android
 * only; absent on iOS, on the web and in tests, where `available` is false and nothing records.
 * Nothing is sent. Each 100 ms chunk is handed to the engine; when the reader chose to keep his
 * recordings, the same samples are also written natively to a WAV file in the app's private folder.
 */
import { requireOptionalNativeModule } from 'expo';

interface Native {
  granted(): boolean;
  start(sampleRate: number): boolean;
  stop(): void;
  privateDir?(): string | null;
  beginFile?(path: string): boolean;
  endFile?(): number;
  exportAudio?(path: string, name: string, folder: string): Promise<string | null>;
  writeText?(path: string, text: string): boolean;
  encodeM4a?(src: string, dst: string): Promise<boolean>;
  shareCopy?(path: string, name: string): Promise<string | null>;
  zipToShare?(paths: string[], names: string[], name: string): Promise<string | null>;
  decodeToPcm?(src: string, dst: string): Promise<number>;
  addListener(event: 'onPcm', fn: (e: { data: string; rate: number; db: number }) => void): { remove(): void };
  addListener(event: 'onMicError', fn: (e: { message: string }) => void): { remove(): void };
}

const native = requireOptionalNativeModule<Native>('TasmeeMic');

export const micAvailable = !!native;

const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
const LOOKUP = (() => {
  const t = new Uint8Array(128);
  for (let i = 0; i < B64.length; i++) t[B64.charCodeAt(i)] = i;
  return t;
})();

/** Little-endian 16-bit PCM in base64, as samples from -1 to 1. */
export function pcmFromBase64(b64: string): Float32Array {
  const clean = b64.replace(/=+$/, '');
  const bytes = new Uint8Array(Math.floor((clean.length * 3) / 4));
  let o = 0;
  for (let i = 0; i < clean.length; i += 4) {
    const a = LOOKUP[clean.charCodeAt(i)];
    const b = LOOKUP[clean.charCodeAt(i + 1)];
    const c = i + 2 < clean.length ? LOOKUP[clean.charCodeAt(i + 2)] : 0;
    const d = i + 3 < clean.length ? LOOKUP[clean.charCodeAt(i + 3)] : 0;
    const n = (a << 18) | (b << 12) | (c << 6) | d;
    if (o < bytes.length) bytes[o++] = (n >> 16) & 255;
    if (o < bytes.length) bytes[o++] = (n >> 8) & 255;
    if (o < bytes.length) bytes[o++] = n & 255;
  }
  const out = new Float32Array(bytes.length >> 1);
  for (let i = 0; i < out.length; i++) {
    let v = bytes[2 * i] | (bytes[2 * i + 1] << 8);
    if (v >= 0x8000) v -= 0x10000;
    out[i] = v / 32768;
  }
  return out;
}

export const micGranted = () => native?.granted() ?? false;

/** Starts the microphone; `onChunk` gets each 100 ms of samples and its level in dBFS. False when it cannot start. */
export function startMic(onChunk: (samples: Float32Array, rate: number, db: number) => void, onError: (message: string) => void): (() => void) | null {
  if (!native) return null;
  const a = native.addListener('onPcm', (e) => onChunk(pcmFromBase64(e.data), e.rate, e.db));
  const b = native.addListener('onMicError', (e) => onError(e.message));
  if (!native.start(16000)) {
    a.remove();
    b.remove();
    return null;
  }
  return () => {
    native.stop();
    a.remove();
    b.remove();
  };
}

/** A path the native side can open, from an expo-file-system uri. */
const plain = (uri: string) => decodeURI(uri.replace(/^file:\/\//, ''));

/**
 * The app's no-backup folder as a file uri (Android's Auto Backup leaves it out), or null where
 * the native module is absent.
 */
export const noBackupDir = (): string | null => {
  try {
    const p = native?.privateDir?.();
    return p ? `file://${encodeURI(p)}` : null;
  } catch {
    return null;
  }
};

/** Starts keeping the microphone's samples in a WAV file (kept across pause and resume). False when it cannot. */
export const beginRecordingFile = (uri: string): boolean => {
  try {
    return native?.beginFile?.(plain(uri)) ?? false;
  } catch {
    return false;
  }
};

/** Ends the kept recording; its length in milliseconds (0 when there was none). */
export const endRecordingFile = (): number => {
  try {
    return native?.endFile?.() ?? 0;
  } catch {
    return 0;
  }
};

/** Copies a kept recording to Download/<folder> (Android 10 and later); null when the phone is older or it failed. */
export async function exportToDownloads(uri: string, name: string, folder: string): Promise<string | null> {
  try {
    return (await native?.exportAudio?.(plain(uri), name, folder)) ?? null;
  } catch {
    return null;
  }
}

/** The WAV as AAC (.m4a, about an eighth of its size); false when the phone cannot, and the WAV is kept. */
export async function compressRecording(wav: string, m4a: string): Promise<boolean> {
  try {
    return (await native?.encodeM4a?.(plain(wav), plain(m4a))) ?? false;
  } catch {
    return false;
  }
}

const asUri = (p: string | null | undefined) => (p ? `file://${encodeURI(p)}` : null);

/** A copy under the app's cache, named `name`, that the share sheet can reach; null when it failed. */
export async function copyForShare(uri: string, name: string): Promise<string | null> {
  try {
    return asUri(await native?.shareCopy?.(plain(uri), name));
  } catch {
    return null;
  }
}

/** Several files in one zip under the app's cache, for sharing; null when it failed. */
export async function zipForShare(uris: string[], names: string[], name: string): Promise<string | null> {
  try {
    return asUri(await native?.zipToShare?.(uris.map(plain), names, name));
  } catch {
    return null;
  }
}

/** Writes a text file where only the native side may create one; false when it cannot (or no native module). */
export const writeTextFile = (uri: string, text: string): boolean => {
  try {
    return native?.writeText?.(plain(uri), text) ?? false;
  } catch {
    return false;
  }
};

/**
 * A kept recording as raw 16-bit little-endian mono PCM in `dst` (both expo-file-system uris), to listen to
 * it again with the engine. Its sample rate, or 0 when the phone cannot.
 */
export async function decodeRecording(src: string, dst: string): Promise<number> {
  try {
    return (await native?.decodeToPcm?.(plain(src), plain(dst))) ?? 0;
  } catch {
    return 0;
  }
}
