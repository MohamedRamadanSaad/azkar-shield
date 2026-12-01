/**
 * The bundled database behind services/quranText. On first use it is copied
 * from the app's assets into the app's database folder (expo-sqlite), then
 * opened read-only. The file name carries the text and tafsir checksums, so a new build of
 * the database replaces the old copy.
 */
import * as SQLite from 'expo-sqlite';
import { QURAN_SOURCE, TAFSIR_SOURCE } from '../data/quranMeta';
import type { AyahText, MushafLine, QuranText } from './quranText';

// Both checksums: a new text or a new tafsir gives a new file name, so the old copy is not reused.
const NAME = `quran-${QURAN_SOURCE.checksum.slice(0, 10)}-${QURAN_SOURCE.layout.slice(0, 8)}-${TAFSIR_SOURCE.checksum.slice(0, 10)}.db`;

let opening: Promise<SQLite.SQLiteDatabase> | null = null;
function db(): Promise<SQLite.SQLiteDatabase> {
  if (!opening) {
    opening = (async () => {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      await SQLite.importDatabaseFromAssetAsync(NAME, { assetId: require('../../assets/quran/quran.db') });
      return SQLite.openDatabaseAsync(NAME, { useNewConnection: true });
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
    const rows = await d.getAllAsync<{ kind: MushafLine['k']; sura: number | null; text: string | null; pieces: string | null; width: number; shown: string | null; shown_width: number | null }>(
      `SELECT kind, sura, text, pieces, width, shown, shown_width FROM mushaf WHERE riwaya = ? AND page = ? ORDER BY line`,
      QURAN_SOURCE.riwaya,
      n,
    );
    return rows.map((r): MushafLine =>
      r.kind === 'sura'
        ? { k: 'sura', s: r.sura ?? 0, t: r.text ?? '', w: r.width }
        : r.kind === 'bsm'
          ? { k: 'bsm', t: r.text ?? '', w: r.width }
          : r.shown
            ? { k: 'txt', p: JSON.parse(r.pieces ?? '[]'), w: r.width, d: JSON.parse(r.shown), dw: r.shown_width ?? r.width }
            : { k: 'txt', p: JSON.parse(r.pieces ?? '[]'), w: r.width },
    );
  },
  async tafsir(g) {
    const d = await db();
    const row = await d.getFirstAsync<{ text: string }>(`SELECT text FROM tafsir WHERE source = 'muyassar' AND g = ?`, g);
    return row?.text ?? '';
  },
};
