/** The ids of the azkar the user adds: u1, u2, …, one for each slot. */
export const OWN_MAX = 20;

/** The slot of an id (u1 is 0); -1 for the book's own ids. */
export const ownSlot = (id: string): number => {
  const m = /^u([1-9]\d?)$/.exec(id);
  const n = m ? Number(m[1]) - 1 : -1;
  return n < OWN_MAX ? n : -1;
};
export const ownId = (slot: number): string => `u${slot + 1}`;
export const isOwn = (id: string): boolean => ownSlot(id) >= 0;
