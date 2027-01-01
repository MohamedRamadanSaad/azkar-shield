/** Brings a place of the tour into view: a page that scrolls is moved until the thing is well inside it. */
import type { HostInstance } from 'react-native';
import type { Rect } from '../../domain/tour';
import * as spots from './spots';

interface Scroller {
  readonly node: () => HostInstance | null;
  /** Where it is scrolled to now, and the way to another place. */
  readonly at: () => number;
  readonly to: (y: number) => void;
}
const scrollers = new Map<string, Scroller>();
export function scroller(id: string, s: Scroller): () => void {
  scrollers.set(id, s);
  return () => {
    if (scrollers.get(id) === s) scrollers.delete(id);
  };
}

const pause = (ms: number) => new Promise<void>((ok) => setTimeout(ok, ms));
/** What a scroll is given to settle. */
const SETTLE = 380;

export async function reveal(id: string, within: string): Promise<Rect | null> {
  const r = await spots.measureSpot(id);
  const s = scrollers.get(within);
  if (!r || !s) return r;
  const room = await spots.measureNode(s.node());
  if (!room) return r;
  if (r.h <= room.h * 0.4 && r.y >= room.y + 4 && r.y + r.h <= room.y + room.h - 4) return r;
  // In the middle; a tall one at the page's top, so that the words have room under it.
  s.to(Math.max(0, s.at() + r.y - room.y - (r.h > room.h * 0.4 ? 8 : (room.h - r.h) / 2)));
  await pause(SETTLE);
  const now = await spots.measureSpot(id);
  if (!now) return null;
  const top = Math.max(now.y, room.y);
  const end = Math.min(now.y + now.h, room.y + room.h);
  return end - top > 20 ? { ...now, y: top, h: end - top } : null;
}

/** Back to the page's top. */
export function toTop(within: string): void {
  scrollers.get(within)?.to(0);
}
