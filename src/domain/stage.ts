/**
 * «الإعلان المتحرك» (Mohamed, 2 Jan 2027, design أ): a sheikh walks over home, passes the bell and the mail, turns to the people
 * and spreads what is new before them as one spreads a blanket («يفردها اكنه بيفرد بطانيه»), and it becomes a line that moves.
 * Its parts, speeds, days and pictures are chosen on sabil-elmomneen.org. Here: what of it is believed, and the score of the
 * whole walk, every moment of it known before it begins, so that the phone plays it by itself from one clock.
 */
import { dateKey } from './sessions';

export const PACES = ['slow', 'usual', 'fast'] as const;
export type Pace = (typeof PACES)[number];
export interface StageParts {
  readonly on: boolean;
  /** To the test builds alone. */
  readonly test: boolean;
  /** What is new: the newest article of the mail until it is read, and the bell's reminders; or his own words. */
  readonly source: 'letter' | 'words';
  readonly title: string;
  readonly text: string;
  readonly link: string | null;
  readonly bell: boolean;
  readonly mail: boolean;
  readonly spread: boolean;
  readonly line: boolean;
  readonly walk: Pace;
  readonly pace: Pace;
  /** As each thing comes, and then again every while until it is opened (Mohamed, 2 Jan 2027), once a day, or at each opening. */
  readonly times: 'hour' | 'daily' | 'open';
  /** That while, in minutes, as he set it on the site. */
  readonly every: number;
  /** Pictures of his own in place of the drawing, by their numbers on the site. */
  readonly walking: number | null;
  readonly standing: number | null;
}
export const NO_STAGE: StageParts = {
  on: false, test: true, source: 'letter', title: '', text: '', link: null, bell: true, mail: true, spread: true, line: true, walk: 'usual', pace: 'usual', times: 'hour', every: 60, walking: null, standing: null,
};
/** Until the site says anything of him, he walks: nobody has to turn him on. */
export const USUAL_STAGE: StageParts = { ...NO_STAGE, on: true, test: false };
/** Points in a second: his walk, and the line. The site's preview has the same. */
export const WALK: Readonly<Record<Pace, number>> = { slow: 62, usual: 88, fast: 125 };
export const LINE: Readonly<Record<Pace, number>> = { slow: 36, usual: 50, fast: 72 };

const words = (x: unknown, most: number) => (typeof x === 'string' ? x.replace(/\s+/g, ' ').trim().slice(0, most) : '');
const pace = (x: unknown): Pace => (PACES.includes(x as Pace) ? (x as Pace) : 'usual');
const picture = (x: unknown) => (typeof x === 'number' && Number.isInteger(x) && x > 0 ? x : null);

/** What the site says of it; what this version does not know keeps it away. */
export function cleanStage(x: unknown): StageParts {
  const s = x as Record<string, unknown> | null | undefined;
  if (s === null || s === undefined) return USUAL_STAGE;
  if (typeof s !== 'object') return NO_STAGE;
  const source = s.source === 'words' ? 'words' : 'letter';
  const title = words(s.title, 80);
  const text = words(s.text, 400);
  const known = (s.source === 'letter' || (s.source === 'words' && !!title && !!text)) && (s.who === 'all' || s.who === 'test') && (s.spread === true || s.line === true);
  return {
    on: s.on === true && known,
    test: s.who !== 'all',
    source,
    title,
    text,
    link: typeof s.link === 'string' && /^https:\/\/\S+$/.test(s.link) ? s.link : null,
    bell: s.bell === true,
    mail: s.mail === true,
    spread: s.spread === true,
    line: s.line === true,
    walk: pace(s.walk),
    pace: pace(s.pace),
    times: s.times === 'open' || s.times === 'hour' ? s.times : 'daily',
    every: typeof s.every === 'number' && Number.isInteger(s.every) && s.every >= 1 && s.every <= 1440 ? s.every : NO_STAGE.every,
    walking: picture(s.walking),
    standing: picture(s.standing),
  };
}

/** What he last came with: when, in which opening of the app, and each thing by its name. Kept on the phone as it is written. */
export const tell = (ids: readonly string[], now: Date, opening: string): string => JSON.stringify({ at: now.getTime(), opening, ids });
/** Whether he has told all of these already, as often as he is asked to. One that is new is told at once. */
export function isTold(kept: string, ids: readonly string[], { times, every }: Pick<StageParts, 'times' | 'every'>, now: Date, opening: string): boolean {
  let was: unknown;
  try {
    was = JSON.parse(kept || 'null');
  } catch {
    // Written by a version before this one.
  }
  const { at, ids: told, opening: then } = (was ?? {}) as { readonly at?: unknown; readonly ids?: unknown; readonly opening?: unknown };
  if (typeof at !== 'number' || !Array.isArray(told)) return false;
  if (!ids.every((id) => told.includes(id))) return false;
  return times === 'open' ? then === opening : times === 'daily' ? dateKey(new Date(at)) === dateKey(now) : Math.abs(now.getTime() - at) < every * 60_000;
}

