# Draws the dumped widget trees as HTML (an approximation of Android's layout) for screenshots.
import json,html,re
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
    # LinearLayout with WRAP_CONTENT and a weight (BaseWidget.java): the content's own size, then the space left
    # over (or lacking) shared by weight; a child without one keeps its size.
    if p.get('weight'): s+=f"flex:{p['weight']} {p['weight']} auto;min-width:0;min-height:0;"
    s+=box(p.get('padding'),'padding')+box(p.get('margin'),'margin')
    if p.get('backgroundColor'): s+=f"background:{col(p['backgroundColor'])};"
    bg=p.get('backgroundGradient')
    if bg:
        deg={'TOP_BOTTOM':180,'TL_BR':135,'TR_BL':225,'LEFT_RIGHT':90,'RIGHT_LEFT':270,'BOTTOM_TOP':0,'BL_TR':45,'BR_TL':315}[bg['orientation']]
        s+=f"background:linear-gradient({deg}deg,{col(bg['from'])},{col(bg['to'])});"
    br=p.get('borderRadius')
    if br: s+=f"border-radius:{br.get('topLeft',0)}px {br.get('topRight',0)}px {br.get('bottomRight',0)}px {br.get('bottomLeft',0)}px;"
    if ty=='TextWidget':
        fw='700' if p.get('fontWeight')=='bold' else '400'
        # Android: one line unless maxLines says otherwise; an ellipsis when truncate is set;
        # autosize shrinks the font to the fixed box (TextWidget.java: from 1 sp up, a step of 1); alignment by gravity.
        lines=p.get('maxLines')
        clip=''
        if p.get('truncate') or lines:
            clip='overflow:hidden;text-overflow:ellipsis;min-width:0;flex-shrink:1;'
            if lines and lines>1: clip+=f'display:-webkit-box;-webkit-line-clamp:{lines};-webkit-box-orient:vertical;white-space:normal;'
        ta={'left':'left','right':'right','center':'center'}.get(p.get('textAlign'),'')
        fit=' data-fit="1"' if p.get('adjustsFontSizeToFit') else ''
        if p.get('truncate'): fit+=' data-truncate-ok="1"'
        # Android: a TextView without maxLines wraps when its parent is narrower than the text.
        ws='white-space:nowrap;' if lines == 1 else 'white-space:normal;min-width:0;'
        # A TextView is never wider than its parent (wrap_content is measured AT_MOST the parent's width).
        return f'<span dir="auto"{fit} style="{s}max-width:100%;font-family:Plex;font-size:{p.get("fontSize",14)}px;font-weight:{fw};color:{col(p.get("color"))};{ws}line-height:1.64;{clip}{"text-align:"+ta+";" if ta else ""}">{html.escape(p["text"])}</span>'
    if ty=='SvgWidget':
        svg=p.get('svgString') or p.get('svg') or ''
        return f'<div style="{s}display:flex">{svg.replace("<svg ","<svg style=\"width:100%;height:100%\" ",1)}</div>'
    cd=(p.get('clickActionData') or {})
    if isinstance(cd,dict) and 'countdownTo' in cd:
        # The native Chronometer is centred in its slot (gravity="center" in the patched layout).
        return f'<div style="{s}display:flex;justify-content:center;align-items:center;"><span style="font-family:Plex;font-weight:700;font-size:{cd["size"]}px;color:{cd["color"]}">01:55</span></div>'
    if ty in ('OverlapWidget','FrameLayoutWidget'):
        # A FrameLayout: every child drawn over the same box, from its top-left corner.
        inner=''.join(f'<div style="position:absolute;inset:0;display:flex">{node(c)}</div>' for c in n.get('children') or [])
        return f'<div data-overlay="1" style="{s}position:relative;">{inner}</div>'
    horiz = p.get('orientation')=='HORIZONTAL'
    # LinearLayout squeezes children to the space left (CSS flex items would refuse to shrink below their content).
    s+=f"display:flex;min-width:0;flex-direction:{'row' if horiz else 'column'};"+grav(p.get('gravity'),horiz)
    inner=''.join(node(c,horiz) for c in n.get('children') or [])
    # The native flash (lit frame of the crossfade), drawn over its slot as the launcher does.
    pulse=cd.get('pulse') if isinstance(cd,dict) else None
    if pulse=='halo':
        P='M60 6 C73.9 14.3 91.3 21.3 108 22 L108 64.4 C108 96.4 88.5 116.6 60 128 C31.5 116.6 12 96.4 12 64.4 L12 22 C28.7 21.3 46.1 14.3 60 6 Z'
        over=(f'<svg viewBox="0 0 120 134" preserveAspectRatio="xMidYMid meet" style="position:absolute;inset:0;width:100%;height:100%;pointer-events:none">'
              f'<path d="{P}" fill="none" stroke="#FF3B30" stroke-opacity="0.25" stroke-width="11" stroke-linejoin="round"/>'
              f'<path d="{P}" fill="#FF3B30" fill-opacity="0.22" stroke="#FF3B30" stroke-opacity="0.95" stroke-width="4.5" stroke-linejoin="round"/></svg>')
        return f'<div style="{s}position:relative;">{inner}{over}</div>'
    if pulse=='ink':
        # The word's own letters in the flash's red, exactly over it.
        lit=re.sub(r'(?<![-\w])color:[^;"]+', f"color:{cd['color']}", inner)
        return f'<div style="{s}position:relative;">{inner}<div data-lit="1" style="position:absolute;inset:0;display:flex">{lit}</div></div>'
    return f'<div style="{s}">{inner}</div>'

