# Sheet of the eight widgets in every look of Settings → الودجتات (Mohamed, 20 Dec 23:14–23:24), the
# weather over the sun and the moon (23:19), and a small and a large launcher with larger text.
#
#   WIDGET_DUMP=/tmp/wthemes.json npx jest __tests__/tools/widgetThemes.dump.tsx --testMatch '**/*.dump.tsx'
#   python3 scripts/screens/widget-themes.py /tmp/wthemes.json out.png
import json, os, subprocess, sys, tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
src = open(os.path.join(HERE, 'render-widgets.py'), encoding='utf-8').read()
ns = {'__file__': os.path.join(HERE, 'render-widgets.py')}
exec(src[: src.index('for z in sizes:')].replace('sizes=json.load(open(sys.argv[1]))', 'sizes=[]').replace('out=sys.argv[2]', 'out=None'), ns)
node, FIT, fr, fb = ns['node'], ns['FIT'], ns['fr'], ns['fb']

data = json.load(open(sys.argv[1]))
out = sys.argv[2]
LABEL = {
    'default': 'الافتراضي: اللوحة بالأساسي، والباقي سماوي', 'base': 'الأساسي داكن', 'base-light': 'الأساسي فاتح', 'navy': 'كحلي', 'sky': 'سماوي',
    'dawn': 'فجر', 'emerald': 'زمردي', 'auto-dawn': 'تلقائي عند الفجر', 'auto-day': 'تلقائي نهارًا', 'auto-night': 'تلقائي ليلًا',
    'opacity-60': 'سماوي بشفافية ٦٠٪', 'small-font13': 'شاشة صغيرة، خط ١٣٠٪', 'large-font13': 'شاشة كبيرة، خط ١٣٠٪', 'off': 'بلا حرارة ولا ثوانٍ ولا درع ولا تاريخ',
}
WX = {'clear': 'صافٍ', 'dim': 'شمس غير ساطعة', 'mostly': 'قليل السحاب', 'mostlyDim': 'قليل السحاب، شمس غير ساطعة', 'partly': 'غائم جزئيًا', 'cloud': 'غائم', 'dark': 'غائم كثيف', 'fog': 'ضباب', 'drizzle': 'رذاذ', 'rain': 'مطر', 'showers': 'زخات', 'snow': 'ثلج', 'storm': 'عاصفة رعدية', 'dust': 'غبار'}

body = ''
for r in data['rows']:
    cells = ''.join(f'<div class="w" style="width:{w["w"]}px;height:{w["h"]}px">{node(w["tree"])}</div>' for w in r['widgets'])
    body += f'<h3>{LABEL.get(r["label"], r["label"])}</h3><div class="row">{cells}</div>'
wx = ''
for k in data['wx']:
    cells = ''.join(f'<div class="w" style="width:{w["w"]}px;height:{w["h"]}px">{node(w["tree"])}</div>' for w in k['widgets'])
    wx += f'<div class="wxr"><span>{WX[k["kind"]]}</span><div class="row zoom">{cells}</div></div>'
body += f'<h3>الشمس والقمر حسب الطقس، عن قرب: الصلاة القادمة نهارًا ثم ليلًا، واللوحة نهارًا ثم ليلًا</h3>{wx}'

page = f'''<!DOCTYPE html><html><head><meta charset="utf-8"><style>
@font-face{{font-family:Plex;font-weight:400;src:url("file://{fr}")}}@font-face{{font-family:Plex;font-weight:700;src:url("file://{fb}")}}
*{{box-sizing:border-box}}html{{background:#000}}body{{margin:0;background:radial-gradient(circle at 30% 10%,#6E9A5A,transparent 40%),linear-gradient(170deg,#2F5A2A,#1E4A2C 45%,#143A24);padding:18px;direction:ltr;font-family:Plex;width:max-content}}
h3{{color:#fff;margin:14px 0 8px;font-size:18px;direction:rtl}}
.row{{display:flex;gap:14px;align-items:flex-start;flex-wrap:nowrap}}.w{{border-radius:22px;overflow:hidden;flex:none}}
.wxr{{display:flex;align-items:center;gap:14px;color:#fff;font-size:20px;direction:rtl;margin:10px 0}}.wxr>span{{width:110px;font-weight:700}}.zoom{{zoom:1.5;direction:ltr}}
</style></head><body>{body}{FIT}</body></html>'''
page = page.replace('>01:55</span>', '>٠١:٥٥</span>')
tmp = tempfile.mkdtemp(prefix='wthemes-')
html = os.path.join(tmp, 'sheet.html')
open(html, 'w', encoding='utf-8').write(page)
shot = os.path.join(tmp, 'sheet.png')
subprocess.run(['google-chrome', '--headless=new', '--no-sandbox', '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=1',
                '--window-size=3200,9000', f'--screenshot={shot}', 'file://' + html], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
from PIL import Image, ImageChops
im = Image.open(shot).convert('RGB')
# Outside the page the canvas is black: crop to the page.
box = ImageChops.difference(im, Image.new('RGB', im.size, (0, 0, 0))).getbbox()
im.crop((0, 0, box[2], box[3])).save(out, optimize=True)
print(out, Image.open(out).size)
