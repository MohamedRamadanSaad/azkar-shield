/** The icon under the place's name on home asks; the shell, which knows how to open every page, answers. */
const askers = new Set<() => void>();
export const askDiscover = (): void => askers.forEach((f) => f());
export const onAskDiscover = (f: () => void): (() => void) => {
  askers.add(f);
  return () => void askers.delete(f);
};
