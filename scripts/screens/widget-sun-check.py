# The sun and the moon drawn whole on the widgets (Mohamed, 21 Dec 07:23: «الشمس متاكلة»): each widget
# at a phone's size and at its smallest, the sun at sunrise, 5%, 15%, noon, 85%, 95% and sunset, and
# the moon at night, at twice the size (a phone's pixels).
#
#   WIDGET_DUMP=/tmp/wthemes.json npx jest __tests__/tools/widgetThemes.dump.tsx --testMatch '**/*.dump.tsx'
#   python3 scripts/screens/widget-sun-check.py /tmp/wthemes.json out.png
import json, os, subprocess, sys, tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
src = open(os.path.join(HERE, 'render-widgets.py'), encoding='utf-8').read()
ns = {'__file__': os.path.join(HERE, 'render-widgets.py')}
exec(src[: src.index('for z in sizes:')].replace('sizes=json.load(open(sys.argv[1]))', 'sizes=[]').replace('out=sys.argv[2]', 'out=None'), ns)
node, FIT, fr, fb = ns['node'], ns['FIT'], ns['fr'], ns['fb']

data = json.load(open(sys.argv[1]))
out = sys.argv[2]
AT = ['الشروق ٠٪', '٥٪', '١٥٪', '٥٠٪', '٨٥٪', '٩٥٪', 'الغروب ١٠٠٪', 'ليلًا']
body = ''
for r in data['sun']:
    cells = ''
    for i, w in enumerate(r['widgets']):
        cells += f'<figure><div class="w" style="width:{w["w"]}px;height:{w["h"]}px">{node(w["tree"])}</div><figcaption>{AT[i]}</figcaption></figure>'
    body += f'<h3 dir="ltr">{r["label"]}</h3><div class="row">{cells}</div>'

page = f'''<!DOCTYPE html><html><head><meta charset="utf-8"><style>
@font-face{{font-family:Plex;font-weight:400;src:url("file://{fr}")}}@font-face{{font-family:Plex;font-weight:700;src:url("file://{fb}")}}
*{{box-sizing:border-box}}html{{background:#000}}body{{margin:0;background:#1E4A2C;padding:14px;direction:ltr;font-family:Plex;width:max-content}}
h3{{color:#fff;margin:12px 0 6px;font-size:15px}}figure{{margin:0}}figcaption{{color:#fff;font-size:12px;text-align:center;direction:rtl}}
.row{{display:flex;gap:10px;align-items:flex-start;flex-wrap:wrap;width:1420px}}.w{{border-radius:18px;overflow:hidden;flex:none}}
</style></head><body>{body}{FIT}</body></html>'''
tmp = tempfile.mkdtemp(prefix='sun-')
html = os.path.join(tmp, 'sheet.html')
open(html, 'w', encoding='utf-8').write(page)
shot = os.path.join(tmp, 'sheet.png')
for _ in range(3):  # headless Chrome now and then exits without a picture when memory is short
    subprocess.run(['google-chrome', '--headless=new', '--no-sandbox', '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=2',
                    '--window-size=1460,7000', f'--screenshot={shot}', 'file://' + html], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    if os.path.exists(shot):
        break
from PIL import Image, ImageChops
im = Image.open(shot).convert('RGB')
box = ImageChops.difference(im, Image.new('RGB', im.size, (0, 0, 0))).getbbox()
im.crop((0, 0, box[2], box[3])).save(out, optimize=True)
print(out, Image.open(out).size)
