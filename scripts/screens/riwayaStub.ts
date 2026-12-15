/**
 * The screens gallery's stand-in for services/riwayaPacks (metro.config.js points it
 * here): Warsh is "downloaded", read from the pack mushaf.py built locally
 * (scripts/quran/riwayat/warsh/, not in git: run `python3 scripts/quran/mushaf.py warsh`).
 * Its font is loaded by the gallery under the family the app gives it.
 */
import type { RiwayaId } from '../../src/domain/riwayat';
import type { MushafLine } from '../../src/services/quranText';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const pages = require('../quran/riwayat/warsh/mushaf.json') as { page: number; lines: MushafLine[] }[];
// eslint-disable-next-line @typescript-eslint/no-require-imports
const suras = require('../quran/riwayat/warsh/suras.json') as number[];

export const RIWAYAT_BASE_URL = '';
export const isReady = (id: RiwayaId) => id === 'hafs' || id === 'warsh';
export const isDownloading = () => false;
export const sizeOnPhone = () => 0;
export const unpack = () => new Map();
export const download = async () => undefined;
export const remove = () => undefined;
export const loadRiwayaFont = async (id: RiwayaId) => `KFGQPC-${id}`;
export const riwayaPageLines = async (_id: RiwayaId, n: number) => pages[n - 1]?.lines ?? [];
const source = { page: async (n: number) => pages[n - 1]?.lines ?? [] };
export const riwayaSource = () => source;
export const riwayaSuras = async () => suras;
