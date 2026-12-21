# A sheet of widgets at twice their size (a phone's pixels), one row per label, each widget with its
# caption, from a dump of {rows: [{label, widgets: [{cap, w, h, tree}]}]} (__tests__/tools/*.dump.tsx).
#
#   WIDGET_DUMP=/tmp/wdates.json npx jest __tests__/tools/widgetDates.dump.tsx --testMatch '**/*.dump.tsx'
#   python3 scripts/screens/widget-sheet.py /tmp/wdates.json out.png
import json, os, sys, tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
src = open(os.path.join(HERE, 'render-widgets.py'), encoding='utf-8').read()
ns = {'__file__': os.path.join(HERE, 'render-widgets.py')}
exec(src[: src.index('for z in sizes:')].replace('sizes=json.load(open(sys.argv[1]))', 'sizes=[]').replace('out=sys.argv[2]', 'out=None'), ns)
node, FIT, fr, fb = ns['node'], ns['FIT'], ns['fr'], ns['fb']

data = json.load(open(sys.argv[1]))
out = sys.argv[2]
body = ''
for r in data['rows']:
    cells = ''.join(f'<figure><div class="w" style="width:{w["w"]}px;height:{w["h"]}px">{node(w["tree"])}</div><figcaption>{w["cap"]}</figcaption></figure>' for w in r['widgets'])
    body += f'<h3 dir="ltr">{r["label"]}</h3><div class="row">{cells}</div>'
page = f'''<!DOCTYPE html><html><head><meta charset="utf-8"><style>
@font-face{{font-family:Plex;font-weight:400;src:url("file://{fr}")}}@font-face{{font-family:Plex;font-weight:700;src:url("file://{fb}")}}
*{{box-sizing:border-box}}html{{background:#000}}body{{margin:0;background:#6B7B8C;padding:14px;direction:ltr;font-family:Plex;width:max-content}}
h3{{color:#fff;margin:12px 0 6px;font-size:15px}}figure{{margin:0}}figcaption{{color:#fff;font-size:12px;text-align:center;direction:rtl}}
.row{{display:flex;gap:10px;align-items:flex-start;flex-wrap:wrap;width:2200px}}.w{{border-radius:18px;overflow:hidden;flex:none}}
</style></head><body>{body}{FIT}</body></html>'''
tmp = tempfile.mkdtemp(prefix='sheet-')
html = os.path.join(tmp, 'sheet.html')
open(html, 'w', encoding='utf-8').write(page)
# Playwright's Chromium: headless Chrome now and then exits without a picture when memory is short.
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b = p.chromium.launch(args=['--disable-gpu', '--no-sandbox'])
    pg = b.new_page(viewport={'width': 2240, 'height': 1000}, device_scale_factor=2)
    pg.goto('file://' + html)
    pg.wait_for_timeout(800)
    pg.screenshot(path=out, full_page=True)
    b.close()
print(out)
