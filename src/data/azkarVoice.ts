/**
 * Each dhikr read aloud by Mohamed Ramadan (recorded 28 and 30 Dec 2026, one recording per dhikr, the
 * echo of 31 Dec, which he chose, ending about three seconds after the last word). The recordings are on his site and come to
 * the phone the first time they are listened to (Mohamed, 30 Dec: to keep the app small), then stay there:
 * services/azkarVoiceFiles.ts. `e` is the evening's own wording where it differs; without it the evening card
 * has no listen button, so the voice never says words other than those on the card. `again` is the sura
 * without the basmala, which is said once, before the first time only (Mohamed, 30 Dec).
 */
interface Voice {
  readonly m: string;
  readonly e?: string;
  readonly again?: string;
}
/** The folder on the site. A new recording goes in a new folder, never over one that a build reads. */
export const VOICE_SET = 2;

export const AZKAR_VOICE: Readonly<Record<string, Voice>> = {
  z00: { m: 'z00' },
  z01: { m: 'z01' },
  z02: { m: 'z02' },
  z03: { m: 'z03' },
  z04: { m: 'z04', again: 'z04r' },
  z05: { m: 'z05', again: 'z05r' },
  z06: { m: 'z06', again: 'z06r' },
  z07: { m: 'z07', e: 'z07e' },
  z08: { m: 'z08', e: 'z08e' },
  z09: { m: 'z09' },
  z10: { m: 'z10', e: 'z10e' },
  z11: { m: 'z11', e: 'z11e' },
  z12: { m: 'z12', e: 'z12e' },
  z13: { m: 'z13' },
  z14: { m: 'z14' },
  z15: { m: 'z15' },
  z16: { m: 'z16' },
  z17: { m: 'z17' },
  z18: { m: 'z18' },
  z19: { m: 'z19' },
  z20: { m: 'z20' },
  z21: { m: 'z21' },
  z22: { m: 'z22', e: 'z22e' },
  z23: { m: 'z23', e: 'z23e' },
  z24: { m: 'z24' },
  z25: { m: 'z25' },
  z26: { m: 'z26' },
  z27: { m: 'z27' },
  z28: { m: 'z28' },
  z29: { m: 'z29' },
  z30: { m: 'z30' },
  z31: { m: 'z31' },
  z32: { m: 'z32' },
};

/** The size of each recording, in bytes: what comes with another size is not the recording. */
export const VOICE_BYTES: Readonly<Record<string, number>> = {
  z00: 203085,
  z01: 1192365,
  z02: 1174605,
  z03: 2528685,
  z04: 401325,
  z04r: 311085,
  z05: 616845,
  z05r: 526605,
  z06: 722925,
  z06r: 632685,
  z07: 986445,
  z07e: 1077645,
  z08: 277485,
  z08e: 280365,
  z09: 774765,
  z10: 569805,
  z10e: 637485,
  z11: 349485,
  z11e: 391245,
  z12: 336045,
  z12e: 433005,
  z13: 475725,
  z14: 1364205,
  z15: 700845,
  z16: 294765,
  z17: 853485,
  z18: 745485,
  z19: 308205,
  z20: 298125,
  z21: 368205,
  z22: 584685,
  z22e: 668205,
  z23: 718125,
  z23e: 847245,
  z24: 238125,
  z25: 405645,
  z26: 356205,
  z27: 303405,
  z28: 235245,
  z29: 290445,
  z30: 143085,
  z31: 118125,
  z32: 338445,
};

interface Words {
  readonly id: string;
  readonly text: { readonly e?: string };
}

/** The recording of what the card shows, or null when there is none. */
export function voiceOf(zikr: Words, kind: 'm' | 'e'): string | null {
  const v = AZKAR_VOICE[zikr.id];
  if (!v) return null;
  return kind === 'e' && zikr.text.e ? (v.e ?? null) : v.m;
}

/** The recordings that say a dhikr `times` times. */
export function voiceTimes(zikr: Words, kind: 'm' | 'e', times: number): string[] {
  const whole = voiceOf(zikr, kind);
  if (whole === null) return [];
  const v = AZKAR_VOICE[zikr.id];
  return [whole, ...Array<string>(Math.max(1, times) - 1).fill(whole === v.m ? (v.again ?? whole) : whole)];
}
