/**
 * Each dhikr read aloud by Mohamed Ramadan (recorded 28 and 30 Dec 2026, one file per dhikr, the
 * echo ending about a second and a half after the last word). `e` is the evening's own wording where it
 * differs; without it the evening card has no listen button, so the voice never says words other than those
 * on the card. `again` is the same reading with a shorter end, for all the times of a repeated dhikr but
 * the last. For the three suras `again` has no basmala: it is said once, before the first time only
 * (Mohamed, 30 Dec), so for them (`basmala`) the whole reading comes first and the others follow.
 */
/* eslint-disable @typescript-eslint/no-require-imports */
interface Voice {
  readonly m: number;
  readonly e?: number;
  readonly again?: number;
  readonly basmala?: true;
}
export const AZKAR_VOICE: Readonly<Record<string, Voice>> = {
  z00: { m: require('../../assets/azkar-voice/z00.mp3') },
  z01: { m: require('../../assets/azkar-voice/z01.mp3') },
  z02: { m: require('../../assets/azkar-voice/z02.mp3') },
  z03: { m: require('../../assets/azkar-voice/z03.mp3') },
  z04: { m: require('../../assets/azkar-voice/z04.mp3'), again: require('../../assets/azkar-voice/z04r.mp3'), basmala: true },
  z05: { m: require('../../assets/azkar-voice/z05.mp3'), again: require('../../assets/azkar-voice/z05r.mp3'), basmala: true },
  z06: { m: require('../../assets/azkar-voice/z06.mp3'), again: require('../../assets/azkar-voice/z06r.mp3'), basmala: true },
  z07: { m: require('../../assets/azkar-voice/z07.mp3'), e: require('../../assets/azkar-voice/z07e.mp3') },
  z08: { m: require('../../assets/azkar-voice/z08.mp3'), e: require('../../assets/azkar-voice/z08e.mp3') },
  z09: { m: require('../../assets/azkar-voice/z09.mp3') },
  z10: { m: require('../../assets/azkar-voice/z10.mp3'), e: require('../../assets/azkar-voice/z10e.mp3'), again: require('../../assets/azkar-voice/z10r.mp3') },
  z11: { m: require('../../assets/azkar-voice/z11.mp3'), e: require('../../assets/azkar-voice/z11e.mp3') },
  z12: { m: require('../../assets/azkar-voice/z12.mp3'), e: require('../../assets/azkar-voice/z12e.mp3') },
  z13: { m: require('../../assets/azkar-voice/z13.mp3') },
  z14: { m: require('../../assets/azkar-voice/z14.mp3') },
  z15: { m: require('../../assets/azkar-voice/z15.mp3'), again: require('../../assets/azkar-voice/z15r.mp3') },
  z16: { m: require('../../assets/azkar-voice/z16.mp3'), again: require('../../assets/azkar-voice/z16r.mp3') },
  z17: { m: require('../../assets/azkar-voice/z17.mp3') },
  z18: { m: require('../../assets/azkar-voice/z18.mp3') },
  z19: { m: require('../../assets/azkar-voice/z19.mp3'), again: require('../../assets/azkar-voice/z19r.mp3') },
  z20: { m: require('../../assets/azkar-voice/z20.mp3'), again: require('../../assets/azkar-voice/z20r.mp3') },
  z21: { m: require('../../assets/azkar-voice/z21.mp3') },
  z22: { m: require('../../assets/azkar-voice/z22.mp3'), e: require('../../assets/azkar-voice/z22e.mp3') },
  z23: { m: require('../../assets/azkar-voice/z23.mp3'), e: require('../../assets/azkar-voice/z23e.mp3') },
  z24: { m: require('../../assets/azkar-voice/z24.mp3'), again: require('../../assets/azkar-voice/z24r.mp3') },
  z25: { m: require('../../assets/azkar-voice/z25.mp3') },
  z26: { m: require('../../assets/azkar-voice/z26.mp3') },
  z27: { m: require('../../assets/azkar-voice/z27.mp3') },
  z28: { m: require('../../assets/azkar-voice/z28.mp3') },
  z29: { m: require('../../assets/azkar-voice/z29.mp3'), again: require('../../assets/azkar-voice/z29r.mp3') },
  z30: { m: require('../../assets/azkar-voice/z30.mp3'), again: require('../../assets/azkar-voice/z30r.mp3') },
  z31: { m: require('../../assets/azkar-voice/z31.mp3'), again: require('../../assets/azkar-voice/z31r.mp3') },
  z32: { m: require('../../assets/azkar-voice/z32.mp3'), again: require('../../assets/azkar-voice/z32r.mp3') },
};
/* eslint-enable @typescript-eslint/no-require-imports */

interface Words {
  readonly id: string;
  readonly text: { readonly e?: string };
}

/** The recording of what the card shows, or null when there is none. */
export function voiceOf(zikr: Words, kind: 'm' | 'e'): number | null {
  const v = AZKAR_VOICE[zikr.id];
  if (!v) return null;
  return kind === 'e' && zikr.text.e ? (v.e ?? null) : v.m;
}

/** The files that say a dhikr `times` times. */
export function voiceTimes(zikr: Words, kind: 'm' | 'e', times: number): number[] {
  const whole = voiceOf(zikr, kind);
  if (whole === null) return [];
  const v = AZKAR_VOICE[zikr.id];
  const more = Array<number>(Math.max(1, times) - 1).fill(whole === v.m ? (v.again ?? whole) : whole);
  return v.basmala ? [whole, ...more] : [...more, whole];
}
