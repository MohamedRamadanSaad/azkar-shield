#!/usr/bin/env node
/**
 * Builds the bundled Quran database for «ورد الختمة» from the Tanzil files in
 * scripts/quran/source/ (fetched unchanged by scripts/quran/fetch.sh).
 *
 *   node scripts/quran/build.mjs           build, and fail if the text changed
 *   node scripts/quran/build.mjs --pin     first run only: record the checksum
 *
 * Outputs:
 *   assets/quran/quran.db      every ayah, word for word, with its page (Madinah
 *                              mushaf), juz and hizb quarter; the Tanzil
 *                              copyright block, versions and checksum in `meta`.
 *                              One `riwaya` column, so a second riwaya (Warsh)
 *                              can be added later as more rows, not a new file.
 *   src/data/quranMeta.ts      the divisions the plan logic needs (no text).
 *   scripts/quran/sample.json  a few pages of text for the screen gallery/tests.
 *
 * The database also holds التفسير الميسر (King Fahad Quran Complex), from
 * Tanzil's copy (ar.muyassar.txt): Tanzil's terms for translations allow
 * non-commercial use, and this app is free with no ads or purchases. It is
 * copied unchanged too, checked against scripts/quran/TAFSIR_CHECKSUM.
 *
 * Tanzil's terms: verbatim copies only (CHANGING IT IS NOT ALLOWED), Tanzil
 * Project named as the source with a link to tanzil.net, and its copyright
 * block reproduced in derived files. So the text is never edited here: the
 * checksum over every ayah is compared with scripts/quran/CHECKSUM, and the
 * build fails on any difference.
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

const textXml = readFileSync(join(SOURCE, 'quran-uthmani.xml'), 'utf8');
const metaXml = readFileSync(join(SOURCE, 'quran-data.xml'), 'utf8');

const unescape = (s) =>
  s.replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
const attrs = (tag) => Object.fromEntries([...tag.matchAll(/(\w+)="([^"]*)"/g)].map((m) => [m[1], unescape(m[2])]));
const fail = (msg) => {
  console.error(`quran build: ${msg}`);
  process.exit(1);
};

// --- The text ---------------------------------------------------------------
const notice = (textXml.match(/<!--([\s\S]*?)-->/) ?? [])[1]?.trim();
if (!notice || !notice.includes('Tanzil Quran Text')) fail('the Tanzil copyright block is missing');
const textVersion = (notice.match(/Tanzil Quran Text \(Uthmani, Version ([\d.]+)\)/) ?? [])[1];
if (!textVersion) fail('cannot read the text version');

const ayahs = [];
for (const s of textXml.matchAll(/<sura ([^>]*)>([\s\S]*?)<\/sura>/g)) {
  const sura = Number(attrs(s[1]).index);
  for (const a of s[2].matchAll(/<aya ([^>]*?)\/>/g)) {
    const at = attrs(a[1]);
    ayahs.push({ sura, aya: Number(at.index), text: at.text, bismillah: at.bismillah ?? '' });
  }
}
if (ayahs.length !== 6236) fail(`expected 6236 ayahs, found ${ayahs.length}`);

const checksum = createHash('sha256')
  .update(ayahs.map((a) => `${a.sura}|${a.aya}|${a.bismillah}|${a.text}\n`).join(''))
  .digest('hex');
const pinFile = join(HERE, 'CHECKSUM');
if (process.argv.includes('--pin')) {
  writeFileSync(pinFile, `${checksum}\n`);
  console.log(`pinned ${checksum}`);
} else {
  if (!existsSync(pinFile)) fail('scripts/quran/CHECKSUM is missing (run once with --pin)');
  const pinned = readFileSync(pinFile, 'utf8').trim();
  if (pinned !== checksum) fail(`the Quran text changed: checksum ${checksum}, expected ${pinned}`);
}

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
const tafsirSum = createHash('sha256').update(tafsir.map((t) => `${t.sura}|${t.aya}|${t.text}\n`).join('')).digest('hex');
const tafsirPin = join(HERE, 'TAFSIR_CHECKSUM');
if (process.argv.includes('--pin')) writeFileSync(tafsirPin, `${tafsirSum}\n`);
else if (!existsSync(tafsirPin) || readFileSync(tafsirPin, 'utf8').trim() !== tafsirSum) fail(`the tafsir text changed: checksum ${tafsirSum}`);

// --- The divisions ----------------------------------------------------------
const metaAttr = (metaXml.match(/<quran ([^>]*)>/) ?? [])[1];
const metaInfo = metaAttr ? attrs(metaAttr) : {};
if (metaInfo.license !== 'cc-by') fail('the metadata licence is not cc-by');
const list = (tag) => [...metaXml.matchAll(new RegExp(`<${tag} ([^>]*?)/>`, 'g'))].map((m) => attrs(m[1]));

const suras = list('sura').map((s) => ({ index: Number(s.index), ayas: Number(s.ayas), start: Number(s.start), name: s.name, tname: s.tname }));
if (suras.length !== 114) fail('expected 114 suras');
const indexOf = (sura, aya) => suras[sura - 1].start + aya - 1;
const starts = (tag, n) => {
  const xs = list(tag).map((x) => indexOf(Number(x.sura), Number(x.aya)));
  if (xs.length !== n) fail(`expected ${n} ${tag}s, found ${xs.length}`);
  xs.forEach((x, i) => i && x <= xs[i - 1] && fail(`${tag}s out of order`));
  return xs;
};
const pageStarts = starts('page', 604);
const quarterStarts = starts('quarter', 240);
const juzStarts = starts('juz', 30);
const sajdas = list('sajda').map((s) => indexOf(Number(s.sura), Number(s.aya)));
if (sajdas.length !== 15) fail('expected 15 sajdas');
ayahs.forEach((a, g) => indexOf(a.sura, a.aya) !== g && fail(`ayah ${a.sura}:${a.aya} is not at ${g}`));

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
  CREATE TABLE tafsir (source TEXT NOT NULL, g INTEGER NOT NULL, text TEXT NOT NULL, PRIMARY KEY (source, g)) WITHOUT ROWID;
`);
const meta = db.prepare('INSERT INTO meta VALUES (?, ?)');
for (const [k, v] of Object.entries({
  source: 'Tanzil Project',
  source_url: 'https://tanzil.net',
  text: `Tanzil Quran Text (Uthmani, Version ${textVersion})`,
  text_version: textVersion,
  text_notice: notice,
  metadata: `Tanzil Quran Metadata, version ${metaInfo.version} ${metaInfo.copyright}, licence ${metaInfo.license}`,
  riwayas: RIWAYA,
  checksum_sha256: checksum,
  tafsir_muyassar: 'التفسير الميسر · King Fahad Quran Complex · from Tanzil.net (ar.muyassar)',
  tafsir_muyassar_updated: tafsirUpdated,
  tafsir_muyassar_terms: 'Tanzil translations: for non-commercial purposes only',
  tafsir_muyassar_footer: tafsirFooter,
  tafsir_muyassar_checksum_sha256: tafsirSum,
  schema: '1',
})) meta.run(k, v);
const insert = db.prepare('INSERT INTO ayahs VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)');
db.exec('BEGIN');
ayahs.forEach((a, g) =>
  insert.run(RIWAYA, g, a.sura, a.aya, lastStartAtOrBefore(pageStarts, g), lastStartAtOrBefore(juzStarts, g), lastStartAtOrBefore(quarterStarts, g), a.text, a.bismillah),
);
const putTafsir = db.prepare('INSERT INTO tafsir VALUES (?, ?, ?)');
tafsir.forEach((t, g) => putTafsir.run('muyassar', g, t.text));
db.exec('COMMIT');
// Read it back: the stored text must be the source text, byte for byte.
const back = db.prepare('SELECT sura, aya, bismillah, text FROM ayahs WHERE riwaya = ? ORDER BY g').all(RIWAYA);
const backSum = createHash('sha256').update(back.map((a) => `${a.sura}|${a.aya}|${a.bismillah}|${a.text}\n`).join('')).digest('hex');
if (backSum !== checksum) fail('the database text differs from the source');
const tBack = db.prepare("SELECT text FROM tafsir WHERE source = 'muyassar' ORDER BY g").all();
const tBackSum = createHash('sha256').update(tBack.map((t, g) => `${ayahs[g].sura}|${ayahs[g].aya}|${t.text}\n`).join('')).digest('hex');
if (tBackSum !== tafsirSum) fail('the database tafsir differs from the source');
db.exec('VACUUM');
db.close();

// --- The plan metadata (no text) -------------------------------------------
// Each ayah's length in letters and marks: the share of its page it takes, so a
// part of a page can be measured.
const weights = ayahs.map((a) => [...a.text].length);
const header = `/* Generated by scripts/quran/build.mjs from the Tanzil Project files — do not edit by hand. */
/* Tanzil Quran Metadata ${metaInfo.version} ${metaInfo.copyright} (licence ${metaInfo.license}); pages of the Madinah mushaf. */
/* The text itself is in assets/quran/quran.db (Tanzil Quran Text, Uthmani, Version ${textVersion}). */
`;
const ts = `${header}
export const QURAN_SOURCE = ${JSON.stringify({ name: 'Tanzil Project', url: 'https://tanzil.net', textVersion, metadataVersion: metaInfo.version, licence: 'CC BY 3.0', riwaya: RIWAYA, checksum })} as const;