/** A value through the walk: the moments, in milliseconds, and what it is at each. */
export interface Track {
  readonly inputRange: number[];
  readonly outputRange: number[];
}
const ease = (q: number) => (q < 0.5 ? 2 * q * q : 1 - (2 - 2 * q) ** 2 / 2);
const clamp = (x: number) => Math.max(0, Math.min(1, x));
const STEPS = 8;
class Line implements Track {
  readonly inputRange = [0];
  readonly outputRange: number[];
  constructor(first: number) {
    this.outputRange = [first];
  }
  private put(at: number, v: number) {
    this.inputRange.push(Math.max(at, this.inputRange[this.inputRange.length - 1]!));
    this.outputRange.push(v);
  }
  /** Stays as it is until `from`, and is `v` at `to`. */
  go(from: number, to: number, v: number, smooth = true) {
    const was = this.outputRange[this.outputRange.length - 1]!;
    this.put(from, was);
    const n = smooth ? STEPS : 1;
    for (let k = 1; k <= n; k++) this.put(from + ((to - from) * k) / n, was + (v - was) * (smooth ? ease(k / n) : 1));
  }
  at(t: number, v: number) {
    this.go(t, t + 1, v, false);
  }
}

/** Where things are, measured from the side he comes from: the left in Arabic, the right in the other languages. */
export interface Place {
  readonly width: number;
  /** The near edge of each icon's tile; null where it is not there. */
  readonly bell: number | null;
  readonly mail: number | null;
  /** How far he comes down from the header to stand beside the message. */
  readonly down: number;
}
/** The room the message takes, and the line's own. */
export const SLOT = 128;
export const LINE_ROOM = 46;
export const CLOTH = { top: 14, high: 96, strips: 24, widest: 460 } as const;
const AIR_MS = 1900;
const SAMPLES = 26;
/** With no line after it the message stays this long, to be read. */
const READ_MS = 7000;
/** His width; and how far before an icon he stands to reach it. */
export const MAN = { w: 52, h: 78 } as const;
const REACH = 36;

export const clothSize = (width: number) => {
  const right = width - 78;
  return { right, long: Math.min(CLOTH.widest, right - 14) };
};

/** One strip of the cloth from the first moment it is thrown until it lies flat. */
function strip(i: number, width: number, from: number) {
  const { right, long } = clothSize(width);
  const s = (i + 0.5) / CLOTH.strips;
  const x = new Line(0);
  const y = new Line(0);
  const high = new Line(0.1);
  const turn = new Line(0);
  for (let k = 0; k <= SAMPLES; k++) {
    const q = k / SAMPLES;
    const u = 0.06 + 0.94 * ease(clamp(q * 1.45));
    const air = (1 - ease(clamp((q - 0.28) / 0.72))) * clamp(q * 6);
    const sec = (q * AIR_MS) / 1000;
    const mid = (p: number) => air * (Math.sin(p * 5.2 - sec * 7) * 7 * (0.3 + p) - Math.sin(Math.PI * p) * 15);
    const at = from + q * AIR_MS;
    const d = 0.5 / CLOTH.strips;
    x.go(at, at, right - s * long * u, false);
    y.go(at, at, mid(s), false);
    high.go(at, at, Math.max(0.1, clamp(u * 1.5 - s * 0.35) * (1 - 0.16 * air * Math.sin(s * 6 - sec * 6))), false);
    turn.go(at, at, Math.max(-28, Math.min(28, (Math.atan2(mid(s - d) - mid(s + d), 2 * d * long * u) * 180) / Math.PI)), false);
  }
  return { x, y, high, turn };
}

export interface Score {
  readonly ms: number;
  readonly man: { x: Track; y: Track; wide: Track; front: Track; leg: Track; arm: Track; roll: Track; bow: Track; left: Track; right: Track; fold: Track; foldUp: Track };
  readonly letter: { x: Track; y: Track; size: Track; shown: Track };
  readonly cloth: { shown: Track; words: Track; gather: Track; strips: readonly { x: Track; y: Track; high: Track; turn: Track }[] };
  /** How far the page has made room. */
  readonly room: Track;
  /** What the rest of home does with him: the bell rings, the envelope opens and closes, the line begins. */
  readonly cues: { bell: number | null; open: number | null; close: number | null; line: number | null };
}

