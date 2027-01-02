#!/usr/bin/env node
/**
 * Audits every screen and widget in every language, light and dark, at five
 * phone sizes: renders each one in headless Chrome at the exact width, runs
 * audit-page.js inside it, and writes a report (and a screenshot of each
 * screen that has a problem).
 *
 *   node scripts/screens/audit.mjs [out-dir]          (default /tmp/audit)
 *   PAGES="home stats" LANGS="ar pt" node scripts/screens/audit.mjs
 *   SHOTS=all … also keeps a screenshot of every render, not only those with errors
 *   PAGES=" " WEB_DIR=/tmp/w WIDGET_SET="first ends" WIDGET_THEMES="dark light clear" WIDGET_VARIANTS="pwday font14" …
 *       only the widgets, at the sizes they land at and end at (__tests__/tools/widgetTrees.dump.tsx)
 *   DECOR=1 … every page with the occasion's bunting over it (src/ui/decor)
 *   FONTSCALES="1 1.3 1.6" … the phone's font-size settings to check (default 1 and 1.3)
 *
 * Exits with 1 when there are errors (warnings are listed but do not fail).
 */
import { spawn, execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import http from 'node:http';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..', '..');
const out = process.argv[2] || '/tmp/audit';
mkdirSync(out, { recursive: true });

const SIZES = (process.env.SIZES || '320x568 360x640 360x780 393x852 412x915').split(' ').map((s) => s.split('x').map(Number));
const LANGS = (process.env.LANGS || 'ar en fr de pt ur').split(' ');
const THEMES = (process.env.THEMES || 'dark light').split(' ');
const PAGES = (process.env.PAGES || 'home home-loading azkar azkar-opening azkar-notice azkar-urgent azkar-done misbaha misbaha-list misbaha-edit stats stats-missed stats-qada stats-since stats-debt hisn hisn-chapter home-now home-iqama home-times hadith home-talib home-talib-programs home-talib-bell talib-programs talib-programs-new talib-programs-rename talib-programs-end talib-programs-trash talib-programs-trash-empty talib-programs-trash-full talib-guide talib-guide-2 talib-setup talib-setup-kids talib-setup-quran talib-setup-suras talib-setup-riyadh talib-setup-settings talib talib-end talib-verse talib-verse-tafsir talib-verse-check talib-quiz talib-stage talib-gate talib-cert-peek talib-settings talib-study talib-study-fill talib-review talib-stage-review talib-test talib-cert talib-popup hadith-cat hadith-read hadith-read-tr home-wird wird wird-missed wird-done wird-setup wird-setup-amount quran quran-sheet quran-tafsir quran-tafsir-mokhtasar quran-tafsir-seraj quran-tafsir-empty quran-sarf quran-sarf-open quran-listen quran-save quran-pick quran-options quran-player app-mushaf app-mushaf-full mushaf mushaf-loading hadith-loading mushaf-white mushaf-plain-white mushaf-plain-green mushaf-plain-blue mushaf-full mushaf-night mushaf-scroll mushaf-found mushaf-p78 mushaf-p79 mushaf-plain-p78 mushaf-plain-p79 mushaf-plain mushaf-plain-full mushaf-plain-night mushaf-plain-scroll mushaf-plain-found quran-plain quran-plain-sheet quran-plain-tafsir quran-plain-listen quran-plain-pick quran-plain-options quran-index quran-ayah-pick quran-ayah-find quran-recs quran-juz quran-notes sources kunuz kunuz-search kunuz-sites more more-search more-nomatch qibla calendar settings settings-end settings-tools settings-azkar settings-widget settings-adhan settings-silence settings-iqama settings-iqama-sheet settings-iqama-other settings-prealarm-clips library library-offline library-search library-search-none library-all library-all-mine library-all-none library-book library-book-remove library-book-new library-book-coming library-book-reserved library-book-volumes library-book-bare library-before library-before-whole library-before-prints library-before-large library-before-first library-before-bio library-comment library-comment-short library-comment-sent library-read-source library-read-to library-read-lost library-read library-read-new library-read-tap library-read-marked library-read-long library-read-found library-read-note library-read-verse library-read-pages library-read-zoom library-drawer library-drawer-marks library-book-pages clips clips-sheet clips-time clips-custom clips-ask clips-azkar clips-offline clips-playing clips-loading clips-failed clips-part clips-none clips-remove clips-menu clips-menu-fiqh clips-lib clips-item clips-marks places methods counts tasmee-intro tasmee-download tasmee-choose tasmee-options tasmee-live tasmee-held tasmee-held-shown tasmee-note tasmee-summary tasmee-marks tasmee-marks-1 tasmee-history tasmee-history-end tasmee-suras tasmee-rec-ask tasmee-player tasmee-player-more home-tasmee mushaf-warsh-tasmee mushaf-tajweed mushaf-plain-tajweed mushaf-plain-tajweed-night mushaf-plain-tajweed-folded mushaf-plain-tajweed-ayah mushaf-plain-tajweed-full mushaf-plain-tajweed-word mushaf-plain-tajweed-word2 mushaf-plain-tajweed-word-night mushaf-plain-tajweed-pair mushaf-plain-tajweed-pair-munfasil mushaf-plain-tajweed-pair-night mushaf-plain-tajweed-lazim tasmee-tajweed-choose tasmee-tajweed-live tasmee-tajweed-note tasmee-tajweed-summary tasmee-details tasmee-detail-word tasmee-detail-word-end azkar-proof academy-start academy-enter academy-again academy-no-student academy-looks academy-phone academy-countries academy-confirm academy-not-staff academy-join academy-join-wrong academy-join-end academy-join2 academy-sahaba academy-story academy-waiting academy-home academy-account academy-dhikr academy-prayers academy-girl academy-contests academy-contest academy-card academy-myday academy-part academy-pick academy-parts academy-parts-done academy-part-new academy-part-first academy-wird-book academy-book-sheet academy-send-book academy-result academy-send academy-ask academy-replies academy-circle academy-students academy-admin academy-request academy-wird academy-sura academy-review academy-announced academy-announce academy-dates academy-table academy-publish academy-judge academy-filter academy-code academy-invited academy-mycard academy-leave academy-settings academy-out academy-wipe academy-photo academy-me-staff academy-none academy-only academy-filtering academy-filtered academy-apply academy-apply-wrong academy-apply2 academy-apply3 academy-apply4 academy-asked academy-asked-one academy-new academy-super academy-teachers academy-teacher-new academy-teacher-one academy-supers academy-super-new academy-circles academy-circle-one academy-invite academy-pupils academy-place academy-pupils-all academy-pupil-one academy-pupil-new academy-look academy-removals academy-stopped academy-pupil-settings academy-pupil-remove academy-teacher-remove academy-logo-remove academy-follow academy-attendance academy-came academy-lost academy-timetable academy-holiday academy-news academy-news-new academy-plan academy-plan-again academy-mynews academy-guardian academy-child academy-children academy-exams academy-exam-new academy-exam-one academy-certs academy-report academy-watch academy-branches academy-branch-new academy-log academy-cups academy-marks academy-alerts academy-alerts-staff winner winner-3 winner-12 azkar-reset azkar-reset-e azkar-order azkar-order-new azkar-order-ask azkar-own-new azkar-own-found azkar-own-ready azkar-own-offline azkar-own-machine azkar-own-card azkar-own-row azkar-own-row-open azkar-options azkar-options-end home-words home-words-glow home-stage-line celebration letters letters-many letters-second letters-empty letters-offline letters-all letters-ten letters-saved letter letter-end letter-words letter-large letter-video letter-share letter-share-text letter-share-5 stats-quran stats-quran-mid stats-quran-end stats-tasbih review-prompt').split(' ').filter(Boolean);
// Location variants checked on the screens that show the place.
const VARIANTS = { home: ['', 'gps', 'long'], settings: ['', 'gps', 'long'], qibla: ['', 'gps', 'long'] };
const WIDGETS = process.env.WIDGETS !== '0';
const FONTSCALES = (process.env.FONTSCALES || '1 1.3').split(' ').map(Number);
const CONCURRENCY = Number(process.env.CONCURRENCY || 4);

// ---- build the web gallery once ---------------------------------------------------------------
const web = process.env.WEB_DIR || mkdtempSync(join(tmpdir(), 'audit-web-'));
if (!process.env.WEB_DIR) {
  if (!existsSync(join(root, 'node_modules/react-native-web'))) {
    const v = (p) => JSON.parse(readFileSync(join(root, 'node_modules/expo/bundledNativeModules.json'), 'utf8'))[p];
    execFileSync('npm', ['i', '--no-save', `react-native-web@${v('react-native-web')}`, `react-dom@${v('react-dom')}`, `@expo/metro-runtime@${v('@expo/metro-runtime')}`], { cwd: root, stdio: 'ignore' });
  }
  execFileSync(join(root, 'node_modules/.bin/expo'), ['export', '--platform', 'web', '--output-dir', web, '--no-minify', '--clear'], { cwd: here, stdio: 'ignore' });
  const idx = join(web, 'index.html');
  writeFileSync(idx, readFileSync(idx, 'utf8').replace(/"\/_expo/g, '"./_expo').replace(/src="\//g, 'src="./').replace(/href="\//g, 'href="./'));
  const js = join(web, '_expo/static/js/web');
  for (const f of readdirSync(js)) writeFileSync(join(js, f), readFileSync(join(js, f), 'utf8').replace(/"\/assets\//g, '"./assets/'));
}

// ---- widgets: dump the native trees for every language and theme, draw them as HTML ------------
const widgetPages = [];
if (WIDGETS) {
  const dump = join(web, 'widget-trees.json');
  execFileSync('npx', ['jest', '__tests__/tools/widgetTrees.dump.tsx', '--testMatch', '**/*.dump.tsx'], { cwd: root, stdio: 'ignore', env: { ...process.env, WIDGET_DUMP: dump, WIDGET_LANGS: LANGS.join(' ') } });
  const listed = execFileSync('python3', [join(here, 'render-widgets.py'), dump, web], { encoding: 'utf8' }).trim().split('\n').filter((l) => l.endsWith('.html'));
  for (const f of listed) widgetPages.push(f);
}

// ---- Chrome over the DevTools protocol --------------------------------------------------------
const chrome = ['google-chrome', 'chromium', 'chromium-browser'].find((c) => {
  try {
    execFileSync('which', [c], { stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
});
const port = 9300 + Math.floor(Math.random() * 500);
const proc = spawn(chrome, ['--headless=new', `--remote-debugging-port=${port}`, '--no-sandbox', '--disable-gpu', '--hide-scrollbars', '--allow-file-access-from-files', '--no-first-run', `--user-data-dir=${mkdtempSync(join(tmpdir(), 'audit-chrome-'))}`, 'about:blank'], { stdio: 'ignore' });
const getJson = (path, method = 'GET') =>
  new Promise((res, rej) => {
    const req = http.request({ host: '127.0.0.1', port, path, method }, (r) => {
      let b = '';
      r.on('data', (d) => (b += d));
      r.on('end', () => res(JSON.parse(b)));
    });
    req.on('error', rej);
    req.end();
  });
for (let i = 0; ; i++) {
  try {
    await getJson('/json/version');
    break;
  } catch {
    if (i > 50) throw new Error('Chrome did not start');
    await new Promise((r) => setTimeout(r, 200));
  }
}

class Tab {
  static async open() {
    const t = await getJson('/json/new?about:blank', 'PUT');
    const tab = new Tab(t.webSocketDebuggerUrl);
    await tab.ready;
    await tab.send('Page.enable');
    await tab.send('Runtime.enable');
    // Background tabs barely run animations: finish every animation at once so
    // sheets are open (and still) when the audit measures them. No transitions at
    // all: a style change must show in getComputedStyle at once, not a frame later.
    await tab.send('Emulation.setFocusEmulationEnabled', { enabled: true });
    await tab.send('Page.addScriptToEvaluateOnNewDocument', {
      source: `document.addEventListener('DOMContentLoaded', () => { const s = document.createElement('style'); s.textContent = '*, *::before, *::after { animation-duration: 0s !important; animation-delay: 0s !important; transition: none !important; }'; document.head.appendChild(s); });`,
    });
    return tab;
  }
  constructor(url) {
    this.id = 0;
    this.pending = new Map();
    this.events = [];
    this.ws = new WebSocket(url);
    this.ready = new Promise((r) => this.ws.addEventListener('open', r));
    this.ws.addEventListener('message', (m) => {
      const msg = JSON.parse(m.data);
      if (msg.id && this.pending.has(msg.id)) {
        const { res, rej } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        msg.error ? rej(new Error(msg.error.message)) : res(msg.result);
      }
    });
  }
  send(method, params = {}) {
    const id = ++this.id;
    this.ws.send(JSON.stringify({ id, method, params }));
    return new Promise((res, rej) => this.pending.set(id, { res, rej }));
  }
  async eval(expr) {
    const r = await this.send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || 'evaluate failed');
    return r.result.value;
  }
}

const auditSrc = readFileSync(join(here, 'audit-page.js'), 'utf8');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function run(tab, job, n) {
  await tab.send('Emulation.setDeviceMetricsOverride', { width: job.w, height: job.h, deviceScaleFactor: Number(process.env.DPR || 2), mobile: false });
  await tab.send('Page.navigate', { url: `${job.url.split('#')[0]}?n=${n}${job.url.includes('#') ? '#' + job.url.split('#')[1] : ''}` });
  // Fonts loaded and the page drawn, then time for sheets to open (gallery presses after 600 ms).
  for (let i = 0; i < 60; i++) {
    await sleep(150);
    const ok = await tab.eval(`document.readyState === 'complete' && document.fonts.status === 'loaded' && document.body && document.body.innerText.trim().length > 0`).catch(() => false);
    if (ok) break;
  }
  // Then wait until nothing moves (sheets slide in after the gallery presses their button at 600 ms).
  // «المزيد» rises and waves in at four times the board's pace (~1.6 s): wait it out.
  await sleep(job.widget ? 200 : job.page.startsWith('more') ? 2600 : 1600);
  let last = '';
  // A widget is a still picture with no testIDs: nothing to wait for.
  for (let i = 0; i < 20 && !job.widget; i++) {
    const snap = await tab.eval(`[...document.querySelectorAll('[data-testid]')].map((e) => { const r = e.getBoundingClientRect(); return Math.round(r.left) + ',' + Math.round(r.top) + ',' + Math.round(r.width); }).join(';')`).catch(() => '');
    if (snap && snap === last) break;
    last = snap;
    await sleep(250);
  }
  // For the store's pictures: what only the gallery shows (the made-up academy's strip) is taken off.
  if (process.env.HIDE) await tab.eval(`(() => { const s = document.createElement('style'); s.textContent = ${JSON.stringify(process.env.HIDE.split(' ').map((x) => `[data-testid="${x}"]`).join(','))} + '{display:none!important}'; document.head.append(s); })()`);
  if (process.env.DEBUG_EVAL) console.log(job.name, JSON.stringify(await tab.eval(process.env.DEBUG_EVAL)));
  const issues = await tab.eval(`(${auditSrc.replace(/^[\s\S]*?function __audit/, 'function __audit')})(${JSON.stringify({ lang: job.lang, mode: job.widget ? 'widget' : 'app' })})`);
  let shot = null;
  if (process.env.SHOTS === 'all' || issues.some((i) => i.severity === 'error')) {
    const { data } = await tab.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: !!job.widget });
    shot = join(out, `${job.name}.png`);
    writeFileSync(shot, Buffer.from(data, 'base64'));
  }
  return { ...job, issues, shot };
}

const jobs = [];
for (const [w, h] of SIZES)
  for (const lang of LANGS)
    for (const theme of THEMES)
      for (const page of PAGES)
        for (const v of VARIANTS[page] || [''])
          for (const fs of FONTSCALES) {
            const fsFlag = fs === 1 ? '' : `fs${Math.round(fs * 100)}`;
            const flags = [lang === 'ar' ? '' : lang, theme === 'light' ? 'light' : '', v, process.env.DECOR ? 'decor' : '', fsFlag].filter(Boolean);
            const hash = [page, ...flags].join('-');
            jobs.push({ name: `${hash}@${w}x${h}`, url: `file://${web}/index.html#${hash}`, w, h, lang, theme, page: [page, v, fsFlag].filter(Boolean).join('/') });
          }
for (const f of widgetPages) {
  const m = f.match(/widgets@(.+)-(ar|en|fr|de|pt|ur)-(dark|light|clear)(?:-(\w+))?\.html$/);
  if (!m || (process.env.WIDGET_ONLY && !f.endsWith(process.env.WIDGET_ONLY))) continue;
  jobs.push({ name: `widgets-${m[1]}-${m[2]}-${m[3]}${m[4] ? '-' + m[4] : ''}`, url: `file://${f}`, w: Math.max(420, Number(/^w(\d+)-/.exec(m[1])?.[1] ?? 0) + 40), h: 1400, lang: m[2], theme: m[3], page: `widgets/${m[1]}${m[4] ? '/' + m[4] : ''}`, widget: true });
}

const results = [];
let next = 0;
const tabs = await Promise.all(Array.from({ length: CONCURRENCY }, () => Tab.open()));
await Promise.all(
  tabs.map(async (tab) => {
    while (next < jobs.length) {
      const n = next++;
      try {
        results.push(await run(tab, jobs[n], n));
      } catch (e) {
        results.push({ ...jobs[n], issues: [{ kind: 'audit-failed', severity: 'error', at: '-', text: '', detail: String(e.message || e) }] });
      }
      if (results.length % 50 === 0) process.stderr.write(`${results.length}/${jobs.length}\n`);
    }
  }),
);
proc.kill();

// ---- report -----------------------------------------------------------------------------------
writeFileSync(join(out, 'report.json'), JSON.stringify(results, null, 1));
const groups = new Map();
for (const r of results)
  for (const i of r.issues) {
    const key = `${i.severity}|${i.kind}|${r.page}|${i.at}|${i.detail.replace(/\d+(\.\d+)?/g, '#')}`;
    if (!groups.has(key)) groups.set(key, { ...i, page: r.page, where: [], shot: r.shot });
    groups.get(key).where.push(`${r.lang}/${r.theme}@${r.w}`);
  }
const rows = [...groups.values()].sort((a, b) => (a.severity === b.severity ? a.kind.localeCompare(b.kind) || a.page.localeCompare(b.page) : a.severity === 'error' ? -1 : 1));
const errors = rows.filter((r) => r.severity === 'error');
const md = [
  `# Audit: ${results.length} renders (${jobs.length - widgetPages.length} screens, ${widgetPages.length} widget pages)`,
  '',
  `Errors: ${errors.length} distinct, warnings: ${rows.length - errors.length} distinct.`,
  '',
  ...rows.map((r) => `- **${r.severity} ${r.kind}** \`${r.page}\` ${r.at} «${r.text}» — ${r.detail}\n  in ${r.where.length}: ${[...new Set(r.where)].slice(0, 8).join(', ')}${r.where.length > 8 ? ' …' : ''}${r.shot ? `\n  e.g. ${r.shot}` : ''}`),
].join('\n');
writeFileSync(join(out, 'report.md'), md);
console.log(md.split('\n').slice(0, 3).join('\n'));
console.log(join(out, 'report.md'));
process.exit(errors.length ? 1 : 0);
