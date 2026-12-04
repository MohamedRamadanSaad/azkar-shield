#!/usr/bin/env node
/**
 * Builds the bundled Quran database for «القرآن الكريم» and «ورد الختمة».
 *
 *   python3 scripts/quran/mushaf.py        first: the pages and lines (mushaf.json)
 *   python3 scripts/quran/kashida.py       then: how each line is drawn, lengthened
 *                                          with tatweel like the printed mushaf (kashida.json)
 *   node scripts/quran/build.mjs           build, and fail if the text changed
 *   node scripts/quran/build.mjs --pin     only when the source is changed on purpose
 *
 * The text is the King Fahd Glorious Quran Printing Complex's own: its digitally
 * signed Word copy of the Madinah mushaf (Hafs, v3.0), set line by line and page
 * by page, read into scripts/quran/mushaf.json by mushaf.py and shown in the
 * Complex's Hafs font (assets/fonts/KFGQPC-Hafs-V30.ttf, bundled unchanged; its
 * licence allows use, copying and distribution, not selling or modifying).
 * Pages, sajdas and sura names come from that copy too; the hizb quarters and the
 * Latin sura names come from Tanzil's metadata (CC BY 3.0), checked against the
 * quarter signs (۞) in the Complex's text.
 *
 * Outputs:
 *   assets/quran/quran.db      every ayah with its page, juz and hizb quarter;
 *                              every mushaf line (table mushaf); التفسير الميسر;
 *                              sources and checksums in `meta`. One `riwaya`
 *                              column, so a second riwaya can be added as rows.
 *   src/data/quranMeta.ts      the divisions the plan logic needs (no text).
 *   scripts/quran/sample.json  a few pages for the screen gallery and the tests.
 *
 * التفسير الميسر (King Fahad Quran Complex) is Tanzil's copy (ar.muyassar.txt):
 * Tanzil's terms for translations allow non-commercial use, and this app is free
 * with no ads or purchases. It is copied unchanged, checked against
 * scripts/quran/TAFSIR_CHECKSUM.
 *
 * Kashida: each mushaf line also has `shown`, the same line with tatweels added
 * at word joins so it fills the page width without wide gaps. The build checks
 * that `shown` is the line with only U+0640 added; ayahs, copying and search
 * use the text, never `shown`.
 *
 * The Quran text is never edited here: a checksum over every ayah and every
 * mushaf line is compared with scripts/quran/CHECKSUM, and the build fails on
 * any difference.
 */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..', '..');
const SOURCE = join(HERE, 'source');
const RIWAYA = 'hafs';
const PIN = process.argv.includes('--pin');

const unescape = (s) =>
  s.replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