export function score(p: Pick<StageParts, 'bell' | 'mail' | 'spread' | 'line' | 'walk'>, at: Place): Score {
  const W = at.width;
  const man = { x: new Line(-60), y: new Line(0), wide: new Line(1), front: new Line(0), leg: new Line(0), arm: new Line(0), roll: new Line(p.mail && at.mail !== null ? 0 : 1), bow: new Line(0), left: new Line(0), right: new Line(0), fold: new Line(0), foldUp: new Line(0) };
  const letter = { x: new Line(0), y: new Line(6), size: new Line(1), shown: new Line(0) };
  const cloth = { shown: new Line(0), words: new Line(0), gather: new Line(0) };
  const room = new Line(0);
  const cues: Score['cues'] = { bell: null, open: null, close: null, line: null };
  let t = 300;
  let x = -60;
  const steps = (ms: number) => {
    const n = Math.max(2, Math.round(ms / 310));
    for (let k = 1; k <= n; k++) {
      const side = k === n ? 0 : k % 2 ? 1 : -1;
      const [a, b] = [t + ((k - 1) * ms) / n, t + (k * ms) / n];
      man.leg.go(a, b, 20 * side);
      man.arm.go(a, b, 14 * side);
    }
  };
  const walk = (to: number, quick = 1) => {
    const ms = (Math.abs(to - x) / (WALK[p.walk] * quick)) * 1000;
    steps(ms);
    man.x.go(t, t + ms, to, false);
    x = to;
    t += ms;
  };
  const reach = (what: () => void) => {
    man.arm.go(t, t + 260, -82);
    t += 260;
    what();
    man.arm.go(t, t + 220, 0);
    t += 220;
  };
  const turn = (front: number) => {
    man.wide.go(t, t + 190, 0.12);
    man.front.at(t + 190, front);
    man.wide.go(t + 191, t + 400, 1);
    t += 400;
  };
  if (p.bell && at.bell !== null) {
    walk(at.bell - REACH);
    reach(() => {
      cues.bell = t;
      t += 760;
    });
  }
  if (p.mail && at.mail !== null) {
    walk(at.mail - REACH);
    reach(() => {
      cues.open = t;
      letter.shown.go(t + 200, t + 420, 1);
      letter.y.go(t + 200, t + 640, -16);
      t += 700;
    });
    letter.x.go(t, t + 260, -22);
    letter.y.go(t, t + 260, 10);
    letter.size.go(t, t + 260, 0.6);
    letter.shown.go(t + 130, t + 260, 0);
    man.roll.at(t + 240, 1);
    t += 260;
    cues.close = t;
  }
  if (p.spread) {
    walk(W - 74, 1.3);
    room.go(t, t + 620, SLOT);
    steps(640);
    man.x.go(t, t + 640, W - 64);
    man.y.go(t, t + 224, -9);
    man.y.go(t + 224, t + 640, at.down);
    t += 640;
    turn(1);
    // He bows his head to them, then lifts it from his arms.
    man.fold.at(t - 210, 1);
    man.bow.go(t, t + 310, 2.5);
    man.bow.go(t + 310, t + 620, 0);
    t += 620;
    man.foldUp.go(t, t + 380, 1);
    man.left.go(t, t + 380, 48);
    man.right.go(t, t + 380, 34);
    t += 380;
    man.fold.at(t, 0);
    man.left.go(t, t + 520, 82);
    man.right.go(t, t + 520, 70);
    const thrown = t;
    cloth.shown.at(t, 1);
    t += AIR_MS;
    // His hand passes over it, and the words come.
    cloth.words.go(t, t + 520, 1);
    man.right.go(t, t + 420, 0);
    [66, 80, 0].forEach((to, i) => man.left.go(t + i * 366, t + (i + 1) * 366, to));
    t += 1100 + 1900;
    turn(0);
    steps(1150);
    man.x.go(t, t + 1150, W + 60, false);
    t += 1150 + (p.line ? 900 : READ_MS);
    cloth.words.go(t, t + 260, 0);
    cloth.gather.go(t, t + 420, 1);
    cloth.shown.go(t + 260, t + 460, 0);
    if (p.line) cues.line = t + 200;
    room.go(t + 60, t + 480, p.line ? LINE_ROOM : 0);
    t += 520;
    return { ms: t, man, letter, cloth: { ...cloth, strips: Array.from({ length: CLOTH.strips }, (_, i) => strip(i, W, thrown)) }, room, cues };
  }
  walk(W + 50, 1.3);
  cues.line = t;
  room.go(t, t + 380, LINE_ROOM);
  return { ms: t + 420, man, letter, cloth: { ...cloth, strips: [] }, room, cues };
}
