# Renders the picker previews of the home-screen widgets (Mohamed, 20 Dec: the widget list showed only
# the app icon). Each widget is drawn alone from its own layout tree (__tests__/tools/previewTrees.tsx:
# Arabic, the dark widget theme, 21 Dec 10:30 with the morning azkar read, a phone-sized cell), on a
# transparent page, then saved to assets/widget-previews/<name>.png, which app.json gives to the widget
# plugin as `previewImage`. Run it after any change to what a widget draws (21 Dec, board
# «azkartimesarc»: the list showed the old arc); the dump also writes the trees' fingerprints, which
# __tests__/config/widgetPreviews.test.ts checks:
#
#   npm run previews
import json, os, subprocess, sys, tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, '..', '..'))
src = open(os.path.join(HERE, 'render-widgets.py'), encoding='utf-8').read()
# The drawing functions of render-widgets.py, without its page loop.
ns = {'__file__': os.path.join(HERE, 'render-widgets.py')}
exec(src[: src.index('for z in sizes:')].replace('sizes=json.load(open(sys.argv[1]))', 'sizes=[]').replace('out=sys.argv[2]', 'out=None'), ns)
node, FIT, fr, fb = ns['node'], ns['FIT'], ns['fr'], ns['fb']

trees = json.load(open(sys.argv[1]))
z = next(t for t in trees if t['name'] == 'phone' and t['lang'] == 'ar' and t['theme'] == 'dark' and t['variant'] == 'pwday')
W, M, L = z['w'], z['medium'], min(z['large'], 300)
# widget name in app.json -> (tree key, width, height)
WIDGETS = {
    'AzkarTimes': ('times', W, M),
    'AzkarShield': ('shield', W // 2, W // 2),
    'AzkarBoard': ('board', W, z['large']),
    'AzkarWird': ('wird', W, M),
    'AzkarAll': ('all0', W, M),
    'AzkarHadith': ('hadith', W, M),
    'AzkarAlerts': ('alerts', W, M),
    'PrayerWide': ('pwide', W, M),
    'PrayerLine': ('pline', W, M),
    'PrayerList': ('plist', W, L),
    'PrayerArc': ('parc', W, L),
    'PrayerTimes': ('ptimes', W // 2, L),
}
SCALE = 1.6  # the widest preview, 340 dp, comes out at 544 px
out = os.path.join(ROOT, 'assets', 'widget-previews')
os.makedirs(out, exist_ok=True)
tmp = tempfile.mkdtemp(prefix='wprev-')
for name, (key, w, h) in WIDGETS.items():
    page = f'''<!DOCTYPE html><html><head><meta charset="utf-8"><style>
@font-face{{font-family:Plex;font-weight:400;src:url("file://{fr}")}}
@font-face{{font-family:Plex;font-weight:700;src:url("file://{fb}")}}
*{{box-sizing:border-box}}html,body{{margin:0;background:transparent;direction:ltr}}
.w{{border-radius:22px;overflow:hidden;width:{w}px;height:{h}px}}
</style></head><body><div class="w">{node(z[key])}</div>{FIT}</body></html>'''
    # The live countdown's stand-in in Arabic digits, as an Arabic phone shows it.
    page = page.replace('>01:55</span>', '>' + z.get('count', '٠١:٥٥') + '</span>')
    html = os.path.join(tmp, f'{name}.html')
    open(html, 'w', encoding='utf-8').write(page)
    shot = os.path.join(tmp, f'{name}.png')
    subprocess.run(['google-chrome', '--headless=new', '--no-sandbox', '--disable-gpu', '--hide-scrollbars', f'--force-device-scale-factor={SCALE}',
                    '--default-background-color=00000000', f'--window-size={w},{h}', f'--screenshot={shot}', 'file://' + html],
                   check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    from PIL import Image
    im = Image.open(shot).convert('RGBA').crop((0, 0, round(w * SCALE), round(h * SCALE)))
    # A palette PNG keeps the files small (the corners stay transparent).
    im.quantize(colors=256, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.NONE).save(os.path.join(out, f'{name.lower()}.png'), optimize=True)
    print(name, im.size, os.path.getsize(os.path.join(out, f'{name.lower()}.png')))