const attrs = (tag) => Object.fromEntries([...tag.matchAll(/(\w+)="([^"]*)"/g)].map((m) => [m[1], unescape(m[2])]));
const fail = (msg) => {
  console.error(`quran build: ${msg}`);
  process.exit(1);
};
const sha = (s) => createHash('sha256').update(s).digest('hex');
const pinned = (file, sum, what) => {
  const path = join(HERE, file);
  if (PIN) return writeFileSync(path, `${sum}\n`);
  if (!existsSync(path)) fail(`scripts/quran/${file} is missing (run once with --pin)`);
  if (readFileSync(path, 'utf8').trim() !== sum) fail(`${what} changed: checksum ${sum}`);
};

// --- Tanzil metadata: sura sizes, Latin names, hizb quarters -----------------
const metaXml = readFileSync(join(SOURCE, 'quran-data.xml'), 'utf8');
const metaAttr = (metaXml.match(/<quran ([^>]*)>/) ?? [])[1];
const metaInfo = metaAttr ? attrs(metaAttr) : {};
if (metaInfo.license !== 'cc-by') fail('the metadata licence is not cc-by');
const list = (tag) => [...metaXml.matchAll(new RegExp(`<${tag} ([^>]*?)/>`, 'g'))].map((m) => attrs(m[1]));
const tSuras = list('sura').map((s) => ({ ayas: Number(s.ayas), start: Number(s.start), tname: s.tname, place: s.type === 'Medinan' ? 'madani' : 'makki' }));
if (tSuras.length !== 114) fail('expected 114 suras');
const indexOf = (sura, aya) => tSuras[sura - 1].start + aya - 1;
const tQuarters = list('quarter').map((x) => indexOf(Number(x.sura), Number(x.aya)));
if (tQuarters.length !== 240) fail('expected 240 quarters');

// --- The text (King Fahd Complex) ------------------------------------------
const MUSHAF = JSON.parse(readFileSync(join(HERE, 'mushaf.json'), 'utf8'));
const KASHIDA = JSON.parse(readFileSync(join(HERE, 'kashida.json'), 'utf8'));
/** True when `shown` is `text` with only tatweels added. */
const onlyTatweels = (text, shown) => {
  let i = 0;
  for (const ch of shown) {
    if (i < text.length && ch === text[i]) i++;
    else if (ch !== '\u0640') return false;
  }
  return i === text.length;
};
const shownOf = (page, idx, line) => {
  const k = KASHIDA[page]?.[idx];
  if (!k) return null;
  if (line.k !== 'txt' || k.p.length !== line.p.length) fail(`kashida.json does not match page ${page} line ${idx + 1}`);
  k.p.forEach(([g, t], j) => (g !== line.p[j][0] || !onlyTatweels(line.p[j][1], t)) && fail(`kashida on page ${page} line ${idx + 1} changes more than tatweels`));
  return k;
};
if (MUSHAF.length !== 604) fail('mushaf.json must have 604 pages (run scripts/quran/mushaf.py)');
const raw = Array.from({ length: 6236 }, () => '');
const pageStarts = [];
const sajdas = [];
const rubSigns = [];
const basmalas = new Map();
const headers = new Map();
let current = 0;
for (const { page, lines } of MUSHAF) {
  let first = null;
  for (const l of lines) {
    if (l.k === 'sura') {
      current = l.s;
      headers.set(l.s, l.t);
    } else if (l.k === 'bsm') basmalas.set(current, l.t);
    else
      for (const [g, t] of l.p) {
        if (first === null) first = g;
        raw[g] += t;
        if (t.includes('۩') && !sajdas.includes(g)) sajdas.push(g);
        if (t.trimStart().startsWith('۞')) rubSigns.push(g);
      }
  }
  if (first === null) fail(`page ${page} has no ayah`);
  pageStarts.push(first);
}
pageStarts.forEach((x, i) => i && x <= pageStarts[i - 1] && fail('pages out of order'));
if (sajdas.length !== 15) fail(`expected 15 sajdas, found ${sajdas.length}`);
if (headers.size !== 114) fail('expected 114 sura headers');

// The ayah as stored, copied and shared: without its end mark (U+06DD and its
// number, which the font draws) and the quarter sign before it. Nothing else.
const textOf = (r) => r.replace(/^\s*۞\s*/, '').replace(/ ۝[٠-٩]+\s*$/, '').trim();
const ayahs = [];
for (let sura = 1; sura <= 114; sura++)
  for (let aya = 1; aya <= tSuras[sura - 1].ayas; aya++) {
    const g = indexOf(sura, aya);
    const r = raw[g];
    const num = (r.match(/۝([٠-٩]+)\s*$/) ?? [])[1];
    const n = num ? Number([...num].map((c) => '٠١٢٣٤٥٦٧٨٩'.indexOf(c)).join('')) : 0;
    if (n !== aya) fail(`${sura}:${aya} ends with the number ${n}`);
    ayahs.push({ sura, aya, text: textOf(r), bismillah: sura === 1 || sura === 9 ? '' : basmalas.get(sura) ?? '' });
    if (sura !== 1 && sura !== 9 && !basmalas.get(sura)) fail(`no basmala for sura ${sura}`);
  }
if (ayahs.length !== 6236) fail(`expected 6236 ayahs, found ${ayahs.length}`);

// Sura names as the Complex heads them («سُورَةُ إِبۡرَاهِيمَ» → «إبراهيم»):
// the header without «سورة» and without vowel and Quranic marks.
const MARKS = /[ً-ٰٟۖ-ۭ࣓-ࣿـ]/g;
// Alif with a separate maddah is آ in a plain name («آل عمران»): join it before the marks go.
const suraName = (s) => headers.get(s).replace(/\u0627\u0653/g, '\u0622').replace(MARKS, '').replace(/^سورة\s+/, '').trim();

// The hizb quarters: Tanzil's, except where the Complex's own quarter sign (۞)
// stands at a neighbouring ayah; then the sign wins.
const quarterStarts = tQuarters.map((q) => rubSigns.find((r) => r !== q && Math.abs(r - q) <= 2 && !tQuarters.includes(r)) ?? q);
const moved = quarterStarts.filter((q, i) => q !== tQuarters[i]);
rubSigns.forEach((r) => !quarterStarts.includes(r) && fail(`quarter sign at ayah ${r} matches no quarter`));
quarterStarts.forEach((x, i) => i && x <= quarterStarts[i - 1] && fail('quarters out of order'));
const juzStarts = quarterStarts.filter((_, i) => i % 8 === 0);

const layout = sha(JSON.stringify(KASHIDA));
const checksum = sha(
  ayahs.map((a) => `${a.sura}|${a.aya}|${a.bismillah}|${a.text}\n`).join('') +
    MUSHAF.map((p) => p.lines.map((l) => `${p.page}|${l.k}|${l.t ?? JSON.stringify(l.p)}\n`).join('')).join(''),
);
pinned('CHECKSUM', checksum, 'the Quran text');

// --- التفسير الميسر --------------------------------------------------------
const tafsirRaw = readFileSync(join(SOURCE, 'ar.muyassar.txt'), 'utf8');
const tafsirFooter = (tafsirRaw.match(/#\s*-{10,}[\s\S]*$/) ?? [])[0]?.trim();
if (!tafsirFooter || !tafsirFooter.includes('ID: ar.muyassar')) fail('the tafsir file footer is missing');
const tafsirUpdated = (tafsirFooter.match(/Last Update:\s*([^\n]+)/) ?? [])[1]?.trim() ?? '';
const tafsir = tafsirRaw
  .split('\n')
  .filter((l) => /^\d+\|\d+\|/.test(l))
  .map((l) => {
    const [sura, aya, ...rest] = l.split('|');
    return { sura: Number(sura), aya: Number(aya), text: rest.join('|') };
  });
if (tafsir.length !== 6236) fail(`expected 6236 tafsir entries, found ${tafsir.length}`);
tafsir.forEach((t, i) => (t.sura !== ayahs[i].sura || t.aya !== ayahs[i].aya) && fail(`tafsir entry ${i} is ${t.sura}:${t.aya}`));
const tafsirSum = sha(tafsir.map((t) => `${t.sura}|${t.aya}|${t.text}\n`).join(''));
pinned('TAFSIR_CHECKSUM', tafsirSum, 'the tafsir text');

const lastStartAtOrBefore = (xs, g) => {
  let lo = 0;
  let hi = xs.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (xs[mid] <= g) lo = mid;
    else hi = mid - 1;
  }
  return lo + 1;
};

// --- The database -----------------------------------------------------------
const dbPath = join(ROOT, 'assets', 'quran', 'quran.db');
mkdirSync(dirname(dbPath), { recursive: true });
rmSync(dbPath, { force: true });
const db = new DatabaseSync(dbPath);
db.exec(`
  PRAGMA journal_mode = DELETE;
  CREATE TABLE meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);
  CREATE TABLE ayahs (
    riwaya TEXT NOT NULL, g INTEGER NOT NULL, sura INTEGER NOT NULL, aya INTEGER NOT NULL,
    page INTEGER NOT NULL, juz INTEGER NOT NULL, quarter INTEGER NOT NULL,
    text TEXT NOT NULL, bismillah TEXT NOT NULL,
    PRIMARY KEY (riwaya, g)
  ) WITHOUT ROWID;
  CREATE INDEX ayahs_page ON ayahs (riwaya, page);
  CREATE TABLE mushaf (
    riwaya TEXT NOT NULL, page INTEGER NOT NULL, line INTEGER NOT NULL,
    kind TEXT NOT NULL, sura INTEGER, text TEXT, pieces TEXT, width REAL NOT NULL,
    shown TEXT, shown_width REAL,
    PRIMARY KEY (riwaya, page, line)
  ) WITHOUT ROWID;
  CREATE TABLE tafsir (source TEXT NOT NULL, g INTEGER NOT NULL, text TEXT NOT NULL, PRIMARY KEY (source, g)) WITHOUT ROWID;
`);
const meta = db.prepare('INSERT INTO meta VALUES (?, ?)');
for (const [k, v] of Object.entries({
  source: 'King Fahd Glorious Quran Printing Complex',
  source_url: 'https://qurancomplex.gov.sa/fonts/hafs',
  text: 'KFGQPC Hafs, Uthmanic script, version 3.0 (digitally signed Word copy of the Madinah mushaf)',
  font: 'KFGQPC HAFS Uthmanic Script, version 3.0 (bundled unchanged)',
  metadata: `Hizb quarters and Latin sura names: Tanzil Quran Metadata, version ${metaInfo.version} ${metaInfo.copyright}, licence ${metaInfo.license}`,
  riwayas: RIWAYA,
  checksum_sha256: checksum,
  tafsir_muyassar: 'التفسير الميسر · King Fahad Quran Complex · from Tanzil.net (ar.muyassar)',
  tafsir_muyassar_updated: tafsirUpdated,
  tafsir_muyassar_terms: 'Tanzil translations: for non-commercial purposes only',
  tafsir_muyassar_footer: tafsirFooter,
  tafsir_muyassar_checksum_sha256: tafsirSum,
  schema: '3',
})) meta.run(k, v);
const insert = db.prepare('INSERT INTO ayahs VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)');
const putLine = db.prepare('INSERT INTO mushaf VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
const putTafsir = db.prepare('INSERT INTO tafsir VALUES (?, ?, ?)');
db.exec('BEGIN');
ayahs.forEach((a, g) =>
  insert.run(RIWAYA, g, a.sura, a.aya, lastStartAtOrBefore(pageStarts, g), lastStartAtOrBefore(juzStarts, g), lastStartAtOrBefore(quarterStarts, g), a.text, a.bismillah),
);
for (const { page, lines } of MUSHAF)
  lines.forEach((l, i) => {
    const k = shownOf(page, i, l);
    putLine.run(RIWAYA, page, i + 1, l.k, l.s ?? null, l.t ?? null, l.p ? JSON.stringify(l.p) : null, l.w, k ? JSON.stringify(k.p) : null, k ? k.w : null);
  });
tafsir.forEach((t, g) => putTafsir.run('muyassar', g, t.text));
db.exec('COMMIT');
// Read it back: what is stored must be the source, byte for byte.
const back = db.prepare('SELECT sura, aya, bismillah, text FROM ayahs WHERE riwaya = ? ORDER BY g').all(RIWAYA);
const lineBack = db.prepare('SELECT page, kind, text, pieces FROM mushaf WHERE riwaya = ? ORDER BY page, line').all(RIWAYA);
const backSum = sha(
  back.map((a) => `${a.sura}|${a.aya}|${a.bismillah}|${a.text}\n`).join('') +
    lineBack.map((l) => `${l.page}|${l.kind}|${l.text ?? l.pieces}\n`).join(''),
);
if (backSum !== checksum) fail('the database text differs from the source');
const tBack = db.prepare("SELECT text FROM tafsir WHERE source = 'muyassar' ORDER BY g").all();
if (sha(tBack.map((t, g) => `${ayahs[g].sura}|${ayahs[g].aya}|${t.text}\n`).join('')) !== tafsirSum) fail('the database tafsir differs from the source');
db.exec('VACUUM');
db.close();

// --- The plan metadata (no text) -------------------------------------------
const weights = ayahs.map((a) => [...a.text].length);
// The index names follow the usual indexes: «سبأ» and «النبأ» (the Complex heads them «سبإ» and «النبإ»;
// the header line on the page itself stays as the Complex wrote it).
const INDEX_NAMES = { 34: 'سبأ', 78: 'النبأ' };
const suras = tSuras.map((s, i) => ({ name: INDEX_NAMES[i + 1] ?? suraName(i + 1), tname: s.tname, ayas: s.ayas, start: s.start, place: s.place }));
const ts = `/* Generated by scripts/quran/build.mjs — do not edit by hand. */
/* Pages, sajdas and sura names: the King Fahd Complex's Madinah mushaf (Hafs, v3.0). */
/* Hizb quarters and Latin names: Tanzil Quran Metadata ${metaInfo.version} ${metaInfo.copyright} (licence ${metaInfo.license}). */

export const QURAN_SOURCE = ${JSON.stringify({ name: 'King Fahd Glorious Quran Printing Complex', url: 'https://qurancomplex.gov.sa/fonts/hafs', textVersion: '3.0', metadata: 'Tanzil Project', metadataUrl: 'https://tanzil.net', metadataVersion: metaInfo.version, metadataLicence: 'CC BY 3.0', riwaya: RIWAYA, checksum, layout })} as const;

/** التفسير الميسر, as Tanzil distributes it (translations: non-commercial use). */
export const TAFSIR_SOURCE = ${JSON.stringify({ name: 'التفسير الميسر', author: 'King Fahad Quran Complex', via: 'Tanzil Project', url: 'https://tanzil.net/trans/', id: 'ar.muyassar', updated: tafsirUpdated, checksum: tafsirSum })} as const;

/** Suras in order: Arabic name (as the Complex heads it), Latin transliteration, number of ayahs, index of the first ayah (0-based). */
export const SURAS: readonly { readonly name: string; readonly tname: string; readonly ayas: number; readonly start: number; readonly place: 'makki' | 'madani' }[] = ${JSON.stringify(suras)};

/** First ayah (0-based index) of each of the 604 pages of the Madinah mushaf. */
export const PAGE_STARTS: readonly number[] = ${JSON.stringify(pageStarts)};

/** First ayah of each of the 240 hizb quarters (four to a hizb, eight to a juz). */
export const QUARTER_STARTS: readonly number[] = ${JSON.stringify(quarterStarts)};

/** First ayah of each of the 30 juz. */
export const JUZ_STARTS: readonly number[] = ${JSON.stringify(juzStarts)};

/** The ayahs with a sajda. */
export const SAJDAS: readonly number[] = ${JSON.stringify(sajdas)};

/** Length of each ayah's text, used to measure part of a page. */
export const AYAH_WEIGHTS: readonly number[] = ${JSON.stringify(weights)};
`;
writeFileSync(join(ROOT, 'src', 'data', 'quranMeta.ts'), ts);

// --- A few pages for the screen gallery and the tests ----------------------
// 78 and 79: a page with long lines in this font and one with short lines (Mohamed, 3 Dec: their sizes).
const samplePages = new Set([1, 2, 3, 22, 23, 78, 79, 582, 583, 603, 604]);
const sample = {
  ayahs: ayahs
    .map((a, g) => ({ g, ...a, page: lastStartAtOrBefore(pageStarts, g), tafsir: tafsir[g].text }))
    .filter((a) => samplePages.has(a.page)),
  pages: MUSHAF.filter((p) => samplePages.has(p.page)).map((p) => ({
    page: p.page,
    lines: p.lines.map((l, i) => {
      const k = KASHIDA[p.page]?.[i];
      return k ? { ...l, d: k.p, dw: k.w } : l;
    }),
  })),
};
writeFileSync(join(HERE, 'sample.json'), `${JSON.stringify(sample)}\n`);

console.log(`quran.db: ${ayahs.length} ayahs, 604 pages, quarters moved to the Complex's sign: ${moved.join(', ') || 'none'}, checksum ${checksum}`);
