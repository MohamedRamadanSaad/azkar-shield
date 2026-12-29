/**
 * «حديث اليوم» (Mohamed, 29 Dec: «الحديث الخاص باليوم كاملًا»): the day's hadith of «طالب العلم», who
 * reported it, its words and its source, never cut: the letters give way to the room first, down to a size
 * that still reads, then the words go on to another card (widget/cards). A tap opens the lesson.
 */
import type { ReactElement } from 'react';
import { FlexWidget, TextWidget } from 'react-native-android-widget';
import type { MarkStyle } from '../art/weatherMark';
import { talibUri } from '../domain/alertsCard';
import type { Snapshot } from '../domain/snapshot';
import { isRtl } from '../domain/types';
import { PRAYER_WIDGET_TEXT } from '../i18n/prayerWidget';
import { strings } from '../i18n/strings';
import { besideRail, CardStack, MAX_CARDS, sizeOf } from './cards';
import { boldEms, card, LINE_EM, paletteOf, type WidgetSize } from './ShieldWidgets';

const BOLD = 'IBMPlexSansArabicBold';
const REGULAR = 'IBMPlexSansArabic';
const line = (size: number) => Math.ceil(size * LINE_EM);

/** An Arabic letter's width in ems, marks taking none: measured over the programme's hadiths, on the wide side. */
const LETTER_EM = { bold: 0.5, regular: 0.46 } as const;
const MARKS = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED]/g;

/** The text's lines at `fs` in `width` dp, broken at words as Android breaks them (never fewer than it makes). */
export function wrap(text: string, width: number, fs: number, face: keyof typeof LETTER_EM): string[] {
  const room = width / fs / LETTER_EM[face];
  const lines: string[] = [];
  let now = '';
  let used = 0;
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const w = word.replace(MARKS, '').length;
    if (now && used + 1 + w > room) {
      lines.push(now);
      now = word;
      used = w;
    } else {
      used += (now ? 1 : 0) + w;
      now = now ? `${now} ${word}` : word;
    }
  }
  return now ? [...lines, now] : lines;
}

interface Part {
  readonly kind: 'lead' | 'matn' | 'source';
  readonly fs: number;
  readonly lines: readonly string[];
}

/** The hadith at one size, dealt to pages of `room` dp; the source stays whole and with words before it where it fits. */
function deal(said: { lead: string; matn: string; source: string }, width: number, room: number, fs: number): Part[][] {
  const small = Math.max(10, Math.round(fs * 0.78));
  const all: Part[] = [
    { kind: 'lead', fs: small, lines: wrap(said.lead, width, small, 'regular') },
    { kind: 'matn', fs, lines: wrap(`«${said.matn}»`, width, fs, 'bold') },
    { kind: 'source', fs: small, lines: wrap(said.source, width, small, 'regular') },
  ];
  const pages: Part[][] = [[]];
  let left = room;
  for (const part of all) {
    let rest = part.lines;
    if (part.kind === 'source' && rest.length * line(part.fs) > left && pages[pages.length - 1].length) {
      pages.push([]);
      left = room;
    }
    while (rest.length) {
      const fit = Math.floor(left / line(part.fs));
      if (fit < 1) {
        pages.push([]);
        left = room;
        if (line(part.fs) > room) return pages;
        continue;
      }
      const taken = rest.slice(0, fit);
      pages[pages.length - 1].push({ ...part, lines: taken });
      left -= taken.length * line(part.fs);
      rest = rest.slice(fit);
    }
  }
  return pages;
}

