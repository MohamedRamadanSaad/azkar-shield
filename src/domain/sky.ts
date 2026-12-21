/**
 * Where the sun and the moon are, for the arc drawn on the next-prayer card.
 *
 * Sun: above the horizon from sunrise to sunset; its x is the share of the
 * daylight that has passed (solar noon sits exactly in the middle) and its
 * height is its real altitude relative to today's highest point. Between Fajr
 * and sunrise only the dawn light grows at the horizon; after Maghrib the dusk
 * light fades out by Isha.
 *
 * Moon: the moon does not rise at sunset. Its rise and set move about fifty
 * minutes a day through the Hijri month, so it is placed by its own real rise,
 * set and altitude, and drawn with its real phase. It is shown only while the
 * sun is down; nights when it is below the horizon show stars only.
 *
 * Everything is computed offline (suncalc). Where the sun never rises or never
 * sets (far north or south), the sun is simply left out.
 */
import SunCalc from 'suncalc';
import type { Coordinates, DayTimes } from './types';

export type SkyPhase = 'night' | 'dawn' | 'day' | 'dusk';

export interface SkyBody {
  /** 0 at rise … 1 at set, along its own arc. */
  readonly progress: number;
  /** 0 at the horizon … 1 at the highest point of this pass. */
  readonly height: number;
}

/**
 * The moon as it looks now from the user's place (Mohamed, 21 Dec, board «azkartimesarc»: «القمر يكون
 * بنفس الشكل اللي موجود عليه»): how much of it is lit, waxing or waning, and which way its bright side
 * faces.
 */
export interface MoonPhase {
  /** Lit share of the disc, 0 (new) … 1 (full). */
  readonly fraction: number;
  /** Waxing (first half of the month) or waning. */
  readonly waxing: boolean;
  /**
   * Where the bright limb points on a picture, in degrees as SVG turns (0 right, -90 up, 90 down):
   * towards the sun, as seen from the user's place at that moment (the limb's position angle less
   * the parallactic angle). A new crescent after Maghrib in Riyadh lies on its back, lit below.
   */
  readonly limb: number;
}

export interface MoonBody extends SkyBody, MoonPhase {}

export interface SkyState {
  readonly phase: SkyPhase;
  readonly sun: SkyBody | null;
  readonly moon: MoonBody | null;
  /** Dawn light at the horizon, 0 … 1 (Fajr → sunrise). */
  readonly dawn: number;
  /** Dusk light at the horizon, 1 … 0 (Maghrib → Isha). */
  readonly dusk: number;
  /** The moon's look now, up or not: for the small weather picture at night. */
  readonly moonPhase?: MoonPhase;
}

const HOUR = 3600000;
const clamp01 = (n: number) => Math.max(0, Math.min(1, n));
const valid = (d: Date | undefined): d is Date => !!d && Number.isFinite(d.getTime());

/** Sun's altitude in radians. */
const sunAlt = (at: Date, c: Coordinates) => SunCalc.getPosition(at, c.latitude, c.longitude).altitude;
const moonAlt = (at: Date, c: Coordinates) => SunCalc.getMoonPosition(at, c.latitude, c.longitude).altitude;

/**
 * The sun between the app's own sunrise and Maghrib (sunset), so the arc agrees
 * with the times listed under it; its height comes from its real altitude.
 */
export function sunBody(now: Date, c: Coordinates, sunrise: Date, sunset: Date): SkyBody | null {
  if (!valid(sunrise) || !valid(sunset)) return null;
  const t = now.getTime();
  const rise = sunrise.getTime();
  const set = sunset.getTime();
  if (t < rise || t >= set) return null;
  const noon = SunCalc.getTimes(now, c.latitude, c.longitude).solarNoon;
  const peak = sunAlt(valid(noon) ? noon : new Date((rise + set) / 2), c);
  return {
    progress: clamp01((t - rise) / (set - rise)),
    height: peak > 0 ? clamp01(sunAlt(now, c) / peak) : 0,
  };
}

const DEG = 180 / Math.PI;

/** The moon's lit share, waxing or waning, and its bright side's direction from `c` at `now`. */
export function moonPhaseAt(now: Date, c: Coordinates): MoonPhase {
  const illum = SunCalc.getMoonIllumination(now);
  const pos = SunCalc.getMoonPosition(now, c.latitude, c.longitude);
  const waxing = illum.phase < 0.5;
  // Below the horizon (a prayer's hour when the moon is down, as at Fajr tonight) there is no moon to look
  // at: it is drawn as pictures draw it, lit on the right while it waxes and on the left as it wanes.
  if (pos.altitude <= 0) return { fraction: illum.fraction, waxing, limb: waxing ? 0 : 180 };
  // The zenith angle of the bright limb (anticlockwise from straight up), turned into an SVG direction.
  const zenith = (illum.angle - pos.parallacticAngle) * DEG;
  let limb = (-90 - zenith) % 360;
  if (limb > 180) limb -= 360;
  if (limb <= -180) limb += 360;
  return { fraction: illum.fraction, waxing, limb: Math.round(limb * 10) / 10 };
}

/**
 * The moon's current pass: the last rise before now and the next set after it,
 * searched over three days around now. Null while the moon is below the horizon.
 */
export function moonBody(now: Date, c: Coordinates): MoonBody | null {
  if (moonAlt(now, c) <= 0) return null;
  const t = now.getTime();
  const rises: number[] = [];
  const sets: number[] = [];
  for (const d of [-1, 0, 1]) {
    const base = new Date(now.getFullYear(), now.getMonth(), now.getDate() + d, 12);
    const mt = SunCalc.getMoonTimes(base, c.latitude, c.longitude);
    if (valid(mt.rise)) rises.push(mt.rise.getTime());
    if (valid(mt.set)) sets.push(mt.set.getTime());
  }
  const rise = Math.max(...rises.filter((r) => r <= t), -Infinity);
  const set = Math.min(...sets.filter((s) => s > t), Infinity);
  const phase = moonPhaseAt(now, c);
  if (!Number.isFinite(rise) || !Number.isFinite(set)) {
    // Circumpolar or a missing event: keep it high in the middle.
    return { progress: 0.5, height: 1, ...phase };
  }
  const transit = new Date((rise + set) / 2);
  const peak = Math.max(moonAlt(transit, c), moonAlt(now, c));
  return {
    progress: clamp01((t - rise) / (set - rise)),
    height: peak > 0 ? clamp01(moonAlt(now, c) / peak) : 0,
    ...phase,
  };
}

/** The whole sky for the card, from the prayer times of the day `now` falls in. */
export function skyState(now: Date, c: Coordinates, times: DayTimes): SkyState {
  const t = now.getTime();
  const sun = sunBody(now, c, times.sunrise, times.maghrib);
  const fajr = times.fajr.getTime();
  const sunrise = times.sunrise.getTime();
  const maghrib = times.maghrib.getTime();
  const isha = times.isha.getTime();

  let phase: SkyPhase = 'night';
  if (sun) phase = 'day';
  else if (t >= fajr && t < sunrise) phase = 'dawn';
  else if (t >= maghrib && t < isha) phase = 'dusk';

  const dawn = phase === 'dawn' ? clamp01((t - fajr) / Math.max(sunrise - fajr, HOUR / 6)) : 0;
  const dusk = phase === 'dusk' ? clamp01(1 - (t - maghrib) / Math.max(isha - maghrib, HOUR / 6)) : 0;
  return { phase, sun, moon: phase === 'day' ? null : moonBody(now, c), dawn, dusk, moonPhase: moonPhaseAt(now, c) };
}
