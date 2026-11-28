/**
 * Colour themes. Each theme has two colours that matter on buttons:
 *
 * - the primary accent (`swatch[0]`, `light.accent` / `dark.accent`), used
 *   app-wide and in the morning azkar;
 * - the second colour (`swatch[1]`, `evening`), used by the evening azkar
 *   (tap counter, active tab of the morning/evening switch, primary buttons).
 *
 * Second colours were chosen to be calm and pleasant, never muddy: browns and
 * dark golds only look brown when they are made dark enough for contrast, so
 * every second colour is a clear hue (lavender, coral, sky, rose, turquoise,
 * sage, orchid) set at the same perceived lightness. Text on every accent is
 * plain white or near-black, whichever reads better (see `readableOn` in
 * theme.ts); __tests__/ui/palette.test.ts enforces WCAG contrast for all of it.
 */
import { THEME_NAMES_DE } from '../i18n/extra.de';
import { THEME_NAMES_FR } from '../i18n/extra.fr';
import { THEME_NAMES_PT } from '../i18n/extra.pt';
import type { Appearance, Lang } from '../domain/types';

export interface ThemeColors {
  readonly bg: string;
  readonly card: string;
  readonly cardAlt: string;
  readonly ink: string;
  readonly muted: string;
  readonly line: string;
  readonly accent: string;
  readonly onAccent: string;
  readonly accentSoft: string;
  readonly tabActiveBg: string;
  readonly highlightRow: string;
}

/** The second (evening) accent of a theme for one appearance. */
export interface AccentSet {
  /** Fill of the tap counter, active segment and primary buttons. */
  readonly accent: string;
  /** Text and icons drawn on `accent`: white or near-black, by contrast. */
  readonly onAccent: string;
  /** A very soft tint of the accent for quiet backgrounds. */
  readonly accentSoft: string;
  /** Background of small chips and info boxes. */
  readonly chip: string;
  /** Text on `chip` (and accent-coloured headings on the card). */
  readonly chipInk: string;
}

export interface AppTheme {
  readonly id: string;
  readonly nameAr: string;
  readonly nameEn: string;
  /** Shown in settings: [primary accent, second (evening) accent, background tint]. */
  readonly swatch: readonly [string, string, string];
  readonly light: ThemeColors;
  readonly dark: ThemeColors;
  /** The second colour, per appearance. `swatch[1]` is `evening.light.accent`. */
  readonly evening: { readonly light: AccentSet; readonly dark: AccentSet };
}

