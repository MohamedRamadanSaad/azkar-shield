/**
 * The winners' cup with the place in its bowl (Mohamed, 26 Dec), on a square of 120. Drawn here on the screen
 * and by CupNotice.kt in the notification's picture: only M, L, C and Z, with spaces between, so both read it.
 */
export const CUP = {
  bowl: 'M 32 16 L 88 16 L 88 44 C 88 64 76 76 60 76 C 44 76 32 64 32 44 Z',
  rim: 'M 28 11 L 92 11 L 92 19 L 28 19 Z',
  handles: 'M 32 27 L 18 27 C 18 45 24 55 38 59 M 88 27 L 102 27 C 102 45 96 55 82 59',
  stem: 'M 55 74 L 65 74 L 67 90 L 53 90 Z',
  base: 'M 42 88 L 78 88 L 78 96 L 42 96 Z M 34 96 L 86 96 L 86 107 L 34 107 Z',
  shine: 'M 38 23 L 44 23 L 44 44 C 44 54 47 60 52 66 C 43 62 38 54 38 44 Z',
} as const;

export interface Metal {
  readonly light: string;
  readonly main: string;
  readonly deep: string;
  readonly ink: string;
}
const GOLD: Metal = { light: '#FFE9A8', main: '#E3AC35', deep: '#A86F12', ink: '#4A2F05' };
const SILVER: Metal = { light: '#FFFFFF', main: '#BCC6D1', deep: '#76828F', ink: '#27313B' };
const BRONZE: Metal = { light: '#F8D9BA', main: '#CB8449', deep: '#7E4717', ink: '#3F2108' };
/** Gold for the first, silver and bronze after him; every other winner has a golden one. */
export const metalOf = (place: number): Metal => (place === 2 ? SILVER : place === 3 ? BRONZE : GOLD);
