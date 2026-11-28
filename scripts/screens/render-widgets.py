# Draws the dumped widget trees as HTML (an approximation of Android's layout) for screenshots.
import json,html
import sys,os
ROOT=os.path.abspath(os.path.join(os.path.dirname(__file__),'..','..'))
sizes=json.load(open(sys.argv[1]))
out=sys.argv[2]
def col(c):
    if not c: return None
    c=c.lstrip('#')
    if len(c)==8:
        a=int(c[0:2],16)/255; r,g,b=(int(c[i:i+2],16) for i in (2,4,6))
        return f'rgba({r},{g},{b},{a:.3f})'
    return '#'+c
def box(d,name):
    if not d: return ''
    if isinstance(d,(int,float)): return f'{name}:{d}px;'
    return f"{name}:{d.get('top',0)}px {d.get('right',0)}px {d.get('bottom',0)}px {d.get('left',0)}px;"
def grav(g,horizontal):
    if g is None: return ''
    h = g & 0x800007 if g & 0x800000 else g & 7
    v = g & 0x70
    hmap={1:'center',3:'flex-start',5:'flex-end',0x800003:'flex-start',0x800005:'flex-end'}
    vmap={0x10:'center',0x30:'flex-start',0x50:'flex-end'}
    hj=hmap.get(h if h not in(0x800000,) else 3,'flex-start'); vj=vmap.get(v,'flex-start')
    if g in (17,): hj=vj='center'
    return (f'justify-content:{hj};align-items:{vj};' if horizontal else f'justify-content:{vj};align-items:{hj};')
def node(n,parent_h=None):
    p=n['props']; ty=n['type']; s=''
    w=p.get('width'); h=p.get('height')
    if w=='match_parent': s+='align-self:stretch;width:auto;' if parent_h is False else 'width:100%;'
    elif isinstance(w,(int,float)): s+=f'width:{w}px;flex-shrink:0;'
    if h=='match_parent': s+='height:100%;'
    elif isinstance(h,(int,float)): s+=f'height:{h}px;flex-shrink:0;'
    if p.get('weight'): s+=f"flex:{p['weight']} 1 0;"
    s+=box(p.get('padding'),'padding')+box(p.get('margin'),'margin')
    if p.get('backgroundColor'): s+=f"background:{col(p['backgroundColor'])};"
    br=p.get('borderRadius')
    if br: s+=f"border-radius:{br.get('topLeft',0)}px {br.get('topRight',0)}px {br.get('bottomRight',0)}px {br.get('bottomLeft',0)}px;"
    if ty=='TextWidget':
        fw='700' if p.get('fontWeight')=='bold' else '400'
        return f'<span style="{s}font-family:Plex;font-size:{p.get("fontSize",14)}px;font-weight:{fw};color:{col(p.get("color"))};white-space:nowrap;line-height:1.35">{html.escape(p["text"])}</span>'
    if ty=='SvgWidget':
        svg=p.get('svgString') or p.get('svg') or ''
        return f'<div style="{s}display:flex">{svg.replace("<svg ","<svg style=\"width:100%;height:100%\" ",1)}</div>'
    cd=(p.get('clickActionData') or {})
    if isinstance(cd,dict) and 'countdownTo' in cd:
        return f'<div style="{s}display:flex;{grav(p.get("gravity"),False)}"><span style="font-family:Plex;font-weight:700;font-size:{cd["size"]}px;color:{cd["color"]}">01:55</span></div>'
    horiz = p.get('orientation')=='HORIZONTAL'
    s+=f"display:flex;flex-direction:{'row' if horiz else 'column'};"+grav(p.get('gravity'),horiz)
    inner=''.join(node(c,horiz) for c in n.get('children') or [])
    return f'<div style="{s}">{inner}</div>'

import glob
fr=glob.glob(os.path.join(ROOT,'node_modules/@expo-google-fonts/ibm-plex-sans-arabic/400Regular/*.ttf'))[0]
fb=glob.glob(os.path.join(ROOT,'node_modules/@expo-google-fonts/ibm-plex-sans-arabic/700Bold/*.ttf'))[0]
for z in sizes:
    page=f'''<!DOCTYPE html><html><head><meta charset="utf-8"><style>
@font-face{{font-family:Plex;font-weight:400;src:url("file://{fr}")}}
@font-face{{font-family:Plex;font-weight:700;src:url("file://{fb}")}}
*{{box-sizing:border-box}}
body{{margin:0;background:linear-gradient(160deg,#2f5a35,#173d22 60%,#0f2a17);min-height:100vh;display:flex;flex-direction:column;align-items:center;gap:18px;padding:22px 0;direction:ltr}}
.w{{border-radius:24px;overflow:hidden}}
</style></head><body>
<div class="w" style="width:{z['w']//2}px;height:{z['w']//2}px">{node(z["shield"])}</div>
<div class="w" style="width:{z['w']}px;height:{z['medium']}px">{node(z["times"])}</div>
<div class="w" style="width:{z['w']}px;height:{z['large']}px">{node(z["board"])}</div>
</body></html>'''
    open(os.path.join(out,f"widgets@{z['name']}.html"),'w').write(page)
print('ok')
