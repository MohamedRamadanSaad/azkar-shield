/**
 * «طالب العلم» (Mohamed, 15 Dec): memorising hadiths in stages. The student picks the chapters
 * (the encyclopedia's topics); each stage is ten of their prophetic hadiths, spread from each topic's
 * beginning to its end, in no order (26 Dec: «مرة من النص، مرة من الربع، مرة من الآخر»); a new
 * one comes each day, a verse one day and a hadith the next when both are chosen; the ones before
 * come back for review a day, three days and a week later. The next ten begin by themselves the day
 * after a stage's ten are in (26 Dec): the stage's two days of review and its test stay open beside
 * them and hold nothing back. Passing the test (8 of 10) gives the stage's medal and certificate,
 * failing sends the missed hadiths back to review for a day.
 *
 * Only the Prophet's words (ﷺ) are memorised: the text between «» of a hadith graded صحيح or حسن
 * whose lead names the Prophet. Questions never show a hadith with a changed word: the choices are
 * single words or other hadiths' real endings, so no wrong wording sticks.
 */
import type { Hadith, HadithIndex } from './hadith';
import { searchable } from './hisn';
import type { PrayerId } from './types';
import { HADITH_SEED, MAX_ID, cleanSources, kindOf, seedOf, spreadGroups, type TalibSources } from './talibSources';

export const STAGE_SIZE = 10;
/** Review a memorised hadith this many days after it was learned. */
export const REVIEW_AFTER = [1, 3, 7] as const;
/** Days of whole-stage review before its test opens. */
export const STAGE_REVIEW_DAYS = 2;
export const PASS_SHARE = 0.8;

export interface TalibItem {
  readonly id: number;
  /** The day it was memorised (YYYY-MM-DD). */
  readonly learned: string;
  /** Days it was reviewed. */
  readonly reviews: readonly string[];
  /** Missed in a test: to review on this day or after. */
  readonly again?: string;
}

export interface TalibAttempt {
  readonly stage: number;
  readonly day: string;
  readonly score: number;
  readonly total: number;
  readonly wrong: readonly number[];
}

export interface TalibCert {
  readonly stage: number;
  readonly day: string;
  readonly score: number;
  readonly total: number;
  /** Shown on the certificate with the stage: «ط ع - م١ - ٠٠٢٧». */
  readonly no: number;
}

export interface TalibState {
  /** Which programme this is (Mohamed, 16 Dec: several, each with its name). The first is 'main'. */
  readonly id: string;
  /** The programme's name; empty for the first one, shown as «طالب العلم». */
  readonly title: string;
  readonly on: boolean;
  /** The topics chosen (category ids; a topic includes the topics under it). */
  readonly chapters: readonly number[];
  /** The other sections chosen: Quran juz, the Forty's halves, Riyadh's books (Mohamed, 16 Dec). */
  readonly sources: TalibSources;
  /** The guide was shown (it opens by itself the first time). */
  readonly guided: boolean;
  /** «تذكير بعد الحل»: a question notification with three answers to tap. */
  readonly quiz: boolean;
  readonly perDay: number;
  /** Reminders after these prayers. */
  readonly remind: readonly PrayerId[];
  /** The name on the certificates. */
  readonly name: string;
  /** «طالب» or «طالبة»: the certificate's wording (Mohamed, 16 Dec). */
  readonly gender: 'm' | 'f';
  /** Memorised hadiths, in order: the first ten are stage 1, and so on. */
  readonly items: readonly TalibItem[];
  /** Days of whole-stage review, by stage. */
  readonly stageReviews: Readonly<Record<string, readonly string[]>>;
  readonly attempts: readonly TalibAttempt[];
  readonly certs: readonly TalibCert[];
  /** The day the in-app reminder last showed. */
  readonly popupDay: string | null;
  /** Today's hadith opening for the reminders, kept when the plan changes (the data is loaded on use). */
  readonly cue: { readonly day: string; readonly text: string } | null;
  /** Every lesson of what was chosen is learned: no new one waits (kept when the data is loaded). */
  readonly finished: boolean;
  /** Today's question for the notification («سؤال بعد الصلاة»), made when the data is loaded. */
  readonly quizCue: TalibQuiz | null;
}

/** A question in a notification: a learned hadith with a word blanked, and three words to choose. */
export interface TalibQuiz {
  readonly day: string;
  readonly id: number;
  /** The words around the blank, the blank shown as dots. */
  readonly text: string;
  readonly answer: string;
  readonly options: readonly string[];
}

export const DEFAULT_TALIB: TalibState = {
  id: 'main',
  title: '',
  on: false,
  chapters: [],
  // Written out, not NO_SOURCES: talibSources imports this module, so its constants may not exist yet here.
  sources: { quran: [], nawawi: [], riyadh: [] },
  guided: false,
  quiz: false,
  perDay: 1,
  remind: ['dhuhr', 'maghrib'],
  name: '',
  gender: 'm',
  items: [],
  stageReviews: {},
  attempts: [],
  certs: [],
  popupDay: null,
  cue: null,
  finished: false,
  quizCue: null,
};

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const PRAYERS: readonly PrayerId[] = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];
const days = (v: unknown): string[] => (Array.isArray(v) ? v.filter((d): d is string => typeof d === 'string' && DAY.test(d)) : []);
const int = (v: unknown, min: number, max: number) => (typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max ? v : null);

