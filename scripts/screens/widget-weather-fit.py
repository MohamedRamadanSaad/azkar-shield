# The weather on the sun and the moon kept clear of the words (Mohamed, 21 Dec 00:20): the smallest
# widget sizes at large widget text, the sun or the moon at five places on its arc, for rain, storm,
# snow and fog. Outlined: the words' boxes (red) and the drawing's own box (cyan; dashed when only
# the small cloud on the disc fits).
#
#   WIDGET_DUMP=/tmp/wthemes.json npx jest __tests__/tools/widgetThemes.dump.tsx --testMatch '**/*.dump.tsx'
#   python3 scripts/screens/widget-weather-fit.py /tmp/wthemes.json out.png
import json, os, re, subprocess, sys, tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
src = open(os.path.join(HERE, 'render-widgets.py'), encoding='utf-8').read()
ns = {'__file__': os.path.join(HERE, 'render-widgets.py')}
exec(src[: src.index('for z in sizes:')].replace('sizes=json.load(open(sys.argv[1]))', 'sizes=[]').replace('out=sys.argv[2]', 'out=None'), ns)
node, FIT, fr, fb = ns['node'], ns['FIT'], ns['fr'], ns['fb']

NOTE = re.compile(r'<!--wx (\w+) (\w+) ([\d.]+) disc=([\d.,-]+) rect=([\d.,-]+) avoid=([^>]*)-->')


def outline(svg):
    m = NOTE.search(svg)
    if not m:
        return svg
    box = lambda t, c, dash='': (lambda x, y, w, h: f'<rect x="{x}" y="{y}" width="{w}" height="{h}" fill="none" stroke="{c}" stroke-width="0.8"{dash}/>')(*t.split(','))
    extra = ''.join(box(a, '#FF4D4D') for a in m.group(6).split(';') if a)
    if m.group(1) != 'none':
        extra += box(m.group(5), '#3FE0FF', ' stroke-dasharray="2 1.5"' if m.group(1) == 'badge' else '')
    return svg.replace('</svg>', extra + '</svg>')


def walk(t):
    if isinstance(t, dict):
        p = t.get('props') or {}
        for k in ('svgString', 'svg'):
            if isinstance(p.get(k), str):
                p[k] = outline(p[k])
        for c in t.get('children') or []:
            walk(c)


data = json.load(open(sys.argv[1]))
out = sys.argv[2]
KIND = {'rain': 'مطر', 'storm': 'رعد ومطر', 'snow': 'ثلج', 'fog': 'ضباب'}
body = ''
for r in data['fit']:
    kind, when = r['label'].split()
    cells = ''
    for w in r['widgets']:
        walk(w['tree'])
        cells += f'<div class="w" style="width:{w["w"]}px;height:{w["h"]}px">{node(w["tree"])}</div>'
    body += f'<h3>{KIND[kind]}، {"ليلًا" if when == "night" else "نهارًا"}: خمسة مواضع على القوس، أصغر المقاسات، خط ١٣٠٪</h3><div class="row">{cells}</div>'

page = f'''<!DOCTYPE html><html><head><meta charset="utf-8"><style>
@font-face{{font-family:Plex;font-weight:400;src:url("file://{fr}")}}@font-face{{font-family:Plex;font-weight:700;src:url("file://{fb}")}}
*{{box-sizing:border-box}}html{{background:#000}}body{{margin:0;background:#1E4A2C;padding:18px;direction:ltr;font-family:Plex;width:max-content}}
h3{{color:#fff;margin:14px 0 8px;font-size:18px;direction:rtl}}
.row{{display:flex;gap:10px;align-items:flex-start;flex-wrap:wrap;width:1580px}}.w{{border-radius:18px;overflow:hidden;flex:none}}
</style></head><body><p style="color:#fff;direction:rtl;font-size:16px">الأحمر: صناديق الكلام. السماوي: ما يغطيه رسم الطقس، ومتقطّع حين لا يتسع إلا للسحابة الصغيرة على القرص. لا يلتقي الاثنان.</p>{body}{FIT}</body></html>'''
page = page.replace('>01:55</span>', '>٠١:٥٥</span>')
tmp = tempfile.mkdtemp(prefix='wxfit-')
html = os.path.join(tmp, 'sheet.html')
open(html, 'w', encoding='utf-8').write(page)
shot = os.path.join(tmp, 'sheet.png')
subprocess.run(['google-chrome', '--headless=new', '--no-sandbox', '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=1',
                '--window-size=1640,16000', f'--screenshot={shot}', 'file://' + html], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
from PIL import Image, ImageChops
im = Image.open(shot).convert('RGB')
box = ImageChops.difference(im, Image.new('RGB', im.size, (0, 0, 0))).getbbox()
im.crop((0, 0, box[2], box[3])).save(out, optimize=True)
print(out, Image.open(out).size)
