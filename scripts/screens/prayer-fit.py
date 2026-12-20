# Before/after sheet of the four prayer widgets at the sizes launchers give them (Mohamed, 20 Dec 22:57:
# the empty bands and the small text). Each cell shows the widget as it was (left) and as it is (right).
#
#   WIDGET_DUMP=/tmp/pfit/before.json npx jest __tests__/tools/prayerFit.dump.tsx --testMatch '**/*.dump.tsx'   (on the old code)
#   WIDGET_DUMP=/tmp/pfit/after.json  npx jest __tests__/tools/prayerFit.dump.tsx --testMatch '**/*.dump.tsx'
#   python3 scripts/screens/prayer-fit.py /tmp/pfit/before.json /tmp/pfit/after.json out.png [all]
import json, os, subprocess, sys, tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
src = open(os.path.join(HERE, 'render-widgets.py'), encoding='utf-8').read()
ns = {'__file__': os.path.join(HERE, 'render-widgets.py')}
exec(src[: src.index('for z in sizes:')].replace('sizes=json.load(open(sys.argv[1]))', 'sizes=[]').replace('out=sys.argv[2]', 'out=None'), ns)
node, FIT, fr, fb = ns['node'], ns['FIT'], ns['fr'], ns['fb']

before = json.load(open(sys.argv[1]))
after = json.load(open(sys.argv[2]))
out = sys.argv[3]
full = len(sys.argv) > 4 and sys.argv[4] == 'all'

def pick(trees, key, label, phone, lang, font):
    return next((t for t in trees if t['key'] == key and t['label'] == label and t['phone'] == phone and t['lang'] == lang and t['font'] == font), None)

NAMES = {'ptimes': '«المواقيت والقوس»', 'pwide': '«أ»', 'plist': '«ب»', 'parc': '«ج»'}
LABELS = {}
for t in after:
    LABELS.setdefault(t['key'], [])
    if t['label'] not in LABELS[t['key']]: LABELS[t['key']].append(t['label'])
# (phone, lang, font, caption)
ROWS = [(0, 'ar', 1, 'أصغر مقاس مسموح'), (320, 'ar', 1, 'شاشة ٣٢٠'), (360, 'ar', 1, 'شاشة ٣٦٠'), (412, 'ar', 1, 'شاشة ٤١٢'), (360, 'ar', 1.4, 'شاشة ٣٦٠، خط ١٫٤'), (360, 'en', 1, '360, English')]
if not full: ROWS = [r for r in ROWS if r[0] in (0, 320, 412) and r[2] == 1 and r[1] == 'ar'] + [(360, 'ar', 1.4, 'شاشة ٣٦٠، خط ١٫٤')]

def widget(t, tag):
    if not t: return '<div class="w miss">—</div>'
    return f'<div class="one"><div class="tag">{tag}</div><div class="w" style="width:{t["w"]}px;height:{t["h"]}px">{node(t["tree"])}</div></div>'

body = ''
for key, name in NAMES.items():
    body += f'<h2>{name}</h2>'
    for phone, lang, font, cap in ROWS:
        cells = ''
        for label in LABELS[key]:
            if (label == 'min') != (phone == 0): continue
            a = pick(after, key, label, phone, lang, font)
            b = pick(before, key, label, phone, lang, font)
            if not a: continue
            dims = f'{a["w"]}×{a["h"]}'
            cells += f'<div class="cell"><div class="cap"><span dir="ltr">{"" if label == "min" else label} &nbsp; {dims}</span></div><div class="pair">{widget(b, "قبل")}{widget(a, "بعد")}</div></div>'
        body += f'<div class="row"><div class="rcap">{cap}</div>{cells}</div>'

page = f'''<!DOCTYPE html><html><head><meta charset="utf-8"><style>
@font-face{{font-family:Plex;font-weight:400;src:url("file://{fr}")}}@font-face{{font-family:Plex;font-weight:700;src:url("file://{fb}")}}
*{{box-sizing:border-box}}body{{margin:0;background:#2f4a35;padding:18px;direction:ltr;font-family:Plex;width:max-content}}
h2{{color:#fff;margin:14px 0 6px;font-size:22px;direction:rtl}}
.row{{display:flex;gap:22px;align-items:flex-start;margin-bottom:14px}}.rcap{{color:#cfe;width:110px;font-size:14px;direction:rtl;padding-top:22px}}
.cell{{display:flex;flex-direction:column;gap:4px}}.cap{{color:#fff;font-size:13px;direction:rtl}}
.pair{{display:flex;gap:10px;align-items:flex-start}}.one{{display:flex;flex-direction:column;gap:2px}}.tag{{color:#cfe;font-size:11px;direction:rtl}}
.w{{border-radius:22px;overflow:hidden}}.miss{{color:#fff}}
</style></head><body>{body}{FIT}</body></html>'''
page = page.replace('>01:55</span>', '>٠١:٥٥</span>')
tmp = tempfile.mkdtemp(prefix='pfit-')
html = os.path.join(tmp, 'sheet.html')
open(html, 'w', encoding='utf-8').write(page)
shot = os.path.join(tmp, 'sheet.png')
subprocess.run(['google-chrome', '--headless=new', '--no-sandbox', '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=1',
                '--window-size=2600,16000', f'--screenshot={shot}', 'file://' + html], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
from PIL import Image, ImageChops
im = Image.open(shot).convert('RGB')
bg = Image.new('RGB', im.size, im.getpixel((2, 2)))
box = ImageChops.difference(im, bg).getbbox()
im.crop((0, 0, min(im.width, box[2] + 18), min(im.height, box[3] + 18))).save(out, optimize=True)
print(out, Image.open(out).size)
