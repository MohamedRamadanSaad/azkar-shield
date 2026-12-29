/** The cover pressed on a shelf grows into the book's page: where it stood on the screen, for the page that opens next. */
export interface Place {
  readonly x: number;
  readonly y: number;
  readonly width: number;
}
let from: (Place & { at: number }) | null = null;
export const leaveFrom = (p: Place) => {
  from = { ...p, at: Date.now() };
};
/** Once, and only for a page opened just after the press. */
export const cameFrom = (): Place | null => {
  const p = from;
  from = null;
  return p && Date.now() - p.at < 1500 ? p : null;
};
