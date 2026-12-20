#!/usr/bin/env node
/**
 * Builds the bundled Quran database for «القرآن الكريم» and «ورد الختمة».
 *
 *   python3 scripts/quran/mushaf.py        first: the pages and lines (mushaf.json)
 *   python3 scripts/quran/kashida.py       then: how each line is drawn, lengthened
 *                                          with tatweel like the printed mushaf (kashida.json)
 *   python3 scripts/quran/tajweed.py       then: the tajweed rules placed on the Complex's text (tajweed.json)
 *   node scripts/quran/build.mjs           build, and fail if the text changed (it then runs
 *                                          ligature_safe.py: pip install uharfbuzz)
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
 * The three tafsirs are QuranEnc's (موسوعة القرآن الكريم, quranenc.com), one JSON file each
 * in scripts/quran/source/quranenc, as its API serves them: التفسير الميسر (King Fahd
 * Complex, v1.0.1; it replaced Tanzil's 2011 copy, Mohamed 17 Dec), المختصر في تفسير القرآن
 * الكريم (Tafsir Center for Quranic Studies, v1.0.0) and معاني الكلمات (v1.0.0). Its terms:
 * no change, addition or deletion; name the publisher and QuranEnc.com with the version;
 * report errors to it; update to its new versions. Each text is stored unchanged and checked
 * against scripts/quran/TAFSIR_CHECKSUMS.json. docs/references/sources-register.md lists them.
 *
 * Kashida: each mushaf line also has `shown`, the same line with tatweels added
 * at word joins so it fills the page width without wide gaps. The build checks
 * that `shown` is the line with only U+0640 added; ayahs, copying and search
 * use the text, never `shown`.
 *
 * Tajweed (optional coloured layer, Hafs only): cpfair/quran-tajweed (CC BY 4.0, automatic data),
 * placed on the Complex's text by tajweed.py. Each mushaf line gets `tajweed`: for each drawn piece
 * (`shown`, or the piece itself) the runs [start, end, rule] to colour, in that piece's own letters.
 * Only colours: the text drawn is the same. The ayahs that tajweed.py could not match have none.
 *
 * The Quran text is never edited here: a checksum over every ayah and every
 * mushaf line is compared with scripts/quran/CHECKSUM, and the build fails on
 * any difference.
 */
import { execFileSync } from 'node:child_process';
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

