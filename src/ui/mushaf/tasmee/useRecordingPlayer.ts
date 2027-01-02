/**
 * «الاستماع إلى تسميعك»: playing a tasmee recording back with its words lit, seeking by time, by five
 * seconds or by ayah, changing speed, saving it to the phone and deleting it. The page follows the
 * words being heard.
 */
import { useEffect, useRef, useState, type MutableRefObject } from 'react';
import { createAudioPlayer, type AudioPlayer } from 'expo-audio';
import type { TasmeeRecord } from '../../../domain/tasmee';
import { pageOf } from '../../../domain/wird';
import { audioFile, EXPORT_FOLDER, exportRecording, hasRecording, readTimeline, removeRecording, timeOfAyah, wordAtTime, type TimelineStep } from '../../../services/tasmeeRecordings';
import { clipVoice } from '../../../services/oneVoice';

export interface PlayState {
  rec: TasmeeRecord;
  timeline: TimelineStep[];
  pos: number;
  dur: number;
  playing: boolean;
  rate: number;
  msg: string | null;
  more?: boolean;
}

const RATES = [1, 1.25, 1.5, 0.75];

/** Stops and frees a player, whatever state it is in. */
export function releasePlayer(ref: MutableRefObject<AudioPlayer | null>): void {
  const pl = ref.current;
  ref.current = null;
  try {
    pl?.pause();
    pl?.remove();
  } catch {
    // already gone
  }
}

export function useRecordingPlayer(opts: {
  page: number;
  goToPage: (p: number) => void;
  /** Before a recording opens: the sheet closes and the live tasmee clears. */
  beforeOpen: (rec: TasmeeRecord) => void;
  fileTitle: (rec: TasmeeRecord) => string;
  savedTo: (folder: string) => string;
  exportFailed: string;
  /** The recording is gone: its record says so. */
  onDeleted: (id: string) => void;
}) {
  const { page, goToPage } = opts;
  const [play, setPlay] = useState<PlayState | null>(null);
  const playerRef = useRef<AudioPlayer | null>(null);
  const close = () => {
    releasePlayer(playerRef);
    setPlay(null);
  };
  /** Opens a recording, from its start or from `at` milliseconds into it (a place in «تفاصيل التسميع»). */
  const open = (rec: TasmeeRecord, at = 0) => {
    if (!rec.id || !hasRecording(rec.id)) return;
    close();
    opts.beforeOpen(rec);
    clipVoice.hush();
    const tl = readTimeline(rec.id);
    if (pageOf(rec.from) !== page) goToPage(pageOf(rec.from));
    try {
      const pl = createAudioPlayer({ uri: audioFile(rec.id).uri }, { updateInterval: 200 });
      playerRef.current = pl;
      pl.addListener('playbackStatusUpdate', (st) => {
        if (playerRef.current !== pl) return;
        setPlay((p) => (p ? { ...p, pos: Math.round((st.currentTime ?? 0) * 1000), dur: st.duration ? Math.round(st.duration * 1000) : p.dur, playing: !!st.playing && !st.didJustFinish } : p));
      });
      const from = Math.max(0, Math.min(at, rec.ms ? rec.ms - 200 : at));
      setPlay({ rec, timeline: tl, pos: from, dur: rec.ms ?? 0, playing: true, rate: 1, msg: null });
      if (from > 0) void pl.seekTo(from / 1000).catch(() => undefined);
      pl.play();
    } catch {
      setPlay(null);
    }
  };
  const seek = (ms: number) => {
    const pl = playerRef.current;
    if (!pl || !play) return;
    const to = Math.max(0, Math.min(ms, play.dur || ms));
    void pl.seekTo(to / 1000).catch(() => undefined);
    setPlay((p) => (p ? { ...p, pos: to } : p));
  };
  const toggle = () => {
    const pl = playerRef.current;
    if (!pl || !play) return;
    if (play.playing) pl.pause();
    else {
      if (play.dur && play.pos >= play.dur - 200) void pl.seekTo(0).catch(() => undefined);
      pl.play();
    }
    setPlay((p) => (p ? { ...p, playing: !p.playing } : p));
  };
  const nextRate = () => {
    if (!play) return;
    const r = RATES[(RATES.indexOf(play.rate) + 1) % RATES.length];
    try {
      playerRef.current?.setPlaybackRate(r);
    } catch {
      // unsupported: stays at the old speed
    }
    setPlay((p) => (p ? { ...p, rate: r } : p));
  };
  const playWord = play ? wordAtTime(play.timeline, play.pos) : null;
  const toAyah = (dir: -1 | 1) => {
    if (!play) return;
    const g = (playWord?.g ?? play.rec.from) + dir;
    const t = timeOfAyah(play.timeline, g);
    if (t !== null) seek(t);
    else if (dir < 0) seek(0);
  };
  // The page follows the words being heard.
  useEffect(() => {
    if (!playWord) return;
    const p = pageOf(playWord.g);
    if (p !== page) goToPage(p);
  }, [playWord?.g]); // eslint-disable-line react-hooks/exhaustive-deps
  const exportNow = async () => {
    if (!play?.rec.id) return;
    const r = await exportRecording(play.rec.id, opts.fileTitle(play.rec));
    setPlay((p) => (p ? { ...p, msg: r === 'saved' ? opts.savedTo(EXPORT_FOLDER) : r === 'failed' ? opts.exportFailed : null } : p));
  };
  const deleteNow = () => {
    const id = play?.rec.id;
    close();
    if (!id) return;
    removeRecording(id);
    opts.onDeleted(id);
  };
  return { play, setPlay, playerRef, open, close, seek, toggle, nextRate, playWord, toAyah, exportNow, deleteNow };
}
