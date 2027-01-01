/** The places the tour lights up: each is found on the screen where it really is when its turn comes. */
import type { HostInstance } from 'react-native';
import type { Rect } from '../../domain/tour';

const nodes = new Map<string, HostInstance>();
const refs = new Map<string, (node: HostInstance | null) => void>();

/** A ref for the thing named `id`: the same function every time, so React does not take it away and put it back. */
export function spot(id: string): (node: HostInstance | null) => void {
  let f = refs.get(id);
  if (!f) {
    f = (node) => {
      if (node) nodes.set(id, node);
      else nodes.delete(id);
    };
    refs.set(id, f);
  }
  return f;
}

/** Where a thing stands in the window, or null when it is not on the screen or does not answer in time. */
export function measureNode(node: HostInstance | null | undefined, waitMs = 400): Promise<Rect | null> {
  return new Promise((done) => {
    if (!node?.measureInWindow) return done(null);
    const timer = setTimeout(() => done(null), waitMs);
    try {
      node.measureInWindow((x: number, y: number, w: number, h: number) => {
        clearTimeout(timer);
        done(w > 0 && h > 0 ? { x, y, w, h } : null);
      });
    } catch {
      clearTimeout(timer);
      done(null);
    }
  });
}

export const measureSpot = (id: string): Promise<Rect | null> => measureNode(nodes.get(id));