// --- Tajweed (cpfair/quran-tajweed, placed by tajweed.py) ---------------------
const tajweedSum = sha(readFileSync(join(SOURCE, 'cpfair-tajweed', 'tajweed.hafs.uthmani-pause-sajdah.json')));
pinned('TAJWEED_CHECKSUM', tajweedSum, 'the cpfair tajweed file');
const TAJWEED = JSON.parse(readFileSync(join(HERE, 'tajweed.json'), 'utf8'));
if (TAJWEED.source_sha256 !== tajweedSum) fail('tajweed.json was made from another copy of the cpfair file (run scripts/quran/tajweed.py)');
// For each ayah, the rule of each letter of its joined pieces (-1: none).
const ruleAt = raw.map((r, g) => {
  const at = new Array(r.length).fill(-1);
  const spans = TAJWEED.ayahs[String(g)] ?? [];
  const from = r.indexOf(ayahs[g].text);
  if (spans.length && from < 0) fail(`tajweed: ayah ${g} is not in its pieces`);
  for (const [lo, hi, rule] of spans) {
    if (hi > ayahs[g].text.length || lo >= hi || !TAJWEED.rules[rule]) fail(`tajweed: a bad span in ayah ${g}`);
    for (let i = lo; i < hi; i++) at[from + i] = rule;
  }
  return at;
});
const spanLetters = ruleAt.reduce((n, at) => n + at.filter((x) => x >= 0).length, 0);
const tajweedRead = new Array(6236).fill(0);
let tajweedDrawn = 0;
/** The madds written with the madda sign: they win a letter shared with another rule. */
const MADD_SIGN = new Set(['madd_6', 'madd_muttasil', 'madd_munfasil', 'madd_246'].map((n) => TAJWEED.rules.indexOf(n)).filter((x) => x >= 0));
if (MADD_SIGN.size !== 4) fail('tajweed: the madd rules are missing from tajweed.json');
/** A combining mark (Unicode Mn): it belongs to the letter before it. */
const isMark = (ch) => /\p{Mn}/u.test(ch);
const PAUSE_MARK = /[\u06d6-\u06dc\u06dd]/;
/** The runs to colour in one drawn piece: [start, end, rule] over `shown` (only tatweels added). */
const runsOf = (g, text, shown) => {
  const base = tajweedRead[g];
  tajweedRead[g] += text.length;
  if ([...shown].length !== shown.length) fail(`tajweed: ayah ${g}: a letter outside the basic plane`);
  const rules = [];
  let o = 0;
  for (const ch of shown) {
    if (o < text.length && ch === text[o]) {
      const r = ruleAt[g][base + o++];
      if (r >= 0) tajweedDrawn++;
      rules.push(r);
    }
    else if (ch === '\u0640') rules.push(null);
    else fail(`tajweed: ayah ${g}: the drawn piece is not its text with tatweels`);
  }
  if (o !== text.length) fail(`tajweed: ayah ${g}: the drawn piece is not its text with tatweels`);
  // An added tatweel takes the colour of a coloured stretch it sits inside.
  rules.forEach((r, i) => r === null && (rules[i] = i > 0 && i + 1 < rules.length && rules[i - 1] === rules[i + 1] ? rules[i - 1] : -1));
  // Whole letters: a letter is coloured with all its marks, never a mark alone or a letter without its
  // marks (a colour boundary inside a letter loses or detaches the marks: seen in the web gallery on
  // إِذࣰا and عِظَٰمࣰا, and printed tajweed mushafs colour the letter). The rule of a letter is the first
  // rule found among it and its marks. Pause marks and the ayah-end sign stay ink-coloured.
  // When two rules meet on one letter (the Hafs review, 18 Dec: 11 madd signs drawn in another rule's
  // colour, some grey, and a tanween's own rule drawn in the colour of the letter receiving the one
  // before it), the letter takes, in order: a madd marked with the madda sign (lazim, muttasil,
  // munfasil, ʿarid); else a rule that begins on this letter or its marks; else the first rule.
  const orig = rules.slice();
  const begins = (k) => orig[k] >= 0 && (k === 0 || orig[k - 1] !== orig[k]);
  for (let i = 0; i < shown.length; ) {
    let j = i + 1;
    while (j < shown.length && isMark(shown[j]) && !PAUSE_MARK.test(shown[j])) j++;
    const here = orig.slice(i, j);
    let r = here.find((x) => x >= 0 && MADD_SIGN.has(x));
    if (r === undefined) for (let k = i; k < j && r === undefined; k++) if (begins(k)) r = orig[k];
    if (r === undefined) r = here.find((x) => x >= 0);
    if (r !== undefined) for (let k = i; k < j; k++) rules[k] = r;
    i = j;
  }
  const runs = [];
  rules.forEach((r, i) => {
    if (r < 0) return;
    const last = runs[runs.length - 1];
    if (last && last[1] === i && last[2] === r) last[1] = i + 1;
    else runs.push([i, i + 1, r]);
  });
  return runs;
};

