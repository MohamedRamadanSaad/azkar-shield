/**
 * Never two voices: a clip of «سحابة درع المسلم الصوتية» is heard on from page to page (Mohamed, 2 Jan 2027), so whatever else
 * is about to be heard, or is about to listen to him, silences it first. Kept apart, so nothing that plays knows of the others.
 */
let silence: () => void = () => undefined;
export const clipVoice = {
  /** The clip player says how it is silenced. */
  by(fn: () => void): void {
    silence = fn;
  },
  hush: (): void => silence(),
};
