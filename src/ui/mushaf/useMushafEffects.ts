/**
 * The mushaf screen's self-contained effects: loading a riwaya's font and sura counts, telling the
 * shell about full screen, following the recited ayah, the tajweed rules of the ayah in the menu and
 * of a word's sheet, and measuring where the tajweed button has room beside the page number's foot.
 */
import { useEffect, useMemo, useRef, useState, type MutableRefObject } from 'react';
import { PAGE_STARTS } from '../../data/quranMeta';
import { pageOf } from '../../domain/wird';
import type { RiwayaId } from '../../domain/riwayat';
import { loadRiwayaFont, riwayaSuras } from '../../services/riwayaPacks';
import { listenController, type ListenState } from '../../services/quranListen';
import type { QuranText } from '../../services/quranText';
import { TAJWEED_BTN_END } from './mushafStyles';

/** Another riwaya's font and sura counts; a pack that fails to load falls back to Hafs. */
export function useRiwayaPack(riwaya: RiwayaId, onFail: () => void): { font: string | null; ayas: number[] | null } {
  const [font, setFont] = useState<string | null>(null);
  const [ayas, setAyas] = useState<number[] | null>(null);
  useEffect(() => {
    if (riwaya === 'hafs') return undefined;
    let live = true;
    setFont(null);
    setAyas(null);
    Promise.all([loadRiwayaFont(riwaya), riwayaSuras(riwaya)])
      .then(([family, counts]) => {
        if (!live) return;
        setFont(family);
        setAyas(counts);
      })
      .catch(() => live && onFail());
    return () => {
      live = false;
    };
  }, [riwaya]); // eslint-disable-line react-hooks/exhaustive-deps
  return { font, ayas };
}

/** The shell hears when the mushaf goes full screen, and that it is no longer when the screen closes. */
export function useReportFullScreen(full: boolean, onFull?: (full: boolean) => void): void {
  useEffect(() => {
    onFull?.(full);
  }, [full]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => onFull?.(false), []); // eslint-disable-line react-hooks/exhaustive-deps
}

/**
 * Recitation: follows the recited ayah, and stops when the screen closes unless it plays on in the
 * background. The page turns only when the recitation moves on to another ayah while it plays: never
 * when the screen opens (the reader chose where to open it) and never while it is paused, so the
 * reader can go to another sura without being pulled back.
 */
export function useRecitationFollow(opts: { background: boolean; follow: boolean; pageRef: MutableRefObject<number>; turnTo: (page: number) => void }): { listen: ListenState; playing: number | null } {
  const [listen, setListen] = useState<ListenState>(() => listenController().state());
  useEffect(() => listenController().subscribe(setListen), []);
  const backgroundRef = useRef(opts.background);
  backgroundRef.current = opts.background;
  useEffect(
    () => () => {
      if (!listenController().state().active) return;
      if (!backgroundRef.current) listenController().stop();
    },
    [],
  );
  const playing = listen.active ? (listen.step?.g ?? null) : null;
  const followRef = useRef(opts.follow);
  followRef.current = opts.follow;
  const turnRef = useRef(opts.turnTo);
  turnRef.current = opts.turnTo;
  const lastRecited = useRef(playing);
  useEffect(() => {
    const before = lastRecited.current;
    lastRecited.current = playing;
    if (playing === null || playing === before || !listen.playing || !followRef.current) return;
    const p = pageOf(playing);
    if (p !== opts.pageRef.current) turnRef.current(p);
  }, [playing, listen.playing]); // eslint-disable-line react-hooks/exhaustive-deps
  return { listen, playing };
}

/** The ayah menu names the rules marked in its ayah while the layer is on. */
export function useAyahRules(g: number | null, shown: boolean, quran: QuranText): { g: number; rules: number[] } | null {
  const [rules, setRules] = useState<{ g: number; rules: number[] } | null>(null);
  useEffect(() => {
    if (g === null || !shown) return;
    let live = true;
    quran.tajweed(g).then((r) => live && setRules({ g, rules: r }));
    return () => {
      live = false;
    };
  }, [g, shown, quran]);
  return rules;
}

/** «تجويد الكلمة»: how many times each rule is marked in the ayah of the word sheet. */
export function useWordCounts(g: number | null, quran: QuranText): { g: number; counts: (readonly [number, number])[] } | null {
  const [counts, setCounts] = useState<{ g: number; counts: (readonly [number, number])[] } | null>(null);
  useEffect(() => {
    if (g === null) return;
    let live = true;
    quran.tajweedCounts(g).then((c) => live && setCounts({ g, counts: c }));
    return () => {
      live = false;
    };
  }, [g, quran]);
  return counts;
}

/**
 * «التجويد الملوّن»'s button under the page, beside the mic (Mohamed, 18 Dec: «تحت الصفحة»), only where it
 * leaves the page number's foot clear. The foot is measured, not guessed: its widest form in this look and
 * language (the longest quarter labels), drawn unseen; its texts don't scale with the system font.
 */
export function useFootRoom(quarterLabel: (n: number) => string, sideLabel: (n: number) => string) {
  const [wrapW, setWrapW] = useState(0);
  const [footW, setFootW] = useState<Record<number, number>>({});
  const widestFeet = useMemo(() => {
    const all = Array.from({ length: PAGE_STARTS.length }, (_, i) => i + 1);
    return all.sort((a, b) => (quarterLabel(b) + sideLabel(b)).length - (quarterLabel(a) + sideLabel(a)).length).slice(0, 3);
  }, [quarterLabel, sideLabel]);
  const footMax = widestFeet.every((n) => footW[n] !== undefined) ? Math.max(...widestFeet.map((n) => footW[n])) : null;
  const tajweedRoom = footMax !== null && wrapW > 0 && (wrapW - footMax) / 2 >= TAJWEED_BTN_END + 6;
  return { setWrapW, setFootW, widestFeet, tajweedRoom };
}