// --- The tafsirs (QuranEnc) ------------------------------------------------
// id: the key in the tafsir table and the app; the file; who issued it; the version and its date.
const TAFSIRS = [
  { id: 'muyassar', key: 'arabic_moyassar', file: 'quranenc-arabic_moyassar-v1.0.1.json', name: 'التفسير الميسر', by: 'مجمع الملك فهد لطباعة المصحف الشريف', version: '1.0.1', date: '2026-11-09' },
  { id: 'mokhtasar', key: 'arabic_mokhtasar', file: 'quranenc-arabic_mokhtasar-v1.0.0.json', name: 'المختصر في تفسير القرآن الكريم', by: 'مركز تفسير للدراسات القرآنية', version: '1.0.0', date: '2017-02-15' },
  // QuranEnc names this one «معاني الكلمات» and names no author on its page; so does the app.
  { id: 'seraj', key: 'arabic_seraj', file: 'quranenc-arabic_seraj-v1.0.0.json', name: 'معاني الكلمات', by: '', version: '1.0.0', date: '2017-02-15' },
];
const tafsirSums = {};
const tafsirs = Object.fromEntries(
  TAFSIRS.map((d) => {
    const fileSum = sha(readFileSync(join(SOURCE, 'quranenc', d.file)));
    const rows = JSON.parse(readFileSync(join(SOURCE, 'quranenc', d.file), 'utf8'));
    if (!Array.isArray(rows) || rows.length !== 6236) fail(`${d.file}: expected 6236 entries, found ${rows?.length}`);
    rows.sort((a, b) => Number(a.sura) - Number(b.sura) || Number(a.aya) - Number(b.aya));
    rows.forEach((r, i) => {
      if (Number(r.sura) !== ayahs[i].sura || Number(r.aya) !== ayahs[i].aya) fail(`${d.file}: entry ${i} is ${r.sura}:${r.aya}`);
      if (typeof r.translation !== 'string') fail(`${d.file}: ${r.sura}:${r.aya} has no text`);
    });
    // معاني الكلمات explains the uncommon words only: an ayah may have none. The other two explain every ayah.
    if (d.id !== 'seraj' && rows.some((r) => !r.translation.trim())) fail(`${d.file}: an ayah without tafsir`);
    const texts = rows.map((r) => r.translation);
    tafsirSums[d.id] = { file: fileSum, text: sha(texts.map((t, g) => `${ayahs[g].sura}|${ayahs[g].aya}|${t}\n`).join('')) };
    return [d.id, texts];
  }),
);
pinned('TAFSIR_CHECKSUMS.json', JSON.stringify(tafsirSums, null, 2), 'the tafsir texts');
const tafsirSum = sha(Object.values(tafsirSums).map((x) => x.text).join(''));