/** Stored state, checked field by field (anything odd falls back to the default). */
export function cleanTalib(raw: unknown): TalibState {
  if (!raw || typeof raw !== 'object') return DEFAULT_TALIB;
  const r = raw as Record<string, unknown>;
  const seen = new Set<number>();
  const items: TalibItem[] = [];
  for (const it of Array.isArray(r.items) ? r.items : []) {
    const o = it as Record<string, unknown>;
    const id = int(o?.id, 0, MAX_ID);
    if (id === null || seen.has(id) || typeof o.learned !== 'string' || !DAY.test(o.learned)) continue;
    seen.add(id);
    items.push({ id, learned: o.learned, reviews: days(o.reviews), ...(typeof o.again === 'string' && DAY.test(o.again) ? { again: o.again } : {}) });
  }
  const stageReviews: Record<string, string[]> = {};
  if (r.stageReviews && typeof r.stageReviews === 'object') for (const [k, v] of Object.entries(r.stageReviews)) if (/^\d+$/.test(k)) stageReviews[k] = days(v);
  const attempts: TalibAttempt[] = (Array.isArray(r.attempts) ? r.attempts : []).flatMap((a) => {
    const o = a as Record<string, unknown>;
    const stage = int(o?.stage, 1, 1000);
    const score = int(o?.score, 0, 1000);
    const total = int(o?.total, 1, 1000);
    if (stage === null || score === null || total === null || typeof o.day !== 'string' || !DAY.test(o.day)) return [];
    return [{ stage, day: o.day, score, total, wrong: Array.isArray(o.wrong) ? o.wrong.filter((x): x is number => Number.isInteger(x)) : [] }];
  });
  const certs: TalibCert[] = (Array.isArray(r.certs) ? r.certs : []).flatMap((c) => {
    const o = c as Record<string, unknown>;
    const stage = int(o?.stage, 1, 1000);
    const score = int(o?.score, 0, 1000);
    const total = int(o?.total, 1, 1000);
    const no = int(o?.no, 0, 9999);
    if (stage === null || score === null || total === null || no === null || typeof o.day !== 'string' || !DAY.test(o.day)) return [];
    return [{ stage, day: o.day, score, total, no }];
  });
  return {
    id: typeof r.id === 'string' && /^[a-z0-9]{1,16}$/.test(r.id) ? r.id : 'main',
    title: typeof r.title === 'string' ? r.title.trim().slice(0, 40) : '',
    on: r.on === true,
    chapters: Array.isArray(r.chapters) ? [...new Set(r.chapters.filter((x): x is number => Number.isInteger(x) && x > 0))] : [],
    sources: cleanSources(r.sources),
    guided: r.guided === true,
    quiz: r.quiz === true,
    perDay: int(r.perDay, 1, 3) ?? 1,
    remind: Array.isArray(r.remind) ? PRAYERS.filter((p) => (r.remind as unknown[]).includes(p)) : DEFAULT_TALIB.remind,
    name: typeof r.name === 'string' ? r.name.slice(0, 60) : '',
    gender: r.gender === 'f' ? 'f' : 'm',
    items,
    stageReviews,
    attempts,
    certs,
    popupDay: typeof r.popupDay === 'string' && DAY.test(r.popupDay) ? r.popupDay : null,
    cue: r.cue && typeof (r.cue as { day?: unknown }).day === 'string' && typeof (r.cue as { text?: unknown }).text === 'string' ? { day: (r.cue as { day: string }).day, text: (r.cue as { text: string }).text.slice(0, 200) } : null,
    finished: r.finished === true,
    quizCue: cleanQuiz(r.quizCue),
  };
}

// ---------- several programmes (Mohamed, 16 Dec) ----------

/** The programmes kept aside while another is open: at most nine, each cleaned, ids unique. */
export function cleanPrograms(raw: unknown, active: TalibState): TalibState[] {
  const ids = new Set([active.id]);
  const out: TalibState[] = [];
  for (const r of Array.isArray(raw) ? raw : []) {
    const p = cleanTalib(r);
    if (ids.has(p.id) || out.length >= 9) continue;
    ids.add(p.id);
    out.push(p);
  }
  return out;
}

/** Every programme, in the order they were made ('main' first, then by id, which counts up). */
export function allPrograms(active: TalibState, others: readonly TalibState[]): TalibState[] {
  const key = (p: TalibState) => (p.id === 'main' ? '' : p.id.padStart(16, '0'));
  return [active, ...others].sort((a, b) => (key(a) < key(b) ? -1 : key(a) > key(b) ? 1 : 0));
}

