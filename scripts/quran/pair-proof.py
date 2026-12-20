#!/usr/bin/env python3
"""
Proof for «الحكم بين كلمتين» on Android 12+ (Islamic and Hafs reviews, 20 Dec): draws each pair as the native
word view (QuranWordView) does, offline with HarfBuzz and FreeType, and puts the solid line under the letters of
the rule and the dots under the letters of its cause, measured as QuranWordView.collectLines measures them
(the bounds of the glyphs that draw a letter of the range; a kashida counts by its own letter, a mark never).

  PAIR_DUMP=/tmp/pairs.json npx jest __tests__/tools/pairs.dump.ts --testMatch '**/*.dump.ts'
  python3 scripts/quran/pair-proof.py /tmp/pairs.json /home/claude/pair-proof.png

Under each pair it writes the letters each line covers, so the proof can be read without the picture.
"""
import importlib.util
import json
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

HERE = Path(__file__).resolve().parent
spec = importlib.util.spec_from_file_location('native_proof', HERE / 'native-proof.py')
np_ = importlib.util.module_from_spec(spec)
spec.loader.exec_module(np_)

PX = 64
GAP = 28
ROW = 150
WIDTH = 900
THICK = 5
LATIN = '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'


def glyph_boxes(word, runs):
    """The view's glyphs with their pixel box (left, right) from the word's left edge, their owner and letters."""
    drawn = np_.view_glyphs(word, runs)
    if drawn is None:
        return None, None
    scale = PX / np_.UPEM
    x = 0.0
    out = []
    for (gid, cl, adv, xo, yo), owner, letters, pieces, marks in drawn:
        mask, left, _ = np_.glyph_mask(gid, PX)
        if mask is not None:
            gx = x + xo * scale + left
            out.append((gx, gx + mask.width, owner, letters))
        else:
            out.append((None, None, owner, letters))
        x += adv * scale
    return drawn, out


def line_of(word, boxes, frm, to):
    """QuranWordView.collectLines for one mark range: (left, right) and the characters it covers."""
    left, right, chars = None, None, []
    for gl, gr, owner, letters in boxes:
        inside = any(frm <= i < to for i in letters) or (not letters and frm <= owner < to and not np_.is_mark(word[owner]))
        if not inside or gl is None:
            continue
        left = gl if left is None else min(left, gl)
        right = gr if right is None else max(right, gr)
        chars += [word[i] for i in (letters or [owner])]
    return left, right, ''.join(chars)


def main(src, out):
    items = json.load(open(src, encoding='utf-8'))
    img = Image.new('RGB', (WIDTH, ROW * len(items) + 60), 'white')
    d = ImageDraw.Draw(img)
    small = ImageFont.truetype(LATIN, 15)
    d.text((16, 16), 'Android 12+ (QuranWordView, offline HarfBuzz/FreeType): solid = the rule, dots = its cause', fill=(60, 60, 60), font=small)
    report = []
    for n, it in enumerate(items):
        p = it['pair']
        top = 60 + n * ROW
        baseline = top + 80
        x_right = WIDTH - 40
        colour = np_.rgb(p['ruleIndex'])
        covered = []
        for k, w in enumerate(it['words']):
            text, runs = w['text'], w['runs']
            drawn, boxes = glyph_boxes(text, runs)
            if drawn is None:
                width = np_.draw_run(img, np_.shape(text), x_right, baseline, PX, np_.INK_ONLY)
                covered.append('(not shaped: no lines)')
                x_right -= width + GAP
                continue
            width = np_.draw_run(img, [g[0] for g in drawn], x_right, baseline, PX, lambda j, drawn=drawn: drawn[j][3])
            x0 = x_right - width
            rng = p['on'] if p['on'][0] == k else p['cause'] if p['cause'][0] == k else None
            if rng:
                left, right, chars = line_of(text, boxes, rng[1], rng[2])
                y = baseline + 34
                if left is not None:
                    if rng is p['on']:
                        d.rounded_rectangle((x0 + left, y, x0 + right, y + THICK), radius=THICK // 2, fill=colour)
                    else:
                        xx = x0 + right
                        while xx > x0 + left:
                            d.ellipse((xx - THICK, y, xx, y + THICK), fill=colour)
                            xx -= THICK * 2.2
                covered.append(f"{'line' if rng is p['on'] else 'dots'}: {chars!r} of {text!r}")
            x_right = x0 - GAP
        caption = f"{it['sura']}:{it['aya']}  {p['rule']}  bearer={p['bearer']}  on={p['onLetter']}  cause={p['causeLetter']}" + ('  pause' if p['pause'] else '')
        d.text((16, top + 4), caption, fill=(90, 90, 90), font=small)
        report.append(caption + '\n    ' + '\n    '.join(covered))
    img.save(out)
    print('\n'.join(report))


if __name__ == '__main__':
    main(sys.argv[1] if len(sys.argv) > 1 else '/tmp/pairs.json', sys.argv[2] if len(sys.argv) > 2 else '/home/claude/pair-proof.png')
