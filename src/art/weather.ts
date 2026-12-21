/**
 * The sky now as a small picture for the medium widget's temperature (Mohamed, 17 Dec): the same
 * drawing as the home card's chip (art/skyIcon, board «weathericons»), as an SVG string, and the same
 * kind as the weather drawn on the arc beside it. On the light widget the white clouds get a thin
 * grey edge so they still show on the pale card. At night the moon is drawn as it is tonight (`moon`).
 */
import type { MoonPhase } from '../domain/sky';
import type { WeatherKind } from '../domain/weather';
import { skyIconSvg, skyParams } from './skyIcon';

export function weatherSvg(kind: WeatherKind, light: boolean, night = kind === 'moon', dim = false, moon?: Pick<MoonPhase, 'fraction' | 'limb'>): string {
  return skyIconSvg(skyParams(kind, dim), { night: night || kind === 'moon', surface: light ? 'light' : 'dark', moon }, 24);
}