/** Opens programme `id`: it becomes the active one, the one open before goes back to the list. */
export function switchProgram(active: TalibState, others: readonly TalibState[], id: string): { talib: TalibState; talibPrograms: TalibState[] } {
  if (id === active.id) return { talib: active, talibPrograms: [...others] };
  const next = others.find((p) => p.id === id);
  if (!next) return { talib: active, talibPrograms: [...others] };
  return { talib: next, talibPrograms: [...others.filter((p) => p.id !== id), active] };
}

/** A new programme with its name, open at once (the guide already seen, the sources to choose). */
export function newProgram(active: TalibState, others: readonly TalibState[], title: string, now: number): { talib: TalibState; talibPrograms: TalibState[] } {
  const used = new Set([active.id, ...others.map((p) => p.id)]);
  let n = now;
  while (used.has(n.toString(36))) n++;
  const fresh: TalibState = { ...DEFAULT_TALIB, id: n.toString(36), title: title.trim().slice(0, 40), guided: true, remind: active.remind, name: active.name, gender: active.gender };
  // The one open until now waits in the list, unless it was never started (then it is replaced).
  const keep = active.on || active.items.length ? [...others, active] : [...others];
  return { talib: fresh, talibPrograms: keep };
}

/** Deletes the open programme and opens the first of the others (or a fresh one). */
export function deleteProgram(active: TalibState, others: readonly TalibState[]): { talib: TalibState; talibPrograms: TalibState[] } {
  const rest = others.length ? allPrograms(others[0], others.slice(1)) : [];
  if (!rest.length) return { talib: { ...DEFAULT_TALIB, guided: active.guided }, talibPrograms: [] };
  return { talib: rest[0], talibPrograms: rest.slice(1) };
}

/** Ends programme `id` (Mohamed, 21 Dec: «إنهاء البرنامج»): the open one as deleteProgram does, another simply leaves the list. */
export function endProgram(active: TalibState, others: readonly TalibState[], id: string): { talib: TalibState; talibPrograms: TalibState[] } {
  if (id === active.id) return deleteProgram(active, others);
  return { talib: active, talibPrograms: others.filter((p) => p.id !== id) };
}

/** A programme in «المهملات» (Mohamed, 21 Dec): kept whole, with when it was ended. */
export interface TalibTrashed {
  readonly program: TalibState;
  /** When «إنهاء البرنامج» was confirmed (ms). */
  readonly endedAt: number;
}

/** How many ended programmes «المهملات» keeps; past that the oldest goes. */
export const TRASH_MAX = 20;

/** Stored «المهملات», checked entry by entry (settings saved before 21 Dec have none: an empty bin). */
export function cleanTrash(raw: unknown): TalibTrashed[] {
  const out: TalibTrashed[] = [];
  for (const r of Array.isArray(raw) ? raw : []) {
    if (!r || typeof r !== 'object') continue;
    const { program, endedAt } = r as { program?: unknown; endedAt?: unknown };
    if (!program || typeof program !== 'object' || typeof endedAt !== 'number' || !Number.isFinite(endedAt)) continue;
    out.push({ program: cleanTalib(program), endedAt });
    if (out.length >= TRASH_MAX) break;
  }
  return out;
}

/**
 * «إنهاء البرنامج» (Mohamed, 21 Dec): programme `id` leaves «برامجي» as endProgram does, and goes
 * whole into «المهملات», newest first.
 */
export function endToTrash(
  active: TalibState,
  others: readonly TalibState[],
  trash: readonly TalibTrashed[],
  id: string,
  now: number,
): { talib: TalibState; talibPrograms: TalibState[]; talibTrash: TalibTrashed[] } {
  const program = [active, ...others].find((p) => p.id === id);
  if (!program) return { talib: active, talibPrograms: [...others], talibTrash: [...trash] };
  return { ...endProgram(active, others, id), talibTrash: [{ program, endedAt: now }, ...trash].slice(0, TRASH_MAX) };
}

/** Whether «برامجي» has room for one more (ten programmes at most). */
export const programsFull = (others: readonly TalibState[]) => others.length + 1 >= 10;

/**
 * «استعادة» from «المهملات»: the programme at `index` comes back to «برامجي» as it was. The open
 * programme stays open, unless it was never started (then the restored one takes its place, as a
 * new programme does). It keeps its id unless another programme took it meanwhile. With «برامجي»
 * full nothing changes.
 */
