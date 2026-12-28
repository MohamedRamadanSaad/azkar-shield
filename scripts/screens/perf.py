#!/usr/bin/env python3
"""
How long the app takes to answer a press, on a slowed browser: opens the whole app (the gallery's
app-perf), presses what a person presses and the phone's back button, and writes for each:
  first   ms from the press to the first change on screen
  busy    ms the app could not answer another touch (its long tasks)
  done    ms until nothing changes any more
Not the phone's own numbers: for comparing before with after.

  python3 scripts/screens/perf.py [out.json] [--web DIR]    THROTTLE=6 RUNS=3 ONLY="bell more"
"""
import json, os, statistics, subprocess, sys, tempfile, pathlib
from playwright.sync_api import sync_playwright

HERE = pathlib.Path(__file__).resolve().parent
ROOT = HERE.parent.parent
args = [a for a in sys.argv[1:] if not a.startswith('--')]
web = sys.argv[sys.argv.index('--web') + 1] if '--web' in sys.argv else None
if web in args: args.remove(web)
if not web:
    web = tempfile.mkdtemp(prefix='perf-web-')
    subprocess.run([str(ROOT / 'node_modules/.bin/expo'), 'export', '--platform', 'web', '--output-dir', web, '--no-minify', '--clear'], cwd=HERE, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    i = pathlib.Path(web, 'index.html')
    i.write_text(i.read_text().replace('"/_expo', '"./_expo').replace('src="/', 'src="./').replace('href="/', 'href="./'))
    for f in pathlib.Path(web, '_expo/static/js/web').iterdir():
        f.write_text(f.read_text().replace('"/assets/', '"./assets/'))
    print('web', web, file=sys.stderr)

BACK = '<back>'
# name, what is pressed (a testID, or back), what was pressed before it to get there
STEPS = [
    ('bell open', 'home-bell-asr'), ('bell back', BACK), ('bell again', 'home-bell-asr'), ('bell back 2', BACK),
    ('prayer open', 'prayer-row-asr'), ('prayer back', BACK),
    ('azkar', 'tab-azkar'), ('azkar back', BACK),
    ('quran', 'tab-quran'), ('quran back', BACK),
    ('misbaha', 'tab-misbaha'), ('hisn', 'tab-hisn'), ('hisn back', BACK), ('misbaha back', BACK),
] + [x for k in ['settings', 'calendar', 'stats', 'qibla', 'hadith', 'riyadh', 'wird', 'talib', 'academy', 'kunuz', 'about'] for x in [(f'more for {k}', 'tab-more'), (k, f'more-{k}'), (f'{k} back', BACK)]]
only = os.environ.get('ONLY', '').split()
if only: STEPS = [s for s in STEPS if any(s[0].startswith(o) or s[0] == f'more for {o}' for o in only)]

WATCH = """() => { const w = window.__w = { t0: 0, first: 0, last: 0, tasks: [] };
  new PerformanceObserver((l) => l.getEntries().forEach((e) => w.tasks.push([e.startTime, e.duration]))).observe({ entryTypes: ['longtask'] });
  new MutationObserver(() => { if (!w.t0) return; const mark = () => { if (!w.t0) return; const n = performance.now(); if (!w.first) w.first = n; w.last = n; }; requestAnimationFrame(() => { const c = new MessageChannel(); c.port1.onmessage = mark; c.port2.postMessage(0); }); }).observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['style', 'class', 'hidden'] });
  window.addEventListener('pointerup', () => { if (w.armed) { w.t0 = performance.now(); w.armed = 0; } }, true); }"""

def quiet(pg):
    pg.wait_for_function("() => { const w = window.__w, n = performance.now(); const t = w.tasks.length ? w.tasks.at(-1) : [0, 0]; return n - Math.max(w.t0 + 250, t[0] + t[1], Math.min(w.last, w.t0 + 2500)) > 450; }", timeout=20000, polling=100)

def once(pw, url, throttle):
    b = pw.chromium.launch(executable_path=os.environ.get('CHROME', '/usr/bin/google-chrome'), args=['--allow-file-access-from-files'])
    pg = b.new_page(viewport={'width': 384, 'height': 832}, has_touch=False)
    pg.goto(url + '#app-perf-light')
    pg.wait_for_selector('[data-testid="home-bell-asr"]', timeout=60000)
    pg.wait_for_timeout(5000)  # the other tabs are prepared
    pg.evaluate(WATCH)
    pg.context.new_cdp_session(pg).send('Emulation.setCPUThrottlingRate', {'rate': throttle})
    out = {}
    for name, what in STEPS:
        try:
            if what != BACK:
                el = pg.locator(f'[data-testid="{what}"]:visible').first
                el.scroll_into_view_if_needed(timeout=8000)
                pg.wait_for_timeout(150)
            pg.evaluate('() => { const w = window.__w; w.t0 = 0; w.first = w.last = 0; w.tasks = []; w.armed = 1; }')
            pg.wait_for_timeout(120)
            if what == BACK:
                pg.evaluate("""() => { const w = window.__w; w.armed = 0; w.t0 = performance.now();
                  if (document.querySelector('[aria-modal="true"]')) document.dispatchEvent(new KeyboardEvent('keyup', { key: 'Escape', bubbles: true })); else window.__back(); }""")
            else:
                x = el.bounding_box(); pg.mouse.click(x['x'] + x['width'] / 2, x['y'] + x['height'] / 2)
            quiet(pg)
            w = pg.evaluate('() => window.__w')
            tasks = [s + d - max(s, w['t0']) for s, d in w['tasks'] if s + d > w['t0']]
            out[name] = [w['first'] - w['t0'] if w['first'] else None, sum(tasks), max([s + d for s, d in w['tasks']] + [w['first'] or w['t0']]) - w['t0']]
        except Exception as e:
            out[name] = ['ERR ' + str(e).split('\n')[0][:80]]
            break
    b.close()
    return out

with sync_playwright() as pw:
    runs = [once(pw, pathlib.Path(web, 'index.html').as_uri(), float(os.environ.get('THROTTLE', 6))) for _ in range(int(os.environ.get('RUNS', 3)))]
res = {}
for name, _ in STEPS:
    got = [r[name] for r in runs if name in r]
    ok = [g for g in got if len(g) == 3 and g[0] is not None]
    res[name] = [round(statistics.median(c)) for c in zip(*ok)] if ok else got
    print(f'{name:22}', res[name])
if args: json.dump(res, open(args[0], 'w'), indent=1)
