/**
 * Layout and language audit, run inside a rendered screen (app page or widget
 * page). Returns a list of issues, each with the element's testID path, its
 * text and what is wrong. Kinds:
 *   truncated        text cut by an ellipsis or a line limit
 *   clipped          text drawn past the edge of a box that hides overflow
 *   offscreen        anything past the left or right edge of the screen
 *   outside-card     a control or text sticking out of its card
 *   overlap          two texts drawn over each other
 *   wrong-script     Arabic letters in another language, or Latin in Arabic
 *   align            Arabic text not against the right edge (or Latin not left)
 *   small-target     a tappable control under 44 × 44
 *   under-system-bar text or a control drawn under the phone's status bar or navigation bar
 *                    (the gallery draws them as the device does, from the safe-area insets)
 *   low-contrast     text colour too close to its background
 * Arabic stays Arabic where it is the original (adhkar, tasbeeh texts, Quran):
 * those elements carry a testID matching ARABIC_ORIGINAL.
 */
// eslint-disable-next-line no-unused-vars
function __audit({ lang, mode }) {
  const rtl = lang === 'ar' || lang === 'ur';
  const issues = [];
  const vw = window.innerWidth;
  // ﷺ (U+FDFA) and ﷻ (U+FDFB) belong after the names in every language.
  const ARABIC = /[\u0600-\u06FF\u0750-\u077F\uFB50-\uFDF9\uFDFC-\uFDFF\uFE70-\uFEFF]/;
  const LATIN = /[A-Za-z\u00C0-\u024F]/;
  // The academies show names and answers as people wrote them; the app's own words there are checked by __tests__/domain/academyWords.test.ts.
  const PEOPLE_WROTE = !!document.querySelector('[data-testid^="academy-"]');
  const ARABIC_ORIGINAL = /zikr-text|zikr-card|qada-text|tasbeeh|misbaha-item|misbaha-edit-text|misbaha-text|arabic|quran|mushaf|original|shield/i;
  // Latin that belongs in Arabic text: the GPS button, compass points, language names in the language list,
  // and the names of the hadith encyclopedia and of IslamHouse (their terms ask to name them).
  const LATIN_OK_TOKENS = /\b(GPS|N|E|S|W|NE|NW|SE|SW|NNE|ENE|ESE|SSE|SSW|WSW|WNW|NNW|English|Français|Deutsch|Português|EN|FR|DE|PT|HadeethEnc\.com|QuranEnc\.com|IslamHouse\.com|corpus\.quran\.com|quran-tajweed|Collin Fair|CC BY|496f71c|creativecommons\.org\/licenses\/by\/4\.0)\b/g;
  // The language list names each language in its own script.
  const LATIN_OK_CONTAINER = /language|lang-|muezzin-name|kunuz-host|-latin/i;

  // A book's name under its cover on a shelf may end in an ellipsis: a press opens its page, with the name whole.
  const SHELF_NAME = /shelf-title|library-cover/;

  const testPath = (el) => {
    const ids = [];
    for (let a = el; a && ids.length < 3; a = a.parentElement) {
      const id = a.getAttribute && a.getAttribute('data-testid');
      if (id) ids.unshift(id);
    }
    return ids.join(' › ') || el.tagName.toLowerCase();
  };
  const hasAncestorId = (el, re) => {
    for (let a = el; a; a = a.parentElement) {
      const id = a.getAttribute && a.getAttribute('data-testid');
      if (id && re.test(id)) return true;
    }
    return false;
  };
  const visible = (el) => {
    for (let a = el; a && a !== document.body; a = a.parentElement) {
      const cs = getComputedStyle(a);
      if (cs.display === 'none' || cs.visibility === 'hidden' || Number(cs.opacity) < 0.02) return false;
    }
    const r = el.getBoundingClientRect();
    if (r.width <= 0 || r.height <= 0) return false;
    // A sheet closed under another one (the ayah menu under the ayah sheet) can linger below the
    // screen in its fixed layer: wholly below the screen in a fixed layer is not on the screen.
    if (r.top >= innerHeight) for (let a = el; a && a !== document.body; a = a.parentElement) if (getComputedStyle(a).position === 'fixed') return false;
    return true;
  };
  const ownText = (el) =>
    [...el.childNodes]
      .filter((n) => n.nodeType === 3)
      .map((n) => n.textContent)
      .join('')
      .trim();
  // The ink of a text: its characters from the first to the last that are not spaces. Spaces at
  // the ends draw nothing (the mushaf pads each word with no-break spaces for its marks).
  const inkRect = (el) => {
    const range = document.createRange();
    range.selectNodeContents(el);
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    const nodes = [];
    for (let n = walker.nextNode(); n; n = walker.nextNode()) nodes.push(n);
    const first = nodes.find((n) => /\S/.test(n.textContent));
    const last = [...nodes].reverse().find((n) => /\S/.test(n.textContent));
    if (first && last) {
      range.setStart(first, first.textContent.search(/\S/));
      range.setEnd(last, last.textContent.length - last.textContent.match(/\s*$/)[0].length);
    }
    const rects = [...range.getClientRects()].filter((r) => r.width > 0 && r.height > 0);
    if (!rects.length) return null;
    return {
      left: Math.min(...rects.map((r) => r.left)),
      right: Math.max(...rects.map((r) => r.right)),
      top: Math.min(...rects.map((r) => r.top)),
      bottom: Math.max(...rects.map((r) => r.bottom)),
    };
  };
  const add = (kind, el, detail, severity = 'error') =>
    issues.push({ kind, severity, at: testPath(el), text: (el.innerText || el.value || '').trim().slice(0, 60), detail });

  // Android's adjustsFontSizeToFit: the text shrinks (not below minimumFontScale)
  // until it fits its box. Measured on an invisible copy laid out at box ÷ scale,
  // which is the same as the text at scale × size in the box. A text that fits
  // this way is treated as drawn inside its own box.
  const fitted = new Map();
  for (const el of document.querySelectorAll('[data-fit-min]')) {
    if (!visible(el)) continue;
    const min = Number(el.getAttribute('data-fit-min')) || 0.5;
    const cs = getComputedStyle(el);
    const clamp = cs.webkitLineClamp !== 'none' ? Number(cs.webkitLineClamp) : 1;
    const lines = cs.whiteSpace === 'nowrap' ? 1 : clamp;
    const fontPx = parseFloat(cs.fontSize);
    const lineH = cs.lineHeight === 'normal' ? fontPx * 1.5 : parseFloat(cs.lineHeight);
    const w = el.clientWidth - (parseFloat(cs.paddingLeft) || 0) - (parseFloat(cs.paddingRight) || 0);
    const probe = document.createElement('div');
    probe.textContent = el.innerText;
    Object.assign(probe.style, {
      position: 'absolute', visibility: 'hidden', left: '0', top: '0',
      fontFamily: cs.fontFamily, fontWeight: cs.fontWeight, fontSize: cs.fontSize, letterSpacing: cs.letterSpacing, lineHeight: `${lineH}px`,
      whiteSpace: lines === 1 ? 'nowrap' : 'normal', overflowWrap: 'normal', wordBreak: 'normal',
    });
    document.body.appendChild(probe);
    let scale = null;
    for (let k = 1; k >= min - 0.001; k -= 0.02) {
      probe.style.width = lines === 1 ? 'auto' : `${w / k}px`;
      const ok = lines === 1 ? probe.scrollWidth * k <= w + 1 : probe.scrollHeight <= lines * lineH + 1 && probe.scrollWidth <= w / k + 1;
      if (ok) {
        scale = k;
        break;
      }
    }
    probe.remove();
    if (scale === null) add('truncated', el, `too long even at ${Math.round(min * 100)}% (minimumFontScale)`);
    else {
      fitted.set(el, scale);
      if (scale < 0.75) add('shrinks', el, `drawn at ${Math.round(scale * 100)}% of its size to fit`, 'warn');
    }
  }

  const all = [...document.querySelectorAll('body *')].filter(visible);
  // Digits drawn twice on purpose (a two-colour day number, top and bottom halves) are one text.
  const LAYERED = /-num-(top|bottom)$/;
  const texts = all.filter((el) => ownText(el) && !['SCRIPT', 'STYLE', 'svg', 'text', 'tspan'].includes(el.tagName) && !LAYERED.test(el.getAttribute('data-testid') || ''));
  // The phone's own bars (the gallery draws them from the safe-area insets, as the device does):
  // nothing of the app's may sit under them.
  const bars = ['system-status-bar', 'system-nav-bar'].map((id) => document.querySelector(`[data-testid="${id}"]`)).filter(Boolean).map((b) => b.getBoundingClientRect());
  if (bars.length) {
    const controls = all.filter((el) => el.getAttribute('role') === 'button' || el.getAttribute('role') === 'tab' || el.tagName === 'INPUT');
    // What is on screen of an element: its box cut by every scrolling or clipping ancestor.
    const shown = (el) => {
      let r = el.getBoundingClientRect();
      let box = { left: r.left, top: r.top, right: r.right, bottom: r.bottom };
      for (let a = el.parentElement; a && a !== document.body; a = a.parentElement) {
        const cs = getComputedStyle(a);
        if (!/(hidden|auto|scroll|clip)/.test(cs.overflow + cs.overflowX + cs.overflowY)) continue;
        const c = a.getBoundingClientRect();
        box = { left: Math.max(box.left, c.left), top: Math.max(box.top, c.top), right: Math.min(box.right, c.right), bottom: Math.min(box.bottom, c.bottom) };
      }
      return box;
    };
    for (const el of [...texts, ...controls]) {
      if (hasAncestorId(el, /^system-(status|nav)-bar$/)) continue;
      const r = shown(el);
      for (const b of bars) {
        const w = Math.min(r.right, b.right) - Math.max(r.left, b.left);
        const h = Math.min(r.bottom, b.bottom) - Math.max(r.top, b.top);
        if (w > 2 && h > 2) add('under-system-bar', el, `${Math.round(h)} px under the phone's ${b.top < 10 ? 'status' : 'navigation'} bar`);
      }
    }
  }
  // A sheet's list that runs behind the navigation bar hides whatever is scrolled there, even when nothing is there now
  // (Mohamed's phone, 31 Dec: the last row of «ذكر جديد»).
  const nav = document.querySelector('[data-testid="system-nav-bar"]')?.getBoundingClientRect();
  if (nav) {
    for (const el of all) {
      if (!el.closest('[role="dialog"]') || !/auto|scroll/.test(getComputedStyle(el).overflowY) || el.scrollHeight <= el.clientHeight + 1) continue;
      const under = Math.min(el.getBoundingClientRect().bottom, nav.bottom) - nav.top;
      if (under > 2) add('under-system-bar', el, `a list runs ${Math.round(under)} px behind the phone's navigation bar`);
    }
  }
  // A text another element is drawn over (behind a sheet, under the tab bar) is not on screen.
  const onTop = (el, ink) => {
    const x = Math.min(Math.max((ink.left + ink.right) / 2, 0), vw - 1);
    const y = (ink.top + ink.bottom) / 2;
    if (y < 0 || y >= window.innerHeight) return true;
    const hit = document.elementFromPoint(x, y);
    return !!hit && (hit === el || el.contains(hit) || hit.contains(el));
  };

  // Boxes that hide overflow, and whether an element sits inside a horizontal scroller.
  // Content scrolled out of a vertical scroller's view is reachable, not clipped:
  // vertical clipping is checked only up to the nearest vertical scroller, whose
  // visible box (`view`) is what the eye sees of the element right now.
  const clipOf = (el) => {
    const c = { left: -Infinity, right: Infinity, top: -Infinity, bottom: Infinity };
    let hScroll = false;
    let vDone = false;
    let view = null;
    // The element itself counts when it cuts its own text (an ellipsis): that is "truncated", not "clipped".
    const self = getComputedStyle(el).textOverflow === 'ellipsis';
    for (let a = self ? el : el.parentElement; a && a !== document.documentElement; a = a.parentElement) {
      const cs = getComputedStyle(a);
      const r = a.getBoundingClientRect();
      if (/auto|scroll/.test(cs.overflowX) && a.scrollWidth > a.clientWidth + 1) hScroll = true;
      if (/hidden|clip|auto|scroll/.test(cs.overflowX)) {
        c.left = Math.max(c.left, r.left);
        c.right = Math.min(c.right, r.right);
      }
      if (!vDone && /auto|scroll/.test(cs.overflowY)) {
        vDone = true;
        view = r;
      } else if (!vDone && /hidden|clip/.test(cs.overflowY)) {
        c.top = Math.max(c.top, r.top);
        c.bottom = Math.min(c.bottom, r.bottom);
      }
    }
    return { c, hScroll, view, self };
  };

  const inks = new Map();
  for (const el of texts) {
    let ink = inkRect(el);
    if (!ink) continue;
    if (fitted.has(el)) {
      const b = el.getBoundingClientRect();
      ink = { left: b.left, right: b.right, top: b.top, bottom: b.bottom };
    }
    const cs = getComputedStyle(el);
    const text = ownText(el);

    // Truncated: an ellipsis or a line clamp that is cutting text.
    const clamps = cs.textOverflow === 'ellipsis' || cs.webkitLineClamp !== 'none' || /hidden|clip/.test(cs.overflow);
    if (clamps && !hasAncestorId(el, SHELF_NAME) && !fitted.has(el) && !el.hasAttribute('data-fit-min') && !el.hasAttribute('data-truncate-ok') && (el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 2)) {
      add('truncated', el, `content ${el.scrollWidth}×${el.scrollHeight} in ${el.clientWidth}×${el.clientHeight}`);
    }

    // The edges of the neighbouring cards in a sliding strip (home's QuickCarousel) are cut on
    // purpose; they are hidden from screen readers (aria-hidden), and so skipped here.
    if (el.closest('[data-testid$="-strip"] [aria-hidden="true"]')) continue;

    // Clipped by an ancestor, or off the screen sideways.
    const { c, hScroll, view, self } = clipOf(el);
    if (self) {
      // It hides its own overflow behind an ellipsis: what shows is at most its own box.
      const own = el.getBoundingClientRect();
      ink.left = Math.max(ink.left, own.left);
      ink.right = Math.min(ink.right, own.right);
    }
    // What is on screen of it now (for overlaps): its ink within its scroller's view.
    const seen = view ? { left: ink.left, right: ink.right, top: Math.max(ink.top, view.top), bottom: Math.min(ink.bottom, view.bottom) } : ink;
    if (seen.bottom - seen.top > 1 && onTop(el, seen)) inks.set(el, seen);
    else inks.delete(el);
    // Glyphs overhang their own line box by a pixel or two (Arabic marks, autosized text): tolerated.
    const tol = self ? 3 : 1;
    if (ink.left < c.left - tol || ink.right > c.right + tol || (!self && (ink.top < c.top - 1 || ink.bottom > c.bottom + 1)) || (self && (ink.top < c.top - 6 || ink.bottom > c.bottom + 6))) {
      if (!hasAncestorId(el, SHELF_NAME) && !(hScroll && ink.top >= c.top && ink.bottom <= c.bottom)) add('clipped', el, `ink ${Math.round(ink.left)}–${Math.round(ink.right)} × ${Math.round(ink.top)}–${Math.round(ink.bottom)}, box ${Math.round(c.left)}–${Math.round(c.right)} × ${Math.round(c.top)}–${Math.round(c.bottom)}`);
    }
    if (!hScroll && (ink.right > vw + 1 || ink.left < -1)) add('offscreen', el, `ink ${Math.round(ink.left)}–${Math.round(ink.right)} of ${vw}`);

    // Script: Arabic letters in another language, Latin words in Arabic.
    if (!rtl && !PEOPLE_WROTE && ARABIC.test(text) && !hasAncestorId(el, ARABIC_ORIGINAL) && !hasAncestorId(el, LATIN_OK_CONTAINER)) add('wrong-script', el, 'Arabic letters in a non-Arabic interface');
    if (lang === 'ar' && !hasAncestorId(el, ARABIC_ORIGINAL) && !hasAncestorId(el, LATIN_OK_CONTAINER) && LATIN.test(text.replace(LATIN_OK_TOKENS, '')))
      add('wrong-script', el, 'Latin letters in the Arabic interface');

    // Alignment: text should sit against the reading edge unless centred.
    const r = el.getBoundingClientRect();
    const padL = parseFloat(cs.paddingLeft) || 0;
    const padR = parseFloat(cs.paddingRight) || 0;
    const free = r.width - padL - padR - (ink.right - ink.left);
    const centred = cs.textAlign === 'center' || Math.abs(ink.left - (r.left + padL) - (r.right - padR - ink.right)) <= 2;
    if (free > 6 && !centred && cs.display !== 'inline') {
      const arabicText = ARABIC.test(text) && !LATIN.test(text.replace(LATIN_OK_TOKENS, ''));
      // A mushaf word holds no-break spaces before it on purpose (room for marks that overhang it): not a misalignment.
      if (arabicText && !(el.textContent || '').startsWith('\u00A0') && r.right - padR - ink.right > 3) add('align', el, `Arabic ${Math.round(r.right - padR - ink.right)}px away from the right edge (text-align: ${cs.textAlign})`);
      if (!rtl && !ARABIC.test(text) && ink.left - (r.left + padL) > 3 && cs.textAlign !== 'right' && cs.textAlign !== 'end')
        add('align', el, `Latin ${Math.round(ink.left - r.left - padL)}px away from the left edge`, 'warn');
    }

    // Contrast with the nearest opaque background.
    const rgb = (s) => (s.match(/[\d.]+/g) || []).map(Number);
    const lum = ([R, G, B]) => {
      const f = (v) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
      return 0.2126 * f(R) + 0.7152 * f(G) + 0.0722 * f(B);
    };
    let bg = null;
    for (let a = el; a; a = a.parentElement) {
      const v = rgb(getComputedStyle(a).backgroundColor);
      if (v.length >= 3 && (v.length < 4 || v[3] > 0.9)) {
        bg = v;
        break;
      }
    }
    const fg = rgb(cs.color);
    if (bg && fg.length >= 3 && (fg.length < 4 || fg[3] > 0.5)) {
      const [hi, lo] = [lum(fg), lum(bg)].sort((x, y) => y - x);
      const ratio = (hi + 0.05) / (lo + 0.05);
      const size = parseFloat(cs.fontSize);
      const large = size >= 24 || (size >= 18.6 && Number(cs.fontWeight) >= 600);
      // Flag emoji draw in their own colours, not the text colour.
      const emojiOnly = /^[\u{1F1E6}-\u{1F1FF}\s]+$/u.test(text);
      if (!emojiOnly && ratio < (large ? 3 : 4.5)) add('low-contrast', el, `contrast ${ratio.toFixed(2)}:1`, 'warn');
    }
  }

  // Overlap between texts (not nested in each other).
  const list = [...inks.entries()];
  for (let i = 0; i < list.length; i++) {
    for (let j = i + 1; j < list.length; j++) {
      const [a, ra] = list[i];
      const [b, rb] = list[j];
      if (a.contains(b) || b.contains(a)) continue;
      // The flash's lit frame is the word itself, drawn exactly over it.
      if (a.closest('[data-lit]') || b.closest('[data-lit]')) continue;
      // Inline runs of one paragraph (coloured words inside a text) flow line after line,
      // so their boxes overlap by design.
      // (Runs nested in runs too, like the ayah number inside an ayah: the same paragraph is their nearest non-inline box.)
      const block = (el) => {
        let p = el.parentElement;
        while (p && getComputedStyle(p).display === 'inline') p = p.parentElement;
        return p;
      };
      if (getComputedStyle(a).display === 'inline' && getComputedStyle(b).display === 'inline' && block(a) === block(b)) continue;
      // The library's reader: its words pass under its two solid bars while they are read.
      const barred = (x, y) => !!x.closest('[data-testid^="reader-top"], [data-testid="reader-bottom"]') && !y.closest('[data-testid^="reader-top"], [data-testid="reader-bottom"]') && !!document.querySelector('[data-testid="library-reader"], [data-testid="library-pages"]')?.contains(y);
      if (barred(a, b) || barred(b, a)) continue;
      const w = Math.min(ra.right, rb.right) - Math.max(ra.left, rb.left);
      const h = Math.min(ra.bottom, rb.bottom) - Math.max(ra.top, rb.top);
      // Mushaf lines sit 1.5 font sizes apart while each word keeps the font's full height (1.76),
      // so the boxes of neighbouring lines overlap by design by up to 0.26 of the font (15% of a box; more in the browser, whose line box is taller).
      const inPage = (el) => !!el.closest('[data-testid^="mushaf-page-"]');
      const slack = inPage(a) && inPage(b) ? 0.22 * Math.min(ra.bottom - ra.top, rb.bottom - rb.top) : 0;
      if (w > 2 && h > 3 + slack) add('overlap', a, `overlaps «${ownText(b).slice(0, 30)}» at ${testPath(b)} (${Math.round(w)}×${Math.round(h)})`);
    }
  }

  // Text drawn over a picture (an SVG that is not part of the text's own block). Widgets only:
  // their layout is absolute-sized, while app screens use decorative SVGs behind headings on purpose.
  for (const g of mode === 'widget' ? [...document.querySelectorAll('svg')].filter(visible) : []) {
    const rg = g.getBoundingClientRect();
    if (rg.width < 8 || rg.height < 8) continue;
    for (const [t, rt] of list) {
      if (t.contains(g) || g.contains(t)) continue;
      // An icon inside the same small control (a button with an icon and a label) is fine.
      const box = g.parentElement && g.parentElement.parentElement;
      if (box && box.contains(t) && box.getBoundingClientRect().width < 160) continue;
      // Text laid over a picture on purpose (an OverlapWidget: the countdown inside the arc).
      const layer = g.closest('[data-overlay]');
      if (layer && layer.contains(t)) continue;
      const w = Math.min(rg.right, rt.right) - Math.max(rg.left, rt.left);
      const h = Math.min(rg.bottom, rt.bottom) - Math.max(rg.top, rt.top);
      if (w > 4 && h > 4) add('overlap', t, `drawn over a picture (${Math.round(rg.width)}×${Math.round(rg.height)} svg) by ${Math.round(w)}×${Math.round(h)}`);
    }
  }

  // A widget's own boxes (its times panel, chips, pictures) past the widget's edge, and a text under a
  // box drawn after it (25 Dec: the panel cut at the bottom, and the place's line under the panel).
  if (mode === 'widget') {
    for (const w of document.querySelectorAll('.w')) {
      const card = w.getBoundingClientRect();
      const boxes = [...w.querySelectorAll('*')].filter((e) => visible(e) && e.firstElementChild !== null && getComputedStyle(e).backgroundColor !== 'rgba(0, 0, 0, 0)' && !e.closest('svg'));
      for (const b of boxes) {
        const r = b.getBoundingClientRect();
        if (r.left < card.left - 1 || r.right > card.right + 1 || r.top < card.top - 1 || r.bottom > card.bottom + 1)
          add('clipped', b, `box ${Math.round(r.top - card.top)}–${Math.round(r.bottom - card.top)} in a widget ${Math.round(card.height)} tall, ${Math.round(r.left - card.left)}–${Math.round(r.right - card.left)} in ${Math.round(card.width)}`);
        for (const [t, rt] of list) {
          if (!w.contains(t) || b.contains(t) || !(t.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING)) continue;
          // A text's letters fill about 1.2 of its 1.64 em of line: the rest is air.
          const air = (rt.bottom - rt.top) * 0.13;
          if (Math.min(r.right, rt.right) - Math.max(r.left, rt.left) > 2 && Math.min(r.bottom, rt.bottom - air) - Math.max(r.top, rt.top + air) > 1) add('overlap', t, `under a box drawn after it, by ${Math.round(rt.bottom - air - r.top)}`);
        }
      }
    }
  }

  // Controls and boxes sticking out of their card (the nearest ancestor with a background or border).
  const isCard = (a) => {
    const cs = getComputedStyle(a);
    const bgc = cs.backgroundColor.match(/[\d.]+/g) || [];
    return (bgc.length >= 3 && (bgc.length < 4 || Number(bgc[3]) > 0.05)) || parseFloat(cs.borderTopWidth) > 0;
  };
  for (const el of all) {
    const role = el.getAttribute('role');
    const tappable = /button|radio|switch|tab|checkbox|link|slider/.test(role || '') || el.tagName === 'BUTTON' || el.tagName === 'INPUT';
    if (!tappable && !texts.includes(el)) continue;
    const r = el.getBoundingClientRect();
    if (getComputedStyle(el).position === 'fixed') continue;
    // Inside a strip that scrolls sideways, items scrolled out of view are meant to be.
    let sideScroll = false;
    for (let a = el.parentElement; a && a !== document.body; a = a.parentElement) {
      const ox = getComputedStyle(a).overflowX;
      if ((ox === 'auto' || ox === 'scroll') && a.scrollWidth > a.clientWidth + 1) { sideScroll = true; break; }
    }
    if (sideScroll) continue;
    for (let a = el.parentElement; a && a !== document.body; a = a.parentElement) {
      if (!isCard(a)) continue;
      const p = a.getBoundingClientRect();
      if (p.width >= vw - 1 && p.height >= window.innerHeight - 1) break; // the page itself
      if (r.left < p.left - 1 || r.right > p.right + 1) add('outside-card', el, `${Math.round(r.left)}–${Math.round(r.right)} outside card ${Math.round(p.left)}–${Math.round(p.right)} (${testPath(a)})`);
      break;
    }
    // The day's times are columns: every picture of the sky under the one above, every countdown one line, every row as tall.
  const rows = [...document.querySelectorAll('[data-testid^="prayer-row-"]')].filter((el) => visible(el) && el.getAttribute('data-testid') !== 'prayer-row-sunrise');
  const skies = rows.map((r) => r.querySelector('[data-testid^="prayer-weather-"] svg')).filter(Boolean).map((x) => x.getBoundingClientRect().left);
  if (skies.length && Math.max(...skies) - Math.min(...skies) > 1.5) add('misaligned', rows[0], `the sky pictures stand at ${skies.map(Math.round).join(', ')}`);
  for (const el of document.querySelectorAll('[data-testid^="prayer-left-"]')) {
    if (!visible(el)) continue;
    const range = document.createRange();
    range.selectNodeContents(el);
    const lines = new Set([...range.getClientRects()].map((r) => Math.round(r.bottom / 6)));
    if (lines.size > 1) add('two-lines', el, 'the countdown broke into two lines');
  }

  // Switches are drawn small on the web but have Android's 48 dp touch area; calendar day cells are a 7-column grid.
    const gridCell = /^(cal|stat)-day-/.test(el.getAttribute('data-testid') || '');
    if (tappable && mode === 'app' && role !== 'switch' && !gridCell && (r.width < 44 || r.height < 44)) {
      const label = el.getAttribute('aria-label') || el.innerText || el.getAttribute('data-testid') || '';
      add('small-target', el, `${Math.round(r.width)}×${Math.round(r.height)} ${label.slice(0, 30)}`, 'warn');
    }
  }
  // Once every check has run, the screenshot draws each fitted text at the size Android shrinks it
  // to (it showed the web's «…» instead: «Le Bouclier du …», «Citad…», 21 Dec).
  for (const [el, scale] of fitted) {
    const cs = getComputedStyle(el);
    const fontPx = parseFloat(cs.fontSize);
    const lineH = cs.lineHeight === 'normal' ? fontPx * 1.5 : parseFloat(cs.lineHeight);
    const min = Number(el.getAttribute('data-fit-min')) || 0.5;
    // The probe and the drawn text can differ by a pixel or two: shrink on (not below the minimum)
    // until the browser's own «…» goes, as Android's fit leaves none.
    for (let k = scale; k >= min - 0.001; k -= 0.02) {
      el.style.fontSize = `${fontPx * k}px`;
      el.style.lineHeight = `${lineH * k}px`;
      // scrollWidth rounds away a part-pixel overflow that still draws «…»: measure the text itself.
      const range = document.createRange();
      range.selectNodeContents(el);
      const inkW = range.getBoundingClientRect().width;
      const boxW = el.getBoundingClientRect().width - (parseFloat(cs.paddingLeft) || 0) - (parseFloat(cs.paddingRight) || 0);
      if (inkW <= boxW + 0.01 && el.scrollHeight <= el.clientHeight + 2) break;
    }
  }
  return issues;
}