export function restoreProgram(
  active: TalibState,
  others: readonly TalibState[],
  trash: readonly TalibTrashed[],
  index: number,
): { talib: TalibState; talibPrograms: TalibState[]; talibTrash: TalibTrashed[] } {
  const entry = trash[index];
  // the programme left open after ending the last one: nothing started, no name of its own
  const blank = !active.on && !active.items.length && !active.title;
  if (!entry || (!blank && programsFull(others))) return { talib: active, talibPrograms: [...others], talibTrash: [...trash] };
  const keep = blank ? [...others] : [...others, active];
  const used = new Set(keep.map((p) => p.id));
  let id = entry.program.id;
  if (used.has(id)) {
    let n = entry.endedAt;
    while (used.has(n.toString(36))) n++;
    id = n.toString(36);
  }
  const back: TalibState = { ...entry.program, id };
  const rest = trash.filter((_, i) => i !== index);
  return blank ? { talib: back, talibPrograms: keep, talibTrash: rest } : { talib: active, talibPrograms: [...others, back], talibTrash: rest };
}

/** Gives programme `id` a new name (Mohamed, 16 Dec); an empty name is left as it was. */
export function renameProgram(active: TalibState, others: readonly TalibState[], id: string, title: string): { talib: TalibState; talibPrograms: TalibState[] } {
  const name = title.trim().slice(0, 40);
  if (!name) return { talib: active, talibPrograms: [...others] };
  const named = (p: TalibState) => (p.id === id ? { ...p, title: name } : p);
  return { talib: named(active), talibPrograms: others.map(named) };
}

/**
 * Changes programme `id` alone, open or waiting in «برامجي» (Mohamed, 26 Dec: «المفروض كل برنامج على
 * حدة»): a page begun on one programme never writes into another opened meanwhile by a reminder.
 */
export function changeProgram(active: TalibState, others: readonly TalibState[], id: string, change: (p: TalibState) => TalibState): { talib: TalibState; talibPrograms: TalibState[] } {
  const own = (p: TalibState) => (p.id === id ? change(p) : p);
  return { talib: own(active), talibPrograms: others.map(own) };
}

/** Every lesson learned in any programme: none is offered again in another (Mohamed, 16 Dec). */
export function learnedEverywhere(active: TalibState, others: readonly TalibState[]): Set<number> {
  return new Set([active, ...others].flatMap((p) => p.items.map((i) => i.id)));
}

/**
 * Whether a programme has something waiting today (its card's «!» and the home banner), worked
 * out from its own state: a new lesson still to take, a review due, the stage's review or its test.
 */
export function waitsToday(p: TalibState, today: string): boolean {
  if (!p.on) return false;
  const phase = phaseOf(p, today);
  // The test is there to take when the student likes: it reminds only once no new lesson is left.
  if (phase.kind === 'test' && p.finished) return true;
  if (phase.kind === 'review' && !(p.stageReviews[String(currentStage(p))] ?? []).includes(today)) return true;
  return dueReviews(p, today).length > 0 || newLeft(p, today) > 0;
}

/**
 * The open programme when it was never started (a new one left at its sources) while others run:
 * the one that ran last opens again, and the unfinished one waits in «برامجي» (Mohamed, 26 Dec: a
 * reminder opened the page of a programme he had not finished making). Null when nothing changes.
 */
export function settleActive(active: TalibState, others: readonly TalibState[]): { talib: TalibState; talibPrograms: TalibState[] } | null {
  if (active.on) return null;
  const running = others.filter((p) => p.on);
  return running.length ? switchProgram(active, others, running[running.length - 1].id) : null;
}

/**
 * What a tapped reminder opens: the programme it is about, whichever was open before. One waiting
 * today (or one running at all) opens itself; several open «برامجي»; with none running, home:
 * never the page that makes a programme. A reminder that names its programme (`about0`, since 26 Dec)
 * opens that one; the rest is for those sent before.
 */
export function programReminded(active: TalibState, others: readonly TalibState[], today: string, quiz = false, about0?: string): { open: 'program' | 'list' | 'home'; id?: string } {
  const running = allPrograms(active, others).filter((p) => p.on);
  if (about0 && running.some((p) => p.id === about0)) return { open: 'program', id: about0 };
  if (quiz) {
    const asked = running.find((p) => p.quizCue?.day === today) ?? running.find((p) => p.quizCue);
    return asked ? { open: 'program', id: asked.id } : { open: running.length ? 'list' : 'home' };
  }
  const waiting = running.filter((p) => waitsToday(p, today));
  const about = waiting.length ? waiting : running;
  if (!about.length) return { open: 'home' };
  return about.length === 1 ? { open: 'program', id: about[0].id } : { open: 'list' };
}

/** YYYY-MM-DD plus n days (calendar days, no clock). */
export function plusDays(day: string, n: number): string {
  const [y, m, d] = day.split('-').map(Number);
  const t = new Date(Date.UTC(y, m - 1, d + n));
  return t.toISOString().slice(0, 10);
}

// ---------- which hadiths ----------

