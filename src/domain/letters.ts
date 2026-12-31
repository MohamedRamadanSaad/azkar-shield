/**
 * «بريد درع المسلم» (Mohamed, 31 Dec 2026): a short article a day, written on sabil-elmomneen.org/publish. An article is
 * paragraphs with their look, never HTML; what the site sends is checked here before it is kept or drawn.
 */
export const LETTER_KINDS = ['p', 'h', 'ayah', 'hadith', 'step'] as const;
export type LetterKind = (typeof LETTER_KINDS)[number];
/** The words and their look: 1 bold, 2 underline, 4 marked, added up. */
export type LetterRun = readonly [string, number];
export const BOLD = 1;
export const UNDER = 2;
export const MARK = 4;
export interface LetterPara {
  readonly k: LetterKind;
  /** Size, 0 to 3. */
  readonly s: number;
  /** Ground, 0 (none) to 6. */
  readonly c: number;
  /** 1 when centred. */
  readonly a: number;
  readonly t: readonly LetterRun[];
}
export interface Letter {
  readonly id: number;
  readonly title: string;
  /** May be empty when there is a video. */
  readonly body: readonly LetterPara[];
  /** A video of YouTube, by its eleven letters. */
  readonly video: string | null;
  /** For the shared picture, when he wrote one. */
  readonly line: string | null;
  readonly cover: number;
  /** ISO. */
  readonly at: string;
  /** How many said each of the four words. */
  readonly words: readonly number[];
}
/** One to come, announced in advance. */
export interface ComingLetter {
  readonly id: number;
  readonly title: string;
  readonly at: string;
}
export interface LetterPage {
  readonly letters: readonly Letter[];
  readonly more: boolean;
  readonly coming: readonly ComingLetter[];
}

/** The names of its notifications: the prayers' plan leaves them alone. */
export const LETTER_ALERT = 'letter-';
export const COVERS = 8;
/** The words a reader may say to an article. */
export const LETTER_WORDS = 4;
/** The cards of the first page. */
export const CARDS = 4;
/** Kept on the phone for reading without the internet, beside what he saved. */
export const KEPT = 20;

const text = (x: unknown, most: number): string => (typeof x === 'string' ? x.trim().slice(0, most) : '');
const within = (x: unknown, most: number, usual: number): number => (typeof x === 'number' && Number.isInteger(x) && x >= 0 && x <= most ? x : usual);
const moment = (x: unknown): string | null => (typeof x === 'string' && !Number.isNaN(Date.parse(x)) ? x : null);

function cleanPara(x: unknown): LetterPara | null {
  const p = x as Partial<LetterPara> | null;
  if (!p || !Array.isArray(p.t)) return null;
  const t = (p.t as readonly unknown[]).flatMap((r): LetterRun[] => (Array.isArray(r) && typeof r[0] === 'string' && r[0] ? [[r[0], within(r[1], 7, 0)]] : []));
  if (!t.some((r) => r[0].trim())) return null;
  // A kind made after this version reads as plain words.
  return { k: LETTER_KINDS.includes(p.k as LetterKind) ? (p.k as LetterKind) : 'p', s: within(p.s, 3, 1), c: within(p.c, 6, 0), a: within(p.a, 1, 0), t };
}

export function cleanLetter(x: unknown): Letter | null {
  const l = x as Partial<Letter> | null;
  const at = moment(l?.at);
  const title = text(l?.title, 120);
  if (!l || !at || !title || typeof l.id !== 'number' || !Number.isInteger(l.id) || l.id < 1 || !Array.isArray(l.body)) return null;
  const body = l.body.map(cleanPara).filter((p): p is LetterPara => p !== null);
  const video = typeof l.video === 'string' && /^[A-Za-z0-9_-]{11}$/.test(l.video) ? l.video : null;
  if (!body.length && !video) return null;
  const words = Array.from({ length: LETTER_WORDS }, (_, i) => within(Array.isArray(l.words) ? l.words[i] : 0, 1e9, 0));
  return { id: l.id, title, body, video, line: text(l.line, 160) || null, cover: within(l.cover, COVERS - 1, 0), at, words };
}

export function cleanPage(x: unknown): LetterPage | null {
  const p = x as { letters?: unknown; more?: unknown; coming?: unknown } | null;
  if (!p || !Array.isArray(p.letters)) return null;
  return {
    letters: p.letters.map(cleanLetter).filter((l): l is Letter => l !== null),
    more: p.more === true,
    coming: (Array.isArray(p.coming) ? (p.coming as readonly Partial<ComingLetter>[]) : []).flatMap((c) => {
      const at = moment(c?.at);
      const title = text(c?.title, 120);
      return at && title && typeof c.id === 'number' ? [{ id: c.id, title, at }] : [];
    }),
  };
}

/** The newest first, each once; what came last stands for what was kept before. */
export function mergeLetters(kept: readonly Letter[], came: readonly Letter[]): readonly Letter[] {
  const byId = new Map(kept.map((l) => [l.id, l]));
  came.forEach((l) => byId.set(l.id, l));
  return [...byId.values()].sort((a, b) => Date.parse(b.at) - Date.parse(a.at) || b.id - a.id);
}

/**
 * The first page came again: what is kept within its reach and is not in it was taken down at the site. When there is
 * nothing after it, the page is all there is.
 */
export function freshen(kept: readonly Letter[], page: LetterPage): readonly Letter[] {
  const last = page.letters[page.letters.length - 1];
  const older = page.more && last ? kept.filter((l) => Date.parse(l.at) < Date.parse(last.at)) : [];
  return mergeLetters(older, page.letters);
}

export const paraText = (p: LetterPara): string => p.t.map((r) => r[0]).join('');
/** Minutes to read it, at 150 words a minute. */
export const minutesOf = (l: Letter): number => Math.max(1, Math.round(l.body.reduce((n, p) => n + paraText(p).split(/\s+/).filter(Boolean).length, 0) / 150));
export const saidOf = (l: Letter): number => l.words.reduce((a, b) => a + b, 0);

const SHARED = 130;
/** The words under the title on the picture: his own line, or the beginning of the article, ended at a word. */
export function sharedLine(l: Letter): string {
  if (l.line) return l.line;
  const from = l.body.find((p) => p.k === 'p' || p.k === 'step') ?? l.body[0];
  if (!from) return '';
  const first = paraText(from).replace(/\s+/g, ' ').trim();
  if (first.length <= SHARED) return first;
  const cut = first.slice(0, SHARED);
  const stop = Math.max(cut.lastIndexOf('.'), cut.lastIndexOf('؟'), cut.lastIndexOf('!'));
  return stop > SHARED / 2 ? cut.slice(0, stop + 1) : `${cut.slice(0, cut.lastIndexOf(' '))}…`;
}

/** After his word changes: the counts as they will be, before the site answers. */
export function recount(l: Letter, was: number | null, now: number | null): Letter {
  if (was === now) return l;
  return { ...l, words: l.words.map((n, i) => Math.max(0, n - (i === was ? 1 : 0) + (i === now ? 1 : 0))) };
}
