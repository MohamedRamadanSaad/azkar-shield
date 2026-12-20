/**
 * The bundled database behind services/quranText. On first use it is copied
 * from the app's assets into the app's database folder (expo-sqlite), then
 * opened read-only. The file name carries the text and tafsir checksums, so a new build of
 * the database replaces the old copy, and the old copy is then deleted (it is about 12 MB).
 */
import { Directory, File } from 'expo-file-system';
import * as SQLite from 'expo-sqlite';
import { QURAN_SOURCE, SARF_SOURCE, TAFSIR_SOURCE, TAJWEED_SOURCE, type TafsirId } from '../data/quranMeta';
import type { SarfRow, SarfSeg } from '../domain/sarf';
import { countRules, type AyahText, type MushafLine, type QuranText, type TajweedRuns } from './quranText';

// The checksums: a new text, tafsir or corpus, or new tajweed cuts (ligature_safe.py), gives a new file
// name, so the old copy is not reused.
const NAME = `quran-${QURAN_SOURCE.checksum.slice(0, 10)}-${QURAN_SOURCE.layout.slice(0, 8)}-${TAFSIR_SOURCE.checksum.slice(0, 10)}-${SARF_SOURCE.checksum.slice(0, 8)}-${TAJWEED_SOURCE.placed.slice(0, 8)}-${TAJWEED_SOURCE.ligatures.slice(0, 6)}.db`;

/** Copies left by earlier builds of the database (another quran-*.db in the same folder). */
export const oldCopies = (names: readonly string[], current = NAME) => names.filter((n) => /^quran-[0-9a-f-]+\.db$/.test(n) && n !== current);

function dropOldCopies() {
  try {
    const at = String(SQLite.defaultDatabaseDirectory ?? '');
    if (!at) return;
    const dir = new Directory(at.startsWith('file:') ? at : `file://${at}`);
    const names = dir.list().filter((x): x is File => x instanceof File).map((f) => f.name);
    for (const n of oldCopies(names)) SQLite.deleteDatabaseAsync(n).catch(() => undefined);
  } catch {
    // Nothing to tidy, or the folder is not readable: the old copy only takes room.
  }
}

let opening: Promise<SQLite.SQLiteDatabase> | null = null;
function db(): Promise<SQLite.SQLiteDatabase> {
  if (!opening) {
    opening = (async () => {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      await SQLite.importDatabaseFromAssetAsync(NAME, { assetId: require('../../assets/quran/quran.db') });
      const opened = await SQLite.openDatabaseAsync(NAME, { useNewConnection: true });
      dropOldCopies();
      return opened;
    })();
    opening.catch(() => {
      opening = null;
    });
  }
  return opening;
}

export const sqliteQuran: QuranText = {
  async ayahs(gs) {
    if (!gs.length) return [];
    const d = await db();
    const lo = Math.min(...gs);
    const hi = Math.max(...gs);
    const rows = await d.getAllAsync<AyahText>(
      `SELECT g, sura, aya, page, text, bismillah FROM ayahs WHERE riwaya = ? AND g BETWEEN ? AND ?`,
      QURAN_SOURCE.riwaya,
      lo,
      hi,
    );
    const by = new Map(rows.map((r) => [r.g, r]));
    return gs.map((g) => by.get(g)).filter((r): r is AyahText => !!r);
  },
  async page(n) {
    const d = await db();
    const rows = await d.getAllAsync<{ kind: MushafLine['k']; sura: number | null; text: string | null; pieces: string | null; width: number; shown: string | null; shown_width: number | null; tajweed: string | null }>(
      `SELECT kind, sura, text, pieces, width, shown, shown_width, tajweed FROM mushaf WHERE riwaya = ? AND page = ? ORDER BY line`,
      QURAN_SOURCE.riwaya,
      n,
    );
    return rows.map((r): MushafLine =>
      r.kind === 'sura'
        ? { k: 'sura', s: r.sura ?? 0, t: r.text ?? '', w: r.width }
        : r.kind === 'bsm'
          ? { k: 'bsm', t: r.text ?? '', w: r.width }
          : {
              k: 'txt',
              p: JSON.parse(r.pieces ?? '[]'),
              w: r.width,
              ...(r.shown ? { d: JSON.parse(r.shown), dw: r.shown_width ?? r.width } : {}),
              ...(r.tajweed ? { j: JSON.parse(r.tajweed) as TajweedRuns } : {}),
            },
    );
  },
  async tafsir(g, source: TafsirId = 'muyassar') {
    const d = await db();
    const row = await d.getFirstAsync<{ text: string }>(`SELECT text FROM tafsir WHERE source = ? AND g = ?`, source, g);
    return row?.text ?? '';
  },
  async sarf(g) {
    const d = await db();
    const rows = await d.getAllAsync<{ tokens: string; segs: string }>(`SELECT tokens, segs FROM sarf WHERE g = ? ORDER BY row`, g);
    return rows.map((r): SarfRow => ({ tokens: r.tokens.split(',').map(Number), segs: JSON.parse(r.segs) as SarfSeg[] }));
  },
  async tajweed(g) {
    const d = await db();
    const row = await d.getFirstAsync<{ rules: string }>(`SELECT rules FROM tajweed WHERE g = ?`, g);
    return row ? [...new Set(row.rules.split(',').map(Number))] : [];
  },
  async tajweedCounts(g) {
    const d = await db();
    const row = await d.getFirstAsync<{ rules: string }>(`SELECT rules FROM tajweed WHERE g = ?`, g);
    return countRules(row ? row.rules.split(',').map(Number) : []);
  },
  async tajweedRuns(g) {
    const d = await db();
    const row = await d.getFirstAsync<{ spans: string }>(`SELECT spans FROM tajweed WHERE g = ?`, g);
    return row ? (JSON.parse(row.spans) as [number, number, number][]) : [];
  },
};