/** The lead must end with the Prophet ﷺ saying it: «قال رسول الله ﷺ:», «سمعت النبي ﷺ يقول:», «عن النبي ﷺ قال:». */
const SALLA = '(?:\\s*(?:ﷺ|صلى الله عليه وسلم|صلَّى الله عليه وسلَّم|صلى الله عليه وآله وسلم))?';
const NAME = '(?:رسول الله|رسولَ الله|رسولُ الله|رسُولُ الله|النبي|النبيَّ|النبيُّ|نبي الله)';
const SAID = new RegExp(
  `(?:(?:قال|فقال|قَالَ)\\s+${NAME}${SALLA}|(?:سمعت|سَمِعْتُ)\\s+${NAME}${SALLA}\\s+(?:يقول|قال)|عن\\s+${NAME}${SALLA}\\s*(?:،\\s*)?(?:أنه\\s+)?قال)\\s*[:،]?\\s*$`,
);
/** Sound, the whole of it: not «صحيح، دون الجملة الأخيرة», not a companion's word. */
const GRADE = /^(?:صحيح|حسن|صحيحة)(?: لغيره| بشواهده)?$/;
/** Inside the words: someone else speaking, the Prophet ﷺ named in the third person, a verse or an editor's note. */
const NOT_HIS = /(?:^|\s)(?:قالوا|قيل|فقالوا|فقيل)(?:\s|:)|(?:يقول|قال|فقال) (?:أبو|ابن|عمر|أنس|عائشة)|رسول الله|النبي|[{}﴿﴾[\]]/;
/**
 * Reviewed out (islamic-reviewer, 15 Dec): a companion's words or deeds, a grade that holds for part
 * only, or a saying that needs its story (it would read as a ready-made reproach without it).
 */
// 3167 (16 Dec): its source in the encyclopedia is only a note about another companion's report.
const EXCLUDED = new Set([5381, 6391, 8380, 5850, 5851, 5852, 5853, 5861, 6089, 58070, 65551, 3089, 6094, 6088, 58069, 65088, 6275, 3688, 5938, 11168, 10626, 3167]);

/** The Prophet's words (ﷺ) in a hadith: the one «…» after a lead ending with him saying it, or null. */
export function matnOf(h: Pick<Hadith, 'text' | 'grade'> & { id?: number }): string | null {
  if (h.id !== undefined && EXCLUDED.has(h.id)) return null;
  if (!GRADE.test(h.grade.trim())) return null;
  return prophetWords(h.text)?.matn ?? null;
}

/**
 * The one «…» of a text whose lead ends with the Prophet ﷺ saying it, with nothing but a short
 * reference after it: a saying on its own, not a line inside a story (a short lead, and five words
 * or more: a fragment such as «إن له دسمًا» needs its story). `tail` strips the reference first
 * (Riyadh as-Salihin writes «متفقٌ عليه» after the words).
 */
export function prophetWords(text: string, tail?: RegExp): { lead: string; matn: string } | null {
  const quotes = text.match(/«[^«»]+»/g);
  if (!quotes || quotes.length !== 1) return null;
  const at = text.indexOf(quotes[0]);
  const lead = text.slice(0, at);
  // Harakat and tatweel do not change who is speaking: «قَالَ رَسُولُ اللهِ» is «قال رسول الله».
  if (!SAID.test(bareMarks(lead))) return null;
  const after = text.slice(at + quotes[0].length).replace(tail ?? /$^/, '');
  if (wordsOf(lead).length > 16 || wordsOf(after).length > 3) return null;
  const matn = quotes[0].slice(1, -1).trim();
  if (NOT_HIS.test(bareMarks(matn))) return null;
  return wordsOf(matn).length >= 5 ? { lead: lead.trim(), matn } : null;
}

/** Without harakat, tatweel and the small alif: for matching words, never for showing them. */
const bareMarks = (t: string) => t.replace(/[\u064B-\u065F\u0670\u0640]/g, '').replace(/صلى الله عليه وسلم/g, 'ﷺ').replace(/\s+([:،])/g, '$1');

export const wordsOf = (s: string): string[] => s.split(/\s+/).filter(Boolean);

/**
 * The encyclopedia's hadiths of the chosen topics the student can memorise, without those
 * memorised, as the programme offers them: spread over the topics from beginning to end, in no
 * order, as sourcePools does (the same seed, so the two agree).
 */
export function poolOf(index: HadithIndex, chapters: readonly number[], done: ReadonlySet<number>, programme = 'main'): Hadith[] {
  const seen = new Set<number>();
  const byChapter: Hadith[][] = [];
  for (const c of chapters) {
    const mine: Hadith[] = [];
    for (const h of index.inCategory(c)) {
      if (seen.has(h.id)) continue;
      seen.add(h.id);
      if (matnOf(h)) mine.push(h);
    }
    byChapter.push(mine);
  }
  return spreadGroups([byChapter.flat()], seedOf(programme) + HADITH_SEED).filter((h) => !done.has(h.id));
}

// ---------- where the student is ----------