// --- صرف الكلمات: the Quranic Arabic Corpus (Leeds), version 0.4 -------------
// The file is a verbatim copy (its terms: copies unchanged; use in any app with the corpus named and
// linked). Its words are Tanzil's; the app shows the Complex's. Words match one for one in all but
// five ayat, where the two texts split a word differently: those are linked here by hand.
const SARF_FILE = 'quranic-corpus-morphology-0.4.txt';
const sarfRaw = readFileSync(join(SOURCE, SARF_FILE), 'utf8');
const sarfHeader = sarfRaw.split(/\r?\n/).filter((l) => l.startsWith('#')).join('\n');
if (!sarfHeader.includes('Quranic Arabic Corpus (morphology, version 0.4)') || !sarfHeader.includes('CHANGING IT IS NOT ALLOWED')) fail('the corpus copyright block is missing');
const sarfByAyah = new Map(); // "s:a" → Map(word → [[form, tag, features], …])
let sarfSegments = 0;
for (const line of sarfRaw.split(/\r?\n/)) {
  if (!line.startsWith('(')) continue;
  const [loc, form, tag, features] = line.split('\t');
  const [s, a, w] = loc.slice(1, -1).split(':').map(Number);
  const key = `${s}:${a}`;
  if (!sarfByAyah.has(key)) sarfByAyah.set(key, new Map());
  const words = sarfByAyah.get(key);
  if (!words.has(w)) words.set(w, []);
  words.get(w).push([form, tag, features]);
  sarfSegments++;
}
if (sarfSegments !== 128219) fail(`expected 128219 corpus segments, found ${sarfSegments}`);
// The Complex's words (letters, not stop marks alone) and, for the five ayat, which corpus words each takes.
const LETTER = /[\u0621-\u064A\u0671]/;
const SARF_LINKS = {
  '2:181': { 3: [3], 4: [3] }, // بَعۡدَ مَا = بَعْدَمَا
  '8:6': { 4: [4], 5: [4] },
  '13:37': { 8: [8], 9: [8] },
  '15:7': { 1: [1, 2] }, // لَّوۡمَا = لَّوْ + مَا
  '37:130': { 3: [3], 4: [3] }, // إِلۡ يَاسِينَ = إِلْيَاسِينَ
};
const sarf = ayahs.map((a) => {
  const key = `${a.sura}:${a.aya}`;
  const words = sarfByAyah.get(key);
  if (!words) fail(`no corpus words for ${key}`);
  const complex = a.text.split(' ').map((t, i) => (LETTER.test(t) ? i : -1)).filter((i) => i >= 0);
  const links = SARF_LINKS[key];
  if (!links && complex.length !== words.size) fail(`${key}: ${complex.length} words in the Complex text, ${words.size} in the corpus`);
  let shift = 0;
  const takes = complex.map((_, n) => {
    const own = links?.[n + 1];
    if (own) {
      shift = own[own.length - 1] - (n + 1);
      return own;
    }
    return [n + 1 + shift];
  });
  // Rows: Complex words that share corpus words are one row («بَعۡدَ مَا»).
  const rows = [];
  takes.forEach((ws, n) => {
    const last = rows[rows.length - 1];
    if (last && last.ws.join() === ws.join()) last.tokens.push(complex[n]);
    else rows.push({ tokens: [complex[n]], ws });
  });
  const used = rows.flatMap((r) => r.ws);
  if (used.length !== words.size || used.some((w, i) => w !== i + 1)) fail(`${key}: the corpus words are not all linked once, in order`);
  return rows.map((r) => ({ tokens: r.tokens, segs: r.ws.flatMap((w) => words.get(w)) }));
});
// Guard (Quran review, 17 Dec): each row's corpus letters are its Complex words' letters, so a later
// text or corpus cannot link words wrongly unnoticed. Consonant skeletons are compared.
const BW_LETTERS = { "'": 'ء', '>': 'ا', '&': 'ء', '<': 'ا', '}': 'ء', A: 'ا', b: 'ب', p: 'ة', t: 'ت', v: 'ث', j: 'ج', H: 'ح', x: 'خ', d: 'د', '*': 'ذ', r: 'ر', z: 'ز', s: 'س', $: 'ش', S: 'ص', D: 'ض', T: 'ط', Z: 'ظ', E: 'ع', g: 'غ', f: 'ف', q: 'ق', k: 'ك', l: 'ل', m: 'م', n: 'ن', h: 'ه', w: 'و', Y: 'ي', y: 'ي', '{': 'ا', '`': 'ا' };
// The consonants only: alif, waw, ya and hamza in all their forms are written differently in the two texts.
const fold = (x) => x.replace(/[^ب-غف-ي]/g, '').replace(/[ويى]/g, '');
const unmatched = [];
sarf.forEach((rows, g) => {
  const tokens = ayahs[g].text.split(' ');
  rows.forEach((r) => {
    const complex = fold(r.tokens.map((i) => tokens[i]).join(''));
    const corpus = fold(r.segs.map((sg) => [...sg[0]].map((c) => BW_LETTERS[c] ?? '').join('')).join(''));
    if (complex !== corpus) unmatched.push(`${ayahs[g].sura}:${ayahs[g].aya} «${r.tokens.map((i) => tokens[i]).join(' ')}»`);
  });
});
if (unmatched.length) fail(`corpus words that do not match the Complex text: ${unmatched.slice(0, 12).join(', ')}${unmatched.length > 12 ? ` (+${unmatched.length - 12})` : ''}`);
const sarfSum = sha(sarfRaw);
pinned('SARF_CHECKSUM', sarfSum, 'the corpus file');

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

