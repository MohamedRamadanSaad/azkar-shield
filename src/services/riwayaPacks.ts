/**
 * The riwaya packs: shipped inside the app (Mohamed, 15 Dec: «داخل التطبيق», no server), and
 * unpacked under the app's documents (riwayat/<id>/) the first time a riwaya is chosen, then read
 * from there. The pack must match the SHA-256 in data/riwayatPacks.ts, and every file inside it
 * the SHA-256 of its manifest; anything else is thrown away. No internet is ever needed.
 */
import { Asset } from 'expo-asset';
import { Directory, File, Paths } from 'expo-file-system';
import * as Font from 'expo-font';
import { packOf, riwayaFontFamily, riwayaOf, type RiwayaId } from '../domain/riwayat';
import { sha256Hex } from '../lib/sha256';
import { readStoredZip } from '../lib/storedZip';
import type { MushafLine } from './quranText';

/** The packs in the app, as the King Fahd Complex published them (text and font unchanged). */
const BUNDLED: Readonly<Record<string, number>> = {
  shubah: require('../../assets/riwayat/riwaya-shubah-v1.zip'),
  warsh: require('../../assets/riwayat/riwaya-warsh-v1.zip'),
  qalun: require('../../assets/riwayat/riwaya-qalun-v1.zip'),
  duri: require('../../assets/riwayat/riwaya-duri-v1.zip'),
  bazzi: require('../../assets/riwayat/riwaya-bazzi-v1.zip'),
};

/** The pack's bytes, read from the app itself. Exported for tests. */
export async function bundledPack(id: RiwayaId): Promise<Uint8Array> {
  const mod = BUNDLED[id];
  if (mod === undefined) throw new Error('broken' satisfies PackError);
  const asset = Asset.fromModule(mod);
  await asset.downloadAsync();
  return new File(asset.localUri ?? asset.uri).bytes();
}

export type PackState = 'absent' | 'downloading' | 'ready' | 'failed';
export type PackError = 'network' | 'checksum' | 'broken';

const root = () => new Directory(Paths.document, 'riwayat');
const dirOf = (id: RiwayaId) => new Directory(root(), id);
const manifestOf = (id: RiwayaId) => new File(dirOf(id), 'manifest.json');

interface Manifest {
  readonly id: string;
  readonly version: number;
  readonly font: string;
  readonly files: Record<string, string>;
}

const busy = new Map<RiwayaId, Promise<void>>();
const pagesCache = new Map<RiwayaId, { page: number; lines: MushafLine[] }[]>();
const loadedFonts = new Set<RiwayaId>();

/** Whether a riwaya can be read now (Hafs always can). */
export function isReady(id: RiwayaId): boolean {
  if (id === 'hafs') return true;
  try {
    const m = manifestOf(id);
    if (!m.exists) return false;
    const man = JSON.parse(m.textSync()) as Manifest;
    return man.version === packOf(id)?.version && Object.keys(man.files).every((f) => new File(dirOf(id), f).exists);
  } catch {
    return false;
  }
}

export const isDownloading = (id: RiwayaId): boolean => busy.has(id);

/** Bytes a downloaded riwaya takes on the phone. */
export function sizeOnPhone(id: RiwayaId): number {
  try {
    const d = dirOf(id);
    return d.exists ? (d.size ?? 0) : 0;
  } catch {
    return 0;
  }
}

/** Unpacks and checks a pack; throws a PackError. Exported for tests. */
export function unpack(id: RiwayaId, zip: Uint8Array): Map<string, Uint8Array> {
  const pack = packOf(id);
  if (!pack || sha256Hex(zip) !== pack.sha256) throw new Error('checksum' satisfies PackError);
  let files: Map<string, Uint8Array>;
  let man: Manifest;
  try {
    files = readStoredZip(zip);
    man = JSON.parse(new TextDecoder('utf-8').decode(files.get('manifest.json'))) as Manifest;
  } catch {
    throw new Error('broken' satisfies PackError);
  }
  if (man.id !== id || man.version !== pack.version || man.font !== riwayaOf(id).font) throw new Error('broken' satisfies PackError);
  for (const [name, sum] of Object.entries(man.files)) {
    const b = files.get(name);
    if (!b || sha256Hex(b) !== sum) throw new Error('checksum' satisfies PackError);
  }
  return files;
}

/** Checks and unpacks a riwaya from the app (once); a second call while one runs waits for it. */
export function download(id: RiwayaId): Promise<void> {
  const running = busy.get(id);
  if (running) return running;
  const pack = packOf(id);
  if (!pack) return Promise.resolve();
  const job = (async () => {
    const r = root();
    if (!r.exists) r.create({ intermediates: true, idempotent: true });
    const files = unpack(id, await bundledPack(id));
    const d = dirOf(id);
    if (d.exists) d.delete();
    d.create({ intermediates: true, idempotent: true });
    // The manifest last: a riwaya counts as ready only once every file is written.
    for (const [name, bytes] of files) if (name !== 'manifest.json') await new File(d, name).write(bytes);
    await new File(d, 'manifest.json').write(files.get('manifest.json') as Uint8Array);
    pagesCache.delete(id);
  })().finally(() => busy.delete(id));
  busy.set(id, job);
  return job;
}

/** Deletes a downloaded riwaya from the phone. */
export function remove(id: RiwayaId): void {
  if (id === 'hafs') return;
  pagesCache.delete(id);
  try {
    const d = dirOf(id);
    if (d.exists) d.delete();
  } catch {
    // already gone
  }
}

/** Loads the riwaya's own font (the Complex's file, unchanged) so its letters draw as published. */
export async function loadRiwayaFont(id: RiwayaId): Promise<string> {
  const family = riwayaFontFamily(id);
  if (id === 'hafs' || loadedFonts.has(id)) return family;
  await Font.loadAsync({ [family]: { uri: new File(dirOf(id), riwayaOf(id).font).uri } });
  loadedFonts.add(id);
  return family;
}

/** One page of a downloaded riwaya, as the mushaf draws it. */
export async function riwayaPageLines(id: RiwayaId, page: number): Promise<MushafLine[]> {
  let pages = pagesCache.get(id);
  if (!pages) {
    pages = JSON.parse(await new File(dirOf(id), 'mushaf.json').text()) as { page: number; lines: MushafLine[] }[];
    pagesCache.set(id, pages);
  }
  return pages[page - 1]?.lines ?? [];
}

const sources = new Map<RiwayaId, { page: (n: number) => Promise<MushafLine[]> }>();
/** The riwaya's pages as the mushaf view reads them (one object per riwaya, so its pages stay cached). */
export function riwayaSource(id: RiwayaId): { page: (n: number) => Promise<MushafLine[]> } {
  let s = sources.get(id);
  if (!s) sources.set(id, (s = { page: (n) => riwayaPageLines(id, n) }));
  return s;
}

const surasCache = new Map<RiwayaId, number[]>();
/** Each sura's ayah count in this riwaya (its own count, from the Complex's file). */
export async function riwayaSuras(id: RiwayaId): Promise<number[]> {
  let s = surasCache.get(id);
  if (!s) {
    s = JSON.parse(await new File(dirOf(id), 'suras.json').text()) as number[];
    surasCache.set(id, s);
  }
  return s;
}