export const itemsOfStage = (s: TalibState, stage: number) => s.items.slice((stage - 1) * STAGE_SIZE, stage * STAGE_SIZE);
/** The stage whose review and test come next: the first one without a certificate. */
export const currentStage = (s: TalibState) => s.certs.length + 1;
/** The stage the new lessons go into: the next ten begin by themselves (Mohamed, 26 Dec). */
export const learningStage = (s: TalibState) => Math.max(currentStage(s), Math.floor(s.items.length / STAGE_SIZE) + 1);
/** The stage on view: the one being filled, or the ten just completed until the next one's first lesson. */
export function shownStage(s: TalibState): number {
  const full = s.items.length / STAGE_SIZE;
  return Number.isInteger(full) && full >= currentStage(s) ? full : learningStage(s);
}

export type Phase =
  | { readonly kind: 'learn' } // new hadiths to memorise in this stage
  | { readonly kind: 'review'; readonly done: number } // the stage's ten are in: whole-stage review days
  | { readonly kind: 'test' } // the test is open
  | { readonly kind: 'retry'; readonly from: string }; // failed: review the missed ones, test again from this day

export function phaseOf(s: TalibState, today: string): Phase {
  const stage = currentStage(s);
  if (itemsOfStage(s, stage).length < STAGE_SIZE) return { kind: 'learn' };
  const last = [...s.attempts].reverse().find((a) => a.stage === stage);
  if (last && !passed(last)) {
    const from = plusDays(last.day, 1);
    return today >= from ? { kind: 'test' } : { kind: 'retry', from };
  }
  const done = (s.stageReviews[String(stage)] ?? []).length;
  return done >= STAGE_REVIEW_DAYS ? { kind: 'test' } : { kind: 'review', done };
}

export const passed = (a: Pick<TalibAttempt, 'score' | 'total'>) => a.score >= Math.ceil(a.total * PASS_SHARE);

/** How many new lessons may still be learned today: the day's number, whatever the stage (none once all are learned). */
export function newLeft(s: TalibState, today: string): number {
  if (s.finished) return 0;
  return Math.max(0, s.perDay - s.items.filter((i) => i.learned === today).length);
}

/** Hadiths due for review today: a day, three days and a week after, and the ones missed in a test. */
export function dueReviews(s: TalibState, today: string): TalibItem[] {
  return s.items.filter((it) => {
    if (it.again && today >= it.again && !it.reviews.some((d) => d >= it.again!)) return true;
    // The latest step reached (a day, three, seven after); reviewing once covers it, even late.
    const reached = REVIEW_AFTER.map((n) => plusDays(it.learned, n)).filter((d) => d <= today);
    const latest = reached[reached.length - 1];
    return !!latest && !it.reviews.some((d) => d >= latest);
  });
}

// ---------- changes ----------

export function learn(s: TalibState, id: number, today: string): TalibState {
  if (s.items.some((i) => i.id === id)) return s;
  return { ...s, items: [...s.items, { id, learned: today, reviews: [] }] };
}

export function reviewed(s: TalibState, id: number, today: string): TalibState {
  return { ...s, items: s.items.map((i) => (i.id === id && !i.reviews.includes(today) ? { ...i, reviews: [...i.reviews, today] } : i)) };
}

/** A whole-stage review session, once a day. */
export function stageReviewed(s: TalibState, today: string): TalibState {
  const k = String(currentStage(s));
  const list = s.stageReviews[k] ?? [];
  return list.includes(today) ? s : { ...s, stageReviews: { ...s.stageReviews, [k]: [...list, today] } };
}

/** Records a test: a pass gives the certificate, a miss sends the missed hadiths back to review tomorrow. */
export function recordTest(s: TalibState, score: number, total: number, wrong: readonly number[], today: string, no: number): TalibState {
  const stage = currentStage(s);
  const attempt: TalibAttempt = { stage, day: today, score, total, wrong: [...wrong] };
  const ok = passed(attempt);
  const again = plusDays(today, 1);
  return {
    ...s,
    attempts: [...s.attempts, attempt],
    certs: ok ? [...s.certs, { stage, day: today, score, total, no }] : s.certs,
    items: wrong.length ? s.items.map((i) => (wrong.includes(i.id) ? { ...i, again } : i)) : s.items,
  };
}

// ---------- the test ----------

export type Question =
  | { readonly kind: 'fill'; readonly id: number; readonly before: string; readonly after: string; readonly answer: string; readonly options: readonly string[] }
  | { readonly kind: 'order'; readonly id: number; readonly parts: readonly string[]; readonly shuffled: readonly number[] }
  | { readonly kind: 'rest'; readonly id: number; readonly start: string; readonly answer: string; readonly options: readonly string[] }
  /**
   * A Quran lesson: its التفسير الميسر in full, and which verse it explains among three whole
   * verses (Islamic review, 16 Dec: the tafsir is never cut, no verse is changed). The options and
   * the answer are verse indices (0-based over the Quran), as text.
   */
  | { readonly kind: 'meaning'; readonly id: number; readonly tafsir: string; readonly answer: string; readonly options: readonly string[] };