const runsByLine = new Map();
/** A line's tajweed runs, one list per drawn piece; null when nothing on the line is coloured. */
const lineRuns = (l, k) => {
  const runs = l.p.map(([g, t], j) => runsOf(g, t, k ? k.p[j][1] : t));
  return runs.some((r) => r.length) ? runs : null;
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
    shown TEXT, shown_width REAL, tajweed TEXT,
    PRIMARY KEY (riwaya, page, line)
  ) WITHOUT ROWID;
  CREATE TABLE tafsir (source TEXT NOT NULL, g INTEGER NOT NULL, text TEXT NOT NULL, PRIMARY KEY (source, g)) WITHOUT ROWID;
  CREATE TABLE sarf (g INTEGER NOT NULL, row INTEGER NOT NULL, tokens TEXT NOT NULL, segs TEXT NOT NULL, PRIMARY KEY (g, row)) WITHOUT ROWID;
  CREATE TABLE tajweed (g INTEGER PRIMARY KEY, rules TEXT NOT NULL, spans TEXT NOT NULL) WITHOUT ROWID;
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
  ...Object.fromEntries(
    TAFSIRS.flatMap((d) => [
      [`tafsir_${d.id}`, `${d.name}${d.by ? `, ${d.by}` : ''}, version ${d.version} (${d.date}), from QuranEnc.com (${d.key})`],
      [`tafsir_${d.id}_checksum_sha256`, tafsirSums[d.id].text],
    ]),
  ),
  tafsir_terms: 'QuranEnc.com: no change, addition or deletion; name the publisher and QuranEnc.com with the version; report errors; update to new versions',
  sarf: 'Quranic Arabic Corpus (morphology, version 0.4), University of Leeds, http://corpus.quran.com: copied unchanged, linked word by word to the Complex text',
  sarf_copyright: sarfHeader,
  sarf_checksum_sha256: sarfSum,
  tajweed: 'cpfair/quran-tajweed (https://github.com/cpfair/quran-tajweed, commit 496f71c), CC BY 4.0: automatic rules, placed letter by letter on the Complex text by scripts/quran/tajweed.py',
  tajweed_checksum_sha256: tajweedSum,
  tajweed_ayahs: String(TAJWEED.coloured),
  schema: '6',
})) meta.run(k, v);
const insert = db.prepare('INSERT INTO ayahs VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)');
const putLine = db.prepare('INSERT INTO mushaf VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
const putTafsir = db.prepare('INSERT INTO tafsir VALUES (?, ?, ?)');
db.exec('BEGIN');
ayahs.forEach((a, g) =>
  insert.run(RIWAYA, g, a.sura, a.aya, lastStartAtOrBefore(pageStarts, g), lastStartAtOrBefore(juzStarts, g), lastStartAtOrBefore(quarterStarts, g), a.text, a.bismillah),
);
for (const { page, lines } of MUSHAF)
  lines.forEach((l, i) => {
    const k = shownOf(page, i, l);
    const runs = l.k === 'txt' ? lineRuns(l, k) : null;
    if (runs) runsByLine.set(`${page}:${i}`, runs);
    putLine.run(RIWAYA, page, i + 1, l.k, l.s ?? null, l.t ?? null, l.p ? JSON.stringify(l.p) : null, l.w, k ? JSON.stringify(k.p) : null, k ? k.w : null, runs ? JSON.stringify(runs) : null);
  });
if (tajweedDrawn !== spanLetters) fail(`tajweed: ${spanLetters} letters to colour, ${tajweedDrawn} coloured`);
/**
 * An ayah's rules, one entry per place a rule is marked (sorted, so repeated): «أحكام الآية» counts them.
 * Two spans of one rule with only a pause mark or a space between them are one place (tajweed.py cuts a
 * span around its pause marks, which stay ink-coloured).
 */
function tajweedUnits(g, spans) {
  const text = ayahs[g].text;
  const out = [];
  let prev = null;
  for (const [lo, hi, rule] of [...spans].sort((a, b) => a[0] - b[0])) {
    if (!(prev && prev[2] === rule && /^[\s\u06d6-\u06dc]*$/.test(text.slice(prev[1], lo)))) out.push(rule);
    prev = [lo, hi, rule];
  }
  return out.sort((a, b) => a - b);
}
/** An ayah's spans over its own text, [from, to, rule], for the ayah menu's coloured ayah (made ligature-safe after). */
const ayahSpans = (spans) => JSON.stringify([...spans].sort((a, b) => a[0] - b[0]).map(([lo, hi, r]) => [lo, hi, r]));
const putTajweed = db.prepare('INSERT INTO tajweed VALUES (?, ?, ?)');
for (const [g, spans] of Object.entries(TAJWEED.ayahs)) putTajweed.run(Number(g), tajweedUnits(Number(g), spans).join(','), ayahSpans(spans));
for (const d of TAFSIRS) tafsirs[d.id].forEach((text, g) => putTafsir.run(d.id, g, text));
const putSarf = db.prepare('INSERT INTO sarf VALUES (?, ?, ?, ?)');
sarf.forEach((rows, g) => rows.forEach((r, i) => putSarf.run(g, i, r.tokens.join(','), JSON.stringify(r.segs))));
db.exec('COMMIT');
// Read it back: what is stored must be the source, byte for byte.
const back = db.prepare('SELECT sura, aya, bismillah, text FROM ayahs WHERE riwaya = ? ORDER BY g').all(RIWAYA);
const lineBack = db.prepare('SELECT page, kind, text, pieces FROM mushaf WHERE riwaya = ? ORDER BY page, line').all(RIWAYA);
const backSum = sha(
  back.map((a) => `${a.sura}|${a.aya}|${a.bismillah}|${a.text}\n`).join('') +
    lineBack.map((l) => `${l.page}|${l.kind}|${l.text ?? l.pieces}\n`).join(''),
);
if (backSum !== checksum) fail('the database text differs from the source');
for (const d of TAFSIRS) {
  const tBack = db.prepare('SELECT text FROM tafsir WHERE source = ? ORDER BY g').all(d.id);
  if (sha(tBack.map((t, g) => `${ayahs[g].sura}|${ayahs[g].aya}|${t.text}\n`).join('')) !== tafsirSums[d.id].text) fail(`the database's ${d.id} differs from the source`);
}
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

/** The tafsirs, from QuranEnc.com (its terms: unchanged, publisher and version named, kept up to date). */
export const TAFSIRS = ${JSON.stringify(TAFSIRS.map((d) => ({ id: d.id, name: d.name, by: d.by, version: d.version, date: d.date, url: `https://quranenc.com/ar/browse/${d.key}` })))} as const;
export type TafsirId = (typeof TAFSIRS)[number]['id'];

/** صرف الكلمات: the Quranic Arabic Corpus, as its terms ask it to be named and linked. */
export const SARF_SOURCE = ${JSON.stringify({ name: 'Quranic Arabic Corpus', by: 'University of Leeds', version: '0.4', url: 'http://corpus.quran.com', checksum: sarfSum })} as const;

/** The tajweed layer's data: cpfair/quran-tajweed, automatic, placed on the Complex text (scripts/quran/tajweed.py). */
export const TAJWEED_SOURCE = ${JSON.stringify({ name: 'cpfair/quran-tajweed', url: 'https://github.com/cpfair/quran-tajweed', licence: 'CC BY 4.0', commit: '496f71c', ayahs: TAJWEED.coloured, checksum: tajweedSum, placed: sha(readFileSync(join(HERE, 'tajweed.json'))), ligatures: sha(readFileSync(join(HERE, 'ligature_safe.py'))) })} as const;
/** The ayahs tajweed.py could not match to the Complex's text, so none of their letters is coloured (a matched ayah may simply have no rule). */
export const TAJWEED_UNMATCHED: readonly number[] = ${JSON.stringify(TAJWEED.unmatched)};

/** All three tafsir texts together (the bundled database's file name carries it). */
export const TAFSIR_SOURCE = ${JSON.stringify({ via: 'QuranEnc.com', url: 'https://quranenc.com', checksum: tafsirSum })} as const;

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

// --- التفسير الميسر's groups ------------------------------------------------
// Some verses are explained together, one text for the group: a verse starts a group unless its
// text is the verse before's, in the same sura (Islamic review, 16 Dec: a verse's meaning is its group's).
// QuranEnc repeats a group's text with small differences of writing (Quran review, 17 Dec): marks in
// another order (shadda before or after the haraka), «فى» for «في», «مكيلا» for «مكيلاً». So they are
// compared without marks; and a text that is the whole of the one before plus a note on the opening
// letters (14:1 holds 14:2's) is one group too. Only for grouping: the stored text is never changed.
const bare = (x) => x.normalize('NFC').replace(/[\u064B-\u0652\u0670]/g, '').replace(/\u0649/g, '\u064A').replace(/\s+/g, ' ').trim();
const sameGroup = (g) => {
  if (ayahs[g].sura !== ayahs[g - 1].sura) return false;
  const a = bare(tafsirs.muyassar[g - 1]);
  const b = bare(tafsirs.muyassar[g]);
  return a === b || (b.length >= 40 && a.endsWith(b));
};
const groupStarts = ayahs.map((a, g) => g).filter((g) => g === 0 || !sameGroup(g));
writeFileSync(
  join(ROOT, 'src', 'data', 'tafsirGroups.ts'),
  `/**
 * التفسير الميسر explains some verses together, one text for the group (Islamic review, 16 Dec:
 * a verse's «meaning» must be its group's, never the first verse's alone). These are the first
 * verses (0-based over the Quran) of each group, in order. Generated by scripts/quran/build.mjs
 * from QuranEnc's التفسير الميسر: same text as the verse before, in the same sura → same group.
 */
export const TAFSIR_GROUP_STARTS: readonly number[] = ${JSON.stringify(groupStarts)};
`,
);

// --- A few pages for the screen gallery and the tests ----------------------
// 78 and 79: a page with long lines in this font and one with short lines (Mohamed, 3 Dec: their sizes).
// 42: آية الكرسي, the ayah sheet's three tafsirs in the gallery; 562: سورة الملك, the store images.
const samplePages = new Set([1, 2, 3, 22, 23, 42, 78, 79, 562, 582, 583, 603, 604]);
const sample = {
  ayahs: ayahs
    .map((a, g) => ({ g, ...a, page: lastStartAtOrBefore(pageStarts, g), tafsir: tafsirs.muyassar[g], mokhtasar: tafsirs.mokhtasar[g], seraj: tafsirs.seraj[g], sarf: sarf[g], tajweed: tajweedUnits(g, TAJWEED.ayahs[String(g)] ?? []), tajweedRuns: JSON.parse(ayahSpans(TAJWEED.ayahs[String(g)] ?? [])) }))
    .filter((a) => samplePages.has(a.page)),
  pages: MUSHAF.filter((p) => samplePages.has(p.page)).map((p) => ({
    page: p.page,
    lines: p.lines.map((l, i) => {
      const k = KASHIDA[p.page]?.[i];
      const j = runsByLine.get(`${p.page}:${i}`);
      return { ...l, ...(k ? { d: k.p, dw: k.w } : {}), ...(j ? { j } : {}) };
    }),
  })),
};
writeFileSync(join(HERE, 'sample.json'), `${JSON.stringify(sample)}\n`);

// No tajweed colour may cut inside a letter's shape (Mohamed, 20 Dec: «إِلَّآ» drawn as a lam and an alef apart):
// the cuts move to where the font draws the same letters, checked with HarfBuzz (scripts/quran/ligature_safe.py).
execFileSync('python3', [join(HERE, 'ligature_safe.py')], { stdio: 'inherit' });

console.log(`quran.db: ${ayahs.length} ayahs, 604 pages, quarters moved to the Complex's sign: ${moved.join(', ') || 'none'}, checksum ${checksum}`);