/** التفسير الميسر, as Tanzil distributes it (translations: non-commercial use). */
export const TAFSIR_SOURCE = ${JSON.stringify({ name: 'التفسير الميسر', author: 'King Fahad Quran Complex', via: 'Tanzil Project', url: 'https://tanzil.net/trans/', id: 'ar.muyassar', updated: tafsirUpdated, checksum: tafsirSum })} as const;

/** Suras in order: Arabic name, Latin transliteration, number of ayahs, index of the first ayah (0-based, over the whole Quran). */
export const SURAS: readonly { readonly name: string; readonly tname: string; readonly ayas: number; readonly start: number }[] = ${JSON.stringify(suras.map((s) => ({ name: s.name, tname: s.tname, ayas: s.ayas, start: s.start })))};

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
const samplePages = new Set([1, 2, 3, 22, 23, 582, 583, 603, 604]);
const sample = ayahs
  .map((a, g) => ({ g, ...a, page: lastStartAtOrBefore(pageStarts, g), tafsir: tafsir[g].text }))
  .filter((a) => samplePages.has(a.page));
writeFileSync(join(HERE, 'sample.json'), `${JSON.stringify(sample)}\n`);

console.log(`quran.db: ${ayahs.length} ayahs, text version ${textVersion}, checksum ${checksum}`);
