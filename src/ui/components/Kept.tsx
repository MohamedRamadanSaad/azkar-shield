/**
 * A row of a long list, drawn again only when something in `of` changes. A list adds its rows a few
 * at a time and asks for every row again at each step: without this the hundred rows already there
 * were drawn over and over after the page opened, and back waited for them (Mohamed, 28 Dec).
 * `of` must hold all that `draw` reads and can change.
 */
import { memo, type ReactNode } from 'react';

interface Props {
  readonly of: readonly unknown[];
  readonly draw: () => ReactNode;
}

export const Kept = memo(
  function Kept({ draw }: Props) {
    return <>{draw()}</>;
  },
  (a, b) => a.of.length === b.of.length && a.of.every((x, i) => Object.is(x, b.of[i])),
);

/** How many screens of rows a kept tab's list holds, above and below the one seen (21 by default). */
export const LIST_WINDOW = 9;
