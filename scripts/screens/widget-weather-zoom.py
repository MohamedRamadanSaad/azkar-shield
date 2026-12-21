# The weather on the sun at a phone's real size, drawn at twice the pixels so it reads on a phone
# (21 Dec): the four prayer widgets and the dashboard, the sun before noon, at noon and after it,
# in rain and in cloud; one row each.
#
#   WIDGET_DUMP=/tmp/wthemes.json npx jest __tests__/tools/widgetThemes.dump.tsx --testMatch '**/*.dump.tsx'
#   python3 scripts/screens/widget-weather-zoom.py /tmp/wthemes.json out.png
import json, os, subprocess, sys, tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
src = open(os.path.join(HERE, 'render-widgets.py'), encoding='utf-8').read()
ns = {'__file__': os.path.join(HERE, 'render-widgets.py')}
exec(src[: src.index('for z in sizes:')].replace('sizes=json.load(open(sys.argv[1]))', 'sizes=[]').replace('out=sys.argv[2]', 'out=None'), ns)
node, FIT, fr, fb = ns['node'], ns['FIT'], ns['fr'], ns['fb']

data = json.load(open(sys.argv[1]))
out = sys.argv[2]
NAME = {'PrayerWide': 'الصلاة القادمة', 'PrayerList': 'المواقيت والقوس', 'PrayerArc': 'القوس الكبير', 'PrayerTimes': 'المواقيت', 'AzkarTimes': 'اللوحة'}
KIND = {'rain': 'مطر', 'cloud': 'غائم'}
body = ''
for r in data['zoom']:
    name, kind = r['label'].split()
    cells = ''.join(f'<div class="c"><div class="w" style="width:{w["w"]}px;height:{w["h"]}px">{node(w["tree"])}</div><span>{t}</span></div>'
                    for w, t in zip(r['widgets'], ['قبل الظهر', 'الظهر', 'بعد الظهر']))
    body += f'<h3>{NAME[name]}: {KIND[kind]}</h3><div class="row">{cells}</div>'

page = f'''<!DOCTYPE html><html><head><meta charset="utf-8"><style>
@font-face{{font-family:Plex;font-weight:400;src:url("file://{fr}")}}@font-face{{font-family:Plex;font-weight:700;src:url("file://{fb}")}}
*{{box-sizing:border-box}}html{{background:#000}}body{{margin:0;background:radial-gradient(circle at 30% 10%,#6E9A5A,transparent 40%),linear-gradient(170deg,#2F5A2A,#1E4A2C 45%,#143A24);padding:16px;direction:ltr;font-family:Plex;width:max-content}}
h3{{color:#fff;margin:14px 0 8px;font-size:20px;direction:rtl}}
.row{{display:flex;gap:14px;align-items:flex-start;direction:rtl}}.c{{display:flex;flex-direction:column;align-items:center;gap:4px;color:#fff;font-size:15px}}.w{{border-radius:22px;overflow:hidden;flex:none;direction:ltr}}
</style></head><body>{body}{FIT}</body></html>'''
page = page.replace('>01:55</span>', '>٠١:٥٥</span>')
tmp = tempfile.mkdtemp(prefix='wxzoom-')
html = os.path.join(tmp, 'sheet.html')
open(html, 'w', encoding='utf-8').write(page)
shot = os.path.join(tmp, 'sheet.png')
subprocess.run(['google-chrome', '--headless=new', '--no-sandbox', '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=2',
                '--window-size=1200,4200', f'--screenshot={shot}', 'file://' + html], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
from PIL import Image, ImageChops
im = Image.open(shot).convert('RGB')
box = ImageChops.difference(im, Image.new('RGB', im.size, (0, 0, 0))).getbbox()
im.crop((0, 0, box[2], box[3])).save(out, optimize=True)
print(out, Image.open(out).size)