/** A test item: a saying to recall, or a Quran lesson with its tafsir and the verses to choose among. */
export interface TestItem {
  readonly id: number;
  readonly matn: string;
  /** For a Quran lesson: its التفسير الميسر, whole. */
  readonly tafsir?: string;
  /** For a Quran lesson: the verses offered, its own first (indices over the Quran). */
  readonly choices?: readonly number[];
}

function cleanQuiz(v: unknown): TalibQuiz | null {
  const q = v as Partial<TalibQuiz> | null | undefined;
  if (!q || typeof q.day !== 'string' || !DAY.test(q.day) || typeof q.id !== 'number' || typeof q.text !== 'string' || typeof q.answer !== 'string') return null;
  const options = Array.isArray(q.options) ? q.options.filter((o): o is string => typeof o === 'string').slice(0, 3) : [];
  if (options.length !== 3 || !options.includes(q.answer)) return null;
  return { day: q.day, id: q.id, text: q.text.slice(0, 300), answer: q.answer, options };
}

/**
 * The day's notification question (Mohamed, 16 Dec): one of the sayings already learned, a word
 * blanked, three words to choose (short, so they fit the notification's buttons). The verses are
 * left out: their question is about meaning, too long for a button. Null when none fits.
 */
export function quizOf(all0: readonly { id: number; matn: string }[], day: string, seed: number): TalibQuiz | null {
  // Never a verse: the Quran is not asked with a blank (checked here as well as by the caller).
  const learned = all0.filter((h) => kindOf(h.id) !== 'quran');
  if (!learned.length) return null;
  const r = rng(seed);
  const all = learned.flatMap((h) => wordsOf(h.matn).filter((w) => plain(w) && bare(w).length >= 3 && !skipWord(bare(w))));
  for (const h of shuffle(learned, r)) {
    const words = wordsOf(h.matn);
    const at = pickWord(words);
    if (at < 0) continue;
    const answer = words[at];
    if (answer.length > 14) continue;
    const others = shuffle([...new Map(all.filter((w) => w.length <= 14).map((w) => [bare(w), w])).entries()].filter(([b]) => b !== bare(answer)).map(([, w]) => w), r).slice(0, 2);
    if (others.length < 2) continue;
    // About twelve words each side of the blank: enough to recall it, short for a notification.
    const before = words.slice(Math.max(0, at - 12), at);
    const after = words.slice(at + 1, at + 13);
    const text = `${at > 12 ? '… ' : ''}${before.join(' ')} …… ${after.join(' ')}${at + 13 < words.length ? ' …' : ''}`.replace(/\s+/g, ' ').trim();
    return { day, id: h.id, text, answer, options: shuffle([answer, ...others], r) };
  }
  return null;
}

/** A small seeded random, so a test is the same when the screen redraws. */
export function rng(seed: number) {
  let x = seed >>> 0 || 1;
  return () => {
    x ^= x << 13;
    x ^= x >>> 17;
    x ^= x << 5;
    return (x >>> 0) / 4294967296;
  };
}
function shuffle<T>(a: readonly T[], r: () => number): T[] {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [b[i], b[j]] = [b[j], b[i]];
  }
  return b;
}

