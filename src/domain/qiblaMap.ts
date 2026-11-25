/**
 * Geometry for the "you and Makkah" map: a local equirectangular projection
 * (north up, longitudes shrunk by the cosine of the middle latitude so shapes
 * stay true near the area shown), a frame that fits both places with room
 * around them, and the great-circle path between them (the shortest way over
 * the globe, which is what the Qibla bearing follows).
 */
import { KAABA } from './qibla';
import type { Coordinates } from './types';

export interface MapFrame {
  readonly width: number;
  readonly height: number;
  /** Centre of the view. */
  readonly lat0: number;
  readonly lon0: number;
  /** Pixels per degree of latitude. */
  readonly scale: number;
  readonly kx: number;
}

const rad = (d: number) => (d * Math.PI) / 180;
const deg = (r: number) => (r * 180) / Math.PI;

/** Fit both points with a margin, never closer than `minSpanDeg` so short distances keep some context. */
export function fitFrame(a: Coordinates, b: Coordinates, width: number, height: number, margin = 0.3, minSpanDeg = 6): MapFrame {
  const lat0 = (a.latitude + b.latitude) / 2;
  const lon0 = (a.longitude + b.longitude) / 2;
  const kx = Math.cos(rad(lat0));
  const spanLat = Math.max(Math.abs(a.latitude - b.latitude), minSpanDeg);
  const spanLon = Math.max(Math.abs(a.longitude - b.longitude) * kx, minSpanDeg);
  const usableW = width * (1 - 2 * margin);
  const usableH = height * (1 - 2 * margin);
  const scale = Math.min(usableW / spanLon, usableH / spanLat);
  return { width, height, lat0, lon0, scale, kx };
}

export function project(f: MapFrame, p: Coordinates): { x: number; y: number } {
  return {
    x: f.width / 2 + (p.longitude - f.lon0) * f.kx * f.scale,
    y: f.height / 2 - (p.latitude - f.lat0) * f.scale,
  };
}

/** Points along the great circle from a to b (inclusive). */
export function greatCircle(a: Coordinates, b: Coordinates, steps = 48): Coordinates[] {
  const φ1 = rad(a.latitude);
  const λ1 = rad(a.longitude);
  const φ2 = rad(b.latitude);
  const λ2 = rad(b.longitude);
  const d = 2 * Math.asin(Math.sqrt(Math.sin((φ2 - φ1) / 2) ** 2 + Math.cos(φ1) * Math.cos(φ2) * Math.sin((λ2 - λ1) / 2) ** 2));
  if (d === 0) return [a, b];
  const out: Coordinates[] = [];
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps;
    const A = Math.sin((1 - t) * d) / Math.sin(d);
    const B = Math.sin(t * d) / Math.sin(d);
    const x = A * Math.cos(φ1) * Math.cos(λ1) + B * Math.cos(φ2) * Math.cos(λ2);
    const y = A * Math.cos(φ1) * Math.sin(λ1) + B * Math.cos(φ2) * Math.sin(λ2);
    const z = A * Math.sin(φ1) + B * Math.sin(φ2);
    out.push({ latitude: deg(Math.atan2(z, Math.hypot(x, y))), longitude: deg(Math.atan2(y, x)) });
  }
  return out;
}

/** SVG path of the rings that touch the frame (rings are flat [lon×k, lat×k, …] lists). */
export function ringsPath(f: MapFrame, rings: readonly (readonly number[])[], k: number): string {
  const pad = 40;
  let d = '';
  for (const ring of rings) {
    let seg = '';
    let inside = false;
    for (let i = 0; i < ring.length; i += 2) {
      const { x, y } = project(f, { longitude: ring[i] / k, latitude: ring[i + 1] / k });
      if (x > -pad && x < f.width + pad && y > -pad && y < f.height + pad) inside = true;
      seg += `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`;
    }
    if (inside) d += `${seg}Z`;
  }
  return d;
}

export const KAABA_POINT: Coordinates = { latitude: KAABA.latitude, longitude: KAABA.longitude };