import glob
fr=glob.glob(os.path.join(ROOT,'node_modules/@expo-google-fonts/ibm-plex-sans-arabic/400Regular/*.ttf'))[0]
fb=glob.glob(os.path.join(ROOT,'node_modules/@expo-google-fonts/ibm-plex-sans-arabic/700Bold/*.ttf'))[0]
FIT='''<script>
// Once the widgets' own font is in: measured before, a name was fitted to the browser's narrower one.
document.fonts.ready.then(() => {
for (const el of document.querySelectorAll('[data-fit]')) {
  let s = parseFloat(getComputedStyle(el).fontSize);
  while (s > 1 && (el.scrollWidth > el.clientWidth || el.scrollHeight > el.clientHeight + 1)) { s -= 0.5; el.style.fontSize = s + 'px'; }
}
});
</script>'''
for z in sizes:
    tall=z.get('tall') or min(z['large'],300)
    tag='-'.join(x for x in [z.get('lang','ar'), z.get('theme','dark'), z.get('variant','')] if x)
    page=f'''<!DOCTYPE html><html><head><meta charset="utf-8"><style>
@font-face{{font-family:Plex;font-weight:400;src:url("file://{fr}")}}
@font-face{{font-family:Plex;font-weight:700;src:url("file://{fb}")}}
*{{box-sizing:border-box}}
body{{margin:0;background:linear-gradient(160deg,#2f5a35,#173d22 60%,#0f2a17);min-height:100vh;display:flex;flex-direction:column;align-items:center;gap:18px;padding:22px 0;direction:ltr}}
.w{{border-radius:24px;overflow:hidden}}
</style></head><body>
{f'<div class="w" style="width:{z["w"]//2}px;height:{z["w"]//2}px">{node(z["shield"])}</div>' if "shield" in z else ''}
{f'<div class="w" style="width:{z["w"]}px;height:{z["medium"]}px">{node(z["times"])}</div>' if "times" in z else ''}
{f'<div class="w" style="width:{z["w"]}px;height:{z["large"]}px">{node(z["board"])}</div>' if "board" in z else ''}
{f'<div class="w" style="width:{z["w"]}px;height:{tall}px">{node(z["board3"])}</div>' if "board3" in z else ''}
{''.join(f'<div class="w" style="width:{z["w"]}px;height:{z["medium"]}px">{node(z[k])}</div>' for k in ("wird", "wirdDone", "all0", "all1", "all2") if k in z)}
{''.join(f'<div class="w" style="width:{z["w"]}px;height:{z["medium"]}px">{node(z[k])}</div>' for k in ("pwide", "pline") if k in z)}
{''.join(f'<div class="w" style="width:{z["w"]}px;height:{tall}px">{node(z[k])}</div>' for k in ("plist", "parc") if k in z)}
{f'<div class="w" style="width:{z["w"]//2}px;height:{tall}px">{node(z["ptimes"])}</div>' if "ptimes" in z else ''}
{FIT}</body></html>'''
    path=os.path.join(out,f"widgets@{z['name']}-{tag}.html")
    open(path,'w').write(page)
    print(path)