const bare = (w: string) => searchable(w).replace(/[^ء-ي]/g, '');
/** A word that can be blanked or offered as it stands: letters only, no mark or bracket on it. */
const plain = (w: string) => !/[«»"،,.:؛!؟?\-()[\]{}]/.test(w);
const SMALL = new Set(['من', 'في', 'على', 'الى', 'ان', 'عن', 'ما', 'لا', 'و', 'او', 'ثم', 'الله', 'قال', 'هو', 'هي', 'كان', 'به', 'له', 'لم', 'ولا', 'يا', 'اذا', 'ان']);
/**
 * Words never blanked nor offered in a blank's place: the name of Allah and His names (Islamic
 * review, 16 Dec: no other word is shown as a candidate where His name stands).
 */
const SACRED = /الله|لله|^[وفبل]?(?:رب|ربك|ربكم|ربه|ربي|ربنا|ربها|ربهم|الرب)$|الرحمن|الرحيم|القدوس|العزيز|الغفور|الغفار|الوهاب|الرزاق|العليم|الحكيم|السميع|البصير|اللطيف|الخبير|الحليم|العظيم|الكريم|الرقيب|المجيب|الواسع|الودود|المجيد|الحميد|الحق|القوي|المتين|الولي|الحي|القيوم|الأحد|الاحد|الصمد|القادر|المقتدر|الأول|الاول|الآخر|الظاهر|الباطن|التواب|العفو|الرؤوف|الرءوف|الغني|النور|الهادي|البديع|الوارث|الرشيد|الصبور|الجبار|المتكبر|الخالق|البارئ|المصور|الملك|المؤمن|المهيمن|السلام/;
const skipWord = (b: string) => SMALL.has(b) || SACRED.test(b);

/** The word to blank out: the longest meaningful one, from the middle when they tie. */
function pickWord(words: readonly string[]): number {
  let best = -1;
  let score = -1;
  words.forEach((w, i) => {
    const b = bare(w);
    if (b.length < 3 || skipWord(b) || !plain(w)) return;
    const s = b.length * 10 - Math.abs(i - words.length / 2);
    if (s > score) {
      score = s;
      best = i;
    }
  });
  return best;
}

/** Splits a text into 3 (or 4 for long ones) parts at its commas, or by words. */
export function partsOf(matn: string): string[] {
  const n = wordsOf(matn).length >= 16 ? 4 : 3;
  const byComma = matn.split(/(?<=[،,؛:])\s+/).filter(Boolean);
  if (byComma.length >= 3 && byComma.length <= 5) return byComma;
  const w = wordsOf(matn);
  const k = Math.min(n, Math.max(3, Math.floor(w.length / 2)));
  const size = Math.ceil(w.length / k);
  const out: string[] = [];
  for (let i = 0; i < w.length; i += size) out.push(w.slice(i, i + size).join(' '));
  return out;
}

/**
 * One question for each of the stage's lessons, taking turns: complete the missing word, put the
 * parts in order, choose how it ends. The questions follow the stage's own order, which goes down
 * each sura and chapter (Mohamed, 21 Dec: «الراندوم زي ما هو بس يكون مرتب»); which kind of
 * question a lesson gets starts at a turn that moves with each retake, so it is asked another way.
 */
export function buildTest(items: readonly TestItem[], seed: number): Question[] {
  const r = rng(seed);
  const order = items;
  // Sayings take their choices from sayings, verses from verses.
  const hadiths = items.filter((x) => x.tafsir === undefined);
  const allWords = hadiths.flatMap((h) => wordsOf(h.matn).filter((w) => plain(w) && bare(w).length >= 3 && !skipWord(bare(w))));
  let k = ((seed >>> 0) % 3) - 1;
  return order.map((h): Question => {
    if (h.tafsir !== undefined && h.choices?.length) {
      const answer = String(h.choices[0]);
      return { kind: 'meaning', id: h.id, tafsir: h.tafsir, answer, options: shuffle([...new Set(h.choices.map(String))], r) };
    }
    const i = ++k;
    const words = wordsOf(h.matn);
    const kind = (['fill', 'order', 'rest'] as const)[i % 3];
    if (kind === 'fill' || words.length < 4) {
      const at = pickWord(words);
      if (at >= 0) {
        const answer = words[at];
        const others = shuffle([...new Map(allWords.map((w) => [bare(w), w])).entries()].filter(([b]) => b !== bare(answer)).map(([, w]) => w), r).slice(0, 3);
        if (others.length === 3)
          return { kind: 'fill', id: h.id, before: words.slice(0, at).join(' '), after: words.slice(at + 1).join(' '), answer, options: shuffle([answer, ...others], r) };
      }
    }
    if (kind === 'order') {
      const parts = partsOf(h.matn);
      if (parts.length >= 3) {
        let shuffled = shuffle(parts.map((_, k) => k), r);
        if (shuffled.every((v, k) => v === k)) shuffled = [...shuffled.slice(1), shuffled[0]];
        return { kind: 'order', id: h.id, parts, shuffled };
      }
    }
    const cut = Math.max(2, Math.floor(words.length / 2));
    const ending = (m: string) => wordsOf(m).slice(Math.max(2, Math.floor(wordsOf(m).length / 2))).join(' ');
    const answer = words.slice(cut).join(' ');
    const others = shuffle(hadiths.filter((x) => x.id !== h.id).map((x) => ending(x.matn)).filter((e) => e && !/[-()[\]{}]/.test(e) && bare(e) !== bare(answer)), r).slice(0, 3);
    return { kind: 'rest', id: h.id, start: words.slice(0, cut).join(' '), answer, options: shuffle([answer, ...others], r) };
  });
}

/** Whether an answer is right: the chosen option, or the parts' indices in the order chosen. */
export function isRight(q: Question, answer: string | readonly number[]): boolean {
  // By the parts' words, not their places: a hadith may say the same part twice («خذوا عني، خذوا عني»).
  if (q.kind === 'order') return Array.isArray(answer) && answer.length === q.parts.length && answer.every((v, k) => bare(q.parts[v] ?? '') === bare(q.parts[k]));
  return answer === q.answer;
}

// ---------- the memorising steps ----------

/** Two or three words to fill in while memorising (step 2), as indices into the words. */
export function gapsOf(matn: string): number[] {
  const words = wordsOf(matn);
  const want = words.length >= 12 ? 3 : 2;
  const ranked = words
    .map((w, i) => ({ i, b: bare(w) }))
    .filter((x) => x.b.length >= 3 && !skipWord(x.b) && plain(words[x.i]))
    .sort((a, b) => b.b.length - a.b.length || a.i - b.i)
    .slice(0, want)
    .map((x) => x.i);
  return ranked.sort((a, b) => a - b);
}

/** The certificate's number: a stage and four digits that differ from one certificate to the next. */
export const certNo = (now: number) => Math.floor(now / 1000) % 10_000;
