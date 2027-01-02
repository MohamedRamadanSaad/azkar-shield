/**
 * The sheikh of «الإعلان المتحرك», in the parts that move. He has no face, on purpose. Each limb is drawn in a square whose middle
 * is the joint it turns round, so that the phone turns it by itself. The same drawing as the site's preview.
 */
export interface Part {
  readonly xml: string;
  readonly left: number;
  readonly top: number;
  readonly w: number;
  readonly h: number;
}
const part = (left: number, top: number, w: number, h: number, inner: string): Part => ({ left, top, w, h, xml: `<svg viewBox="${left} ${top} ${w} ${h}">${inner}</svg>` });
const whole = (inner: string) => part(0, 0, 52, 78, inner);
/** A limb that turns round (x, y) and reaches `r` from it. */
const limb = (x: number, y: number, r: number, inner: string) => part(x - r, y - r, 2 * r, 2 * r, inner);
const leg = (cloth: string, shoe: string) => limb(25, 58, 20, `<path d="M25 58V73" stroke="${cloth}" stroke-width="6"/><path d="M21.5 72h10q2.5 0 2.5 4H21.5Z" fill="${shoe}"/>`);
const arm = (x: number) => limb(x, 27, 25, `<path d="M${x - 4} 26Q${x} 23 ${x + 4} 26L${x + 3.5} 45H${x - 3.5}Z" fill="#2a3752"/><circle cx="${x}" cy="47.5" r="3" fill="#c99a6e"/>`);

export const SIDE = {
  shadow: whole('<ellipse cx="25" cy="76.5" rx="15" ry="1.5" fill="#000000" fill-opacity="0.13"/>'),
  near: leg('#e9e4d6', '#4a2e17'),
  far: leg('#d8d2c2', '#3a2412'),
  body: whole(
    '<path d="M17 24Q25 19 33 24L39 65Q25 70 11 65Z" fill="#33415f"/><path d="M29 22.5 33 24 39 65Q36.5 66.3 33 67Z" fill="#f4efe2"/><path d="M29 22.5 33 67" stroke="#22304c" stroke-width="1"/>' +
      '<circle cx="26" cy="14.5" r="7.3" fill="#c99a6e"/><path d="M26 16.5Q33.5 15 33.3 15.5 34 23.5 29 25.5 23.5 24 23.5 18Z" fill="#e8e5de"/>' +
      '<path d="M19.5 7Q20 1.5 26 1.5 32 1.5 32.5 7Z" fill="#a3302a"/><path d="M17.5 10.5Q17 6 21 5.5 27 4 32 5.5 35.5 6.5 34.8 10.5 26 8.8 17.5 10.5Z" fill="#ffffff" stroke="#d5d0c4" stroke-width="0.8"/><path d="M19 9Q26 5.5 34 8.5" fill="none" stroke="#d5d0c4" stroke-width="0.8"/>',
  ),
  arm: limb(25, 28, 30, '<path d="M22 27Q26 24 29 28L28 46H21Z" fill="#2a3752"/><circle cx="24.5" cy="48.5" r="3" fill="#c99a6e"/>'),
  /** The message rolled up, in his hand. */
  roll: limb(25, 28, 30, '<rect x="18" y="49" width="20" height="7" rx="3.5" fill="#fff8e4" stroke="#b98a2b"/><rect x="25.5" y="48.5" width="4" height="8" fill="#a3302a"/>'),
} as const;

export const FRONT = {
  body: whole(
    '<ellipse cx="26" cy="76.5" rx="17" ry="1.5" fill="#000000" fill-opacity="0.13"/><path d="M18 71h7v5h-9q0-4 2-5ZM34 71h-7v5h9q0-4-2-5Z" fill="#4a2e17"/>' +
      '<path d="M19 25Q26 21 33 25L36 72H16Z" fill="#f4efe2"/><path d="M26 27V70" stroke="#dcd5c3" stroke-width="1"/>' +
      '<path d="M15 26Q20 21.5 23.5 23L20.5 72Q15 72 11.5 69ZM37 26Q32 21.5 28.5 23L31.5 72Q37 72 40.5 69Z" fill="#33415f"/><path d="M23.5 23 20.5 72M28.5 23 31.5 72" stroke="#c9a24a" stroke-width="1.1"/>',
  ),
  head: whole(
    '<circle cx="26" cy="14.5" r="7.6" fill="#c99a6e"/><path d="M18.6 15Q20 17.5 26 17.3 32 17.5 33.4 15 34 26.5 26 27.5 18 26.5 18.6 15Z" fill="#e8e5de"/>' +
      '<path d="M19.5 7Q20 1.5 26 1.5 32 1.5 32.5 7Z" fill="#a3302a"/><path d="M17.3 11Q16.5 6 21 5.3 26 4.2 31 5.3 35.5 6 34.7 11 26 8.6 17.3 11Z" fill="#ffffff" stroke="#d5d0c4" stroke-width="0.8"/><path d="M18 9.5Q26 5 34 8M18.5 7.5Q26 9 33.5 6.5" fill="none" stroke="#d5d0c4" stroke-width="0.8"/>',
  ),
  right: arm(38),
  left: arm(14),
  fold: whole('<rect x="8" y="43" width="36" height="9" rx="4" fill="#fff8e4" stroke="#b98a2b"/><path d="M9 47.5H43" stroke="#e0c06a" stroke-width="1.5"/>'),
} as const;

/** The paper that rises from the envelope. */
export const PAPER: Part = part(0, 0, 26, 18, '<rect x="1" y="1" width="24" height="16" rx="2" fill="#fff8e4" stroke="#b98a2b" stroke-width="1.5"/><path d="M6 6H20M6 10H20M6 13.5H14" stroke="#b98a2b" stroke-width="1.3"/>');