/** The hadith's cards for a room of this size, at most `max`. */
export function hadithPages(s: Snapshot, size: { width: number; height: number }, max: number): ReactElement[] {
  const T = PRAYER_WIDGET_TEXT[s.lang];
  const C = paletteOf(s);
  const rtl = isRtl(s.lang);
  const h = s.hadith;
  const { width: W, height: H } = size;
  const font = s.font ?? 1;
  const padH = 14;
  const padV = H < 140 ? 7 : 11;
  const iw = W - 2 * padH;
  const titleFs = Math.max(10, Math.min(Math.round((H < 140 ? 12 : 14) * font), Math.floor(iw / (boldEms(T.names.hadith) + boldEms(T.learned) + 2))));
  const gap = H < 140 ? 1 : 4;
  // A line of its own is kept free: the words are measured, and a phone may round a line up.
  const room = H - 2 * padV - line(titleFs) - gap - 2;
  const uri = h.state === 'off' ? talibUri() : talibUri(h.programme);
  const page = (key: number, label: string, body: ReactElement[]) => {
    const head = [
      <TextWidget allowFontScaling={false} key="t" text={T.names.hadith} maxLines={1} style={{ fontSize: titleFs, color: C.accent, fontFamily: BOLD, fontWeight: 'bold' }} />,
      <TextWidget allowFontScaling={false} key="d" text={h.state === 'done' ? T.learned : ' '} maxLines={1} style={{ fontSize: titleFs, color: C.muted, fontFamily: BOLD, fontWeight: 'bold' }} />,
    ];
    return (
      <FlexWidget
        key={key}
        clickAction="OPEN_URI"
        clickActionData={{ uri, refreshAt: s.refreshAtMs + 1500 }}
        accessibilityLabel={label}
        style={{ ...card(s), flexDirection: 'column', justifyContent: 'center', alignItems: 'center', paddingHorizontal: padH, paddingVertical: padV }}
      >
        <FlexWidget style={{ width: iw, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: gap }}>{rtl ? head.reverse() : head}</FlexWidget>
        {body}
      </FlexWidget>
    );
  };
  if (h.state === 'off' || h.state === 'waiting') {
    const words = h.state === 'off' ? T.startTalib : strings(s.lang).talib.popupTitle;
    // The Latin letters run wider than the Arabic: two or three lines, as large as they stay whole.
    let fs = Math.round(18 * font);
    const lines = (x: number) => Math.ceil((boldEms(words) * x * 1.12) / iw);
    while (fs > 10 && lines(fs) * line(fs) > room) fs -= 1;
    return [page(0, words, [<TextWidget allowFontScaling={false} key="w" text={words} maxLines={lines(fs)} style={{ width: iw, fontSize: fs, color: C.text, fontFamily: BOLD, fontWeight: 'bold', textAlign: 'center' }} />])];
  }
  const top = Math.round(Math.min(22, 17 * Math.max(1, H / 200)) * font);
  let pages: Part[][] = [];
  // One card down to 12 dp letters; then as many as it takes at 14; a very long one gives way again.
  for (let fs = top; fs >= 12; fs -= 1) if ((pages = deal(h, iw, room, fs)).length === 1) break;
  if (pages.length !== 1) for (let fs = Math.min(top, 14); fs >= 9; fs -= 1) if ((pages = deal(h, iw, room, fs)).length <= max) break;
  return pages.slice(0, max).map((parts, i) =>
    page(
      i,
      `${T.names.hadith}: ${parts.flatMap((p) => p.lines).join(' ')}`,
      parts.map((p) => (
        <TextWidget
          allowFontScaling={false}
          key={p.kind}
          text={p.lines.join(' ')}
          maxLines={p.lines.length}
          style={{ width: iw, fontSize: p.fs, color: p.kind === 'matn' ? C.text : C.muted, fontFamily: p.kind === 'matn' ? BOLD : REGULAR, ...(p.kind === 'matn' ? { fontWeight: 'bold' as const } : {}), textAlign: 'right' }}
        />
      )),
    ),
  );
}

/** The hadith alone in a widget: one card, or as many as a long one takes. */
export function HadithWidget({ snapshot: s, size, markStyle }: { snapshot: Snapshot; size?: WidgetSize; markStyle?: MarkStyle }) {
  const whole = hadithPages(s, sizeOf(size), MAX_CARDS);
  return <CardStack snapshot={s} size={size} markStyle={markStyle} cards={whole.length === 1 ? whole : hadithPages(s, besideRail(size), MAX_CARDS)} />;
}
