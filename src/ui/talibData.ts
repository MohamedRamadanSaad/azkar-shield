/**
 * «طالب العلم» on screen: the student's state with today's day, the hadiths it names (from the
 * encyclopedia, loaded on use), and the changes, in one hook for the programme's screens.
 */
import { useCallback, useEffect, useMemo } from 'react';
import type { Hadith } from '../domain/hadith';
import { dateKey } from '../domain/sessions';
import {
  STAGE_SIZE,
  currentStage,
  dueReviews,
  itemsOfStage,
  matnOf,
  newLeft,
  roomLeft,
  phaseOf,
  poolOf,
  type Phase,
  type TalibState,
} from '../domain/talib';
import { useApp } from '../state/AppState';
import { hadithData } from './hadithData';
import { useUi } from './useUi';

export interface TalibHadith {
  readonly h: Hadith;
  /** The Prophet's words (ﷺ) that are memorised. */
  readonly matn: string;
  /** The encyclopedia's translation of the hadith's title, outside Arabic. */
  readonly tr?: string;
}

export interface TalibView {
  readonly s: TalibState;
  readonly today: string;
  readonly stage: number;
  readonly phase: Phase;
  /** The current stage's memorised hadiths, in order. */
  readonly stageItems: readonly TalibHadith[];
  /** The next new hadiths for today (up to what is left today). */
  readonly nextNew: readonly TalibHadith[];
  /** The next one to learn ahead, today's number done (Mohamed, 16 Dec: «احفظ التالي الآن»). */
  readonly ahead: TalibHadith | null;
  /** How many more the chosen chapters hold. */
  readonly poolSize: number;
  readonly due: readonly TalibHadith[];
  readonly byId: (id: number) => TalibHadith | null;
  readonly update: (change: (s: TalibState) => TalibState) => void;
  /** «المرحلة الأولى: التأسيس». */
  readonly stageTitle: (n: number) => string;
  readonly stageName: (n: number) => string;
}

export function useTalib(): TalibView {
  const { settings, updateSettings, now } = useApp();
  const { t, lang } = useUi();
  const s = settings.talib;
  const today = dateKey(now);
  const data = hadithData(lang);
  const byId = useCallback(
    (id: number): TalibHadith | null => {
      const h = data.index.byId.get(id);
      const matn = h ? matnOf(h) : null;
      return h && matn ? { h, matn, tr: data.tr?.hadiths[id]?.title || undefined } : null;
    },
    [data],
  );
  const done = useMemo(() => new Set(s.items.map((i) => i.id)), [s.items]);
  const pool = useMemo(() => poolOf(data.index, s.chapters, done), [data, s.chapters, done]);
  const stage = currentStage(s);
  const phase = phaseOf(s, today);
  const left = newLeft(s, today);
  const nextNew = useMemo(() => pool.slice(0, left).map((h) => byId(h.id)).filter((x): x is TalibHadith => !!x), [pool, left, byId]);
  const ahead = useMemo(() => (left === 0 && roomLeft(s, today) > 0 && pool[0] ? byId(pool[0].id) : null), [left, s, today, pool, byId]);
  const stageItems = useMemo(() => itemsOfStage(s, stage).map((i) => byId(i.id)).filter((x): x is TalibHadith => !!x), [s, stage, byId]);
  const due = useMemo(() => dueReviews(s, today).map((i) => byId(i.id)).filter((x): x is TalibHadith => !!x), [s, today, byId]);
  const update = useCallback((change: (x: TalibState) => TalibState) => updateSettings((x) => ({ ...x, talib: change(x.talib) })), [updateSettings]);

  // Today's hadith opening goes to the reminders (planned without the encyclopedia loaded).
  const cueText = nextNew[0] ? opening(nextNew[0].matn) : due[0] ? opening(due[0].matn) : null;
  useEffect(() => {
    if (!s.on) return;
    const want = cueText ? { day: today, text: cueText } : null;
    if (s.cue?.day === want?.day && s.cue?.text === want?.text) return;
    update((x) => ({ ...x, cue: want }));
  }, [s.on, cueText, today]); // eslint-disable-line react-hooks/exhaustive-deps

  const stageName = (n: number) => t.talib.stageNames[Math.min(n, t.talib.stageNames.length) - 1];
  return {
    s,
    today,
    stage,
    phase,
    stageItems,
    nextNew,
    ahead,
    poolSize: pool.length,
    due,
    byId,
    update,
    stageName,
    stageTitle: (n) => `${t.talib.stage(n)}${lang === 'fr' ? '\u00a0: ' : ': '}${stageName(n)}`,
  };
}

/** A hadith's first words for a reminder: up to about 60 letters, cut at a word. */
export function opening(matn: string, max = 60): string {
  if (matn.length <= max) return matn;
  const cut = matn.slice(0, max);
  const sp = cut.lastIndexOf(' ');
  return `${sp > 20 ? cut.slice(0, sp) : cut}…`;
}

export { STAGE_SIZE };