export const THEMES: readonly AppTheme[] = [
  // Emerald with a soft lavender evening: calm, gentle, and a clear change from the green day colour.
  {
    id: 'emerald',
    nameAr: 'زمرّد',
    nameEn: 'Emerald',
    swatch: ['#0B6E4F', '#9D84DC', '#EEF5F1'],
    light: {
      bg: '#F4F8F5',
      card: '#FFFFFF',
      cardAlt: '#EAF2EC',
      ink: '#10241C',
      muted: '#4A5E55',
      line: '#D5E2DA',
      accent: '#0B6E4F',
      onAccent: '#FFFFFF',
      accentSoft: '#DCEFE5',
      tabActiveBg: '#D3EBDF',
      highlightRow: '#D9EEE2',
    },
    dark: {
      bg: '#0A1512',
      card: '#12211C',
      cardAlt: '#172A24',
      ink: '#E8F2EC',
      muted: '#A3B8AE',
      line: '#24372F',
      accent: '#3FBF8F',
      onAccent: '#121212',
      accentSoft: '#173A2D',
      tabActiveBg: '#1D4636',
      highlightRow: '#1A3A2E',
    },
    evening: {
      // A lighter lavender (owner's choice); white text, like every mid/dark colour (see readableOn).
      light: { accent: '#9D84DC', onAccent: '#FFFFFF', accentSoft: '#F2EFFB', chip: '#E9E2F8', chipInk: '#573B9A' },
      dark: { accent: '#C2ADF2', onAccent: '#121212', accentSoft: '#221C31', chip: '#2B223F', chipInk: '#CCBCF3' },
    },
  },
  // Light lavender surfaces with a lavender-violet primary (deep enough for white text and accent-coloured text); the evening is a soft orchid pink.
  {
    id: 'lavender',
    nameAr: 'خزامى',
    nameEn: 'Lavender',
    swatch: ['#7053C0', '#CB6C9F', '#EFEBFA'],
    light: {
      bg: '#F7F5FC',
      card: '#FFFFFF',
      cardAlt: '#EFEBFA',
      ink: '#1D1830',
      muted: '#575070',
      line: '#E2DCF2',
      accent: '#7053C0',
      onAccent: '#FFFFFF',
      accentSoft: '#F0ECFC',
      tabActiveBg: '#E7E0FA',
      highlightRow: '#ECE6FB',
    },
    dark: {
      bg: '#110E1A',
      card: '#1A1626',
      cardAlt: '#211C30',
      ink: '#F1EEF9',
      muted: '#B2AAC8',
      line: '#2F2943',
      accent: '#C3A9F0',
      onAccent: '#121212',
      accentSoft: '#2A2344',
      tabActiveBg: '#342B55',
      highlightRow: '#2F274C',
    },
    evening: {
      light: { accent: '#CB6C9F', onAccent: '#FFFFFF', accentSoft: '#FBEFF5', chip: '#F8E2EE', chipInk: '#80315B' },
      dark: { accent: '#E89FC6', onAccent: '#121212', accentSoft: '#311C27', chip: '#3F2231', chipInk: '#F1B1D4' },
    },
  },
  // Royal purple by day, light lavender in the evening.
  {
    id: 'purple',
    nameAr: 'بنفسجي',
    nameEn: 'Purple',
    swatch: ['#652A92', '#9684E2', '#F2EAF6'],
    light: {
      bg: '#F9F5FB',
      card: '#FFFFFF',
      cardAlt: '#F2EAF6',
      ink: '#1F1229',
      muted: '#5C4C69',
      line: '#E6DAEE',
      accent: '#652A92',
      onAccent: '#FFFFFF',
      accentSoft: '#F0E5F8',
      tabActiveBg: '#E9DAF5',
      highlightRow: '#EEE2F7',
    },
    dark: {
      bg: '#130C19',
      card: '#1D1426',
      cardAlt: '#251A30',
      ink: '#F4EDF9',
      muted: '#B9AAC8',
      line: '#35273F',
      accent: '#CA8DDE',
      onAccent: '#121212',
      accentSoft: '#2F2042',
      tabActiveBg: '#3B2854',
      highlightRow: '#35244C',
    },
    evening: {
      // A lighter lavender (owner's choice); white text, like every mid/dark colour (see readableOn).
      light: { accent: '#9684E2', onAccent: '#FFFFFF', accentSoft: '#F1EFFB', chip: '#E6E2F8', chipInk: '#4E3DA1' },
      dark: { accent: '#BEB4F4', onAccent: '#121212', accentSoft: '#1F1C31', chip: '#27223F', chipInk: '#C6BEF3' },
    },
  },
  // Sand (#CFB48A) turned brown at button contrast; coral is the classic warm partner of teal and stays bright.
  {
    id: 'teal-sand',
    nameAr: 'فيروز ورمل',
    nameEn: 'Teal & Sand',
    swatch: ['#0E6670', '#D46F5F', '#F6F1E7'],
    light: {
      bg: '#F8F4EC',
      card: '#FFFDF8',
      cardAlt: '#F1EADC',
      ink: '#13262A',
      muted: '#4D5F62',
      line: '#E2D8C6',
      accent: '#0E6670',
      onAccent: '#FFFFFF',
      accentSoft: '#DCEDEE',
      tabActiveBg: '#D5E9EA',
      highlightRow: '#E0EEEC',
    },
    dark: {
      bg: '#0B1517',
      card: '#132124',
      cardAlt: '#1A2A2C',
      ink: '#EAF1F0',
      muted: '#A6B9BA',
      line: '#26373A',
      accent: '#4CC2CC',
      onAccent: '#121212',
      accentSoft: '#153A3E',
      tabActiveBg: '#1B464B',
      highlightRow: '#193C40',
    },
    evening: {
      light: { accent: '#D46F5F', onAccent: '#FFFFFF', accentSoft: '#FBF1EF', chip: '#F8E5E2', chipInk: '#7C3A2F' },
      dark: { accent: '#EEA094', onAccent: '#121212', accentSoft: '#311F1C', chip: '#3F2622', chipInk: '#F0B6AC' },
    },
  },
  // Khaki gold (#B9A27A) replaced by sky blue: a lighter evening sky over the navy, fresh rather than dusty.
  {
    id: 'navy-ivory',
    nameAr: 'كحلي وعاجي',
    nameEn: 'Navy & Ivory',
    swatch: ['#1E3A66', '#4992C5', '#F8F5EE'],
    light: {
      bg: '#F8F6F0',
      card: '#FFFFFF',
      cardAlt: '#EFEDE5',
      ink: '#121C2E',
      muted: '#4B5568',
      line: '#DEDBD1',
      accent: '#1E3A66',
      onAccent: '#FFFFFF',
      accentSoft: '#E2E8F3',
      tabActiveBg: '#DAE2F0',
      highlightRow: '#E1E7F2',
    },
    dark: {
      bg: '#0A0F1A',
      card: '#121A2A',
      cardAlt: '#182133',
      ink: '#ECEFF5',
      muted: '#A7B0C2',
      line: '#253047',
      accent: '#8FB0E6',
      onAccent: '#121212',
      accentSoft: '#1B2A47',
      tabActiveBg: '#22345A',
      highlightRow: '#1E2F50',
    },
    evening: {
      light: { accent: '#4992C5', onAccent: '#FFFFFF', accentSoft: '#EFF6FB', chip: '#E2EFF8', chipInk: '#2A516D' },
      dark: { accent: '#7FBBE7', onAccent: '#121212', accentSoft: '#1C2831', chip: '#22333F', chipInk: '#98CAED' },
    },
  },
  // Rose gold (#C79B88) read as tan; a clear rose pink keeps the name and suits the plum.
  {
    id: 'plum-rose',
    nameAr: 'برقوقي ووردي',
    nameEn: 'Plum & Rose',
    swatch: ['#6A3558', '#D46A85', '#F9F2F2'],
    light: {
      bg: '#FAF5F4',
      card: '#FFFFFF',
      cardAlt: '#F3EAEA',
      ink: '#24161F',
      muted: '#5E4D57',
      line: '#E8DADB',
      accent: '#6A3558',
      onAccent: '#FFFFFF',
      accentSoft: '#F1E2EA',
      tabActiveBg: '#EDDAE4',
      highlightRow: '#F2E1E8',
    },
    dark: {
      bg: '#150D12',
      card: '#20151C',
      cardAlt: '#281B23',
      ink: '#F4ECF0',
      muted: '#BBA9B3',
      line: '#382833',
      accent: '#D69BC0',
      onAccent: '#121212',
      accentSoft: '#3A2232',
      tabActiveBg: '#46283B',
      highlightRow: '#3F2536',
    },
    evening: {
      light: { accent: '#D46A85', onAccent: '#FFFFFF', accentSoft: '#FBEFF2', chip: '#F8E2E8', chipInk: '#833246' },
      dark: { accent: '#EF9EB2', onAccent: '#121212', accentSoft: '#311C21', chip: '#3F2229', chipInk: '#F1B2C2' },
    },
  },
  // Khaki (#CDBF8F) was close to the olive itself; turquoise (olive groves by the sea) gives a lively, clean contrast.
  {
    id: 'olive-cream',
    nameAr: 'زيتوني وكريمي',
    nameEn: 'Olive & Cream',
    swatch: ['#56652B', '#35999E', '#F7F4E8'],
    light: {
      bg: '#F8F6EC',
      card: '#FFFEF8',
      cardAlt: '#F0ECDC',
      ink: '#1C2112',
      muted: '#545A44',
      line: '#E0DBC6',
      accent: '#56652B',
      onAccent: '#FFFFFF',
      accentSoft: '#E8ECD6',
      tabActiveBg: '#E1E7CB',
      highlightRow: '#E6EBD3',
    },
    dark: {
      bg: '#10120B',
      card: '#191C12',
      cardAlt: '#202419',
      ink: '#EFF0E6',
      muted: '#B2B6A0',
      line: '#2D3222',
      accent: '#B3C47A',
      onAccent: '#121212',
      accentSoft: '#2A3218',
      tabActiveBg: '#333D1D',
      highlightRow: '#2F381C',
    },
    evening: {
      light: { accent: '#35999E', onAccent: '#FFFFFF', accentSoft: '#EFFAFB', chip: '#E2F7F8', chipInk: '#215457' },
      dark: { accent: '#4FC6CC', onAccent: '#121212', accentSoft: '#1C3031', chip: '#223E3F', chipInk: '#8FD9DC' },
    },
  },
  // Desert sand (#D9BC92) went brown next to terracotta; sage green is the natural complement and feels fresh.
  {
    id: 'terracotta-desert',
    nameAr: 'طين وصحراء',
    nameEn: 'Terracotta & Desert',
    swatch: ['#9C4A2C', '#569877', '#FAF3EA'],
    light: {
      bg: '#FAF5EE',
      card: '#FFFFFF',
      cardAlt: '#F3EADF',
      ink: '#26170F',
      muted: '#5E4C40',
      line: '#E8DBCB',
      accent: '#9C4A2C',
      onAccent: '#FFFFFF',
      accentSoft: '#F5E3D8',
      tabActiveBg: '#F1DACB',
      highlightRow: '#F4E1D4',
    },
    dark: {
      bg: '#150E0A',
      card: '#211712',
      cardAlt: '#2A1E17',
      ink: '#F5EDE7',
      muted: '#BCAA9D',
      line: '#3A2B22',
      accent: '#E39470',
      onAccent: '#121212',
      accentSoft: '#3C2418',
      tabActiveBg: '#4A2C1D',
      highlightRow: '#43291C',
    },
    evening: {
      light: { accent: '#569877', onAccent: '#FFFFFF', accentSoft: '#EFFBF5', chip: '#E2F8ED', chipInk: '#21573C' },
      dark: { accent: '#81C2A2', onAccent: '#121212', accentSoft: '#1C3126', chip: '#223F30', chipInk: '#9FD8BA' },
    },
  },
];

export function themeById(id: string): AppTheme {
  return THEMES.find((t) => t.id === id) ?? THEMES[0];
}

export function themeColors(id: string, mode: Appearance): ThemeColors {
  const t = themeById(id);
  return mode === 'dark' ? t.dark : t.light;
}

/** A theme's name in the interface language (English when a translation is missing). */
export function themeName(th: AppTheme, lang: Lang): string {
  if (lang === 'ar') return th.nameAr;
  return (lang === 'fr' ? THEME_NAMES_FR[th.id] : lang === 'de' ? THEME_NAMES_DE[th.id] : lang === 'pt' ? THEME_NAMES_PT[th.id] : undefined) ?? th.nameEn;
}
