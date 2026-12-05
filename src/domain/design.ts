/**
 * The app's visual design (Mohamed, 4 Dec: three designs, each on its own branch and APK,
 * to pick one). Everything that differs between them hangs off DESIGN, so a branch changes
 * only DESIGN_ID here:
 *
 * - haram  «الحرم»: today's look refined. Emerald, soft white cards with a faint shadow, round corners.
 * - madani «المدني»: like the printed Madinah mushaf. Navy and gold on ivory, hairline-bordered flat cards,
 *            tighter corners, Islamic-content titles in the Quran font.
 * - hadi   «الهادئ»: quiet and modern. Olive on near-white, no cards (flat panels with hairlines), small corners.
 */
export type DesignId = 'haram' | 'madani' | 'hadi';

export interface Design {
  readonly id: DesignId;
  readonly nameAr: string;
  /** The colour theme a fresh install starts with (the user can still pick another). */
  readonly theme: string;
  readonly radius: { readonly card: number; readonly control: number };
  /** Cards are flat panels: no shadow or elevation. */
  readonly flat: boolean;
  /** Cards draw a hairline border in the theme's line colour. */
  readonly cardBorder: boolean;
  /** Titles of Islamic content (sura, chapter, hadith) in the Quran font instead of the sans. */
  readonly quranTitles: boolean;
  /** The gold of medallions and stars. */
  readonly gold: string;
}

export const DESIGNS: Record<DesignId, Design> = {
  haram: { id: 'haram', nameAr: 'الحرم', theme: 'navy-ivory' /* كحلي، بقرار محمد ٥ ديسمبر */, radius: { card: 24, control: 14 }, flat: false, cardBorder: false, quranTitles: false, gold: '#C8941E' },
  madani: { id: 'madani', nameAr: 'المدني', theme: 'navy-ivory', radius: { card: 14, control: 10 }, flat: true, cardBorder: true, quranTitles: true, gold: '#B8862F' },
  hadi: { id: 'hadi', nameAr: 'الهادئ', theme: 'olive-cream', radius: { card: 12, control: 10 }, flat: true, cardBorder: false, quranTitles: false, gold: '#9A8B5A' },
};

/** The design this build ships with. Branches design/1, design/2 and design/3 set it. */
export const DESIGN_ID: DesignId = 'haram';
export const DESIGN: Design = DESIGNS[DESIGN_ID];
